import { NextRequest, NextResponse } from "next/server";
import { calculateOrderTotals, getProductPrice } from "@/lib/pricing";
import { createOrderToken } from "@/lib/orderToken";
import { validateCouponBackend, createPendingOrder } from "@/lib/api";
import { products } from "@/data/products";
import { CouponValidationResult } from "@/lib/coupons";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { items, customer, couponCode } = body;

    if (!customer || !customer.name || !customer.mobile) {
      return NextResponse.json(
        { success: false, error: "Customer name and mobile are required." },
        { status: 400 }
      );
    }

    // 1. Authoritative Pricing Calculation on Server (including dynamic coupon discount)
    let dynamicValidation: CouponValidationResult | undefined;
    if (couponCode && typeof couponCode === "string" && couponCode.trim()) {
      let approxSubtotal = 0;
      if (Array.isArray(items)) {
        for (const it of items) {
          const product = products.find((p) => p.id === it.productId);
          if (product) {
            approxSubtotal += getProductPrice(product) * Math.max(1, Number(it.quantity) || 1);
          }
        }
      }
      const backendVal = await validateCouponBackend(couponCode, approxSubtotal, customer.mobile);
      if (backendVal.success !== false && (backendVal.valid === true || backendVal.valid === false)) {
        if (!backendVal.valid) {
          const rawErr = backendVal.error || "Invalid coupon code.";
          const isUsageLimit = /usage limit|already reached/i.test(rawErr);
          return NextResponse.json(
            {
              success: false,
              code: "COUPON_INVALID",
              couponInvalid: true,
              error: isUsageLimit
                ? "This coupon has reached its maximum usage limit. Please try another coupon."
                : rawErr,
            },
            { status: 400 }
          );
        }
        dynamicValidation = {
          valid: true,
          code: backendVal.code || couponCode.trim().toUpperCase(),
          discountAmount: backendVal.discountAmount,
          discountType: backendVal.discountType,
          discountValue: backendVal.discountValue,
          maximumDiscount: backendVal.maximumDiscount,
          message: backendVal.message,
        };
      }
    }

    const calc = calculateOrderTotals(items, {
      couponCode: typeof couponCode === "string" ? couponCode.trim() : undefined,
      customerMobile: customer.mobile,
      couponValidation: dynamicValidation,
    });
    if (!calc.valid) {
      return NextResponse.json(
        { success: false, error: calc.error || "Invalid cart items." },
        { status: 400 }
      );
    }

    // Free-order path: Non-coupon promotions resulting in ₹0 grand total
    if (calc.grandTotal === 0) {
      if (couponCode || calc.couponCode || calc.discount > 0) {
        return NextResponse.json(
          { success: false, error: "Coupon orders cannot have a ₹0 payable total. Minimum ₹1 is required." },
          { status: 400 }
        );
      }
      return NextResponse.json({
        success: true,
        freeOrder: true,
        subtotal: calc.subtotal,
        discount: calc.discount,
        shipping: calc.shipping,
        couponCode: calc.couponCode,
        gst: calc.gstTotal,
        grandTotal: 0,
      });
    }

    // Explicit numeric validation: Allow any valid payable amount >= ₹1
    if (!Number.isFinite(calc.grandTotal) || calc.grandTotal < 1) {
      console.error("[RAZORPAY_CREATE_ORDER] Invalid payable total for Razorpay:", calc.grandTotal);
      return NextResponse.json(
        { success: false, error: "Payable order total must be at least ₹1." },
        { status: 400 }
      );
    }

    // Verify frontend total if supplied matches authoritative calculation
    if (body.frontendTotal !== undefined && typeof body.frontendTotal === "number") {
      if (Math.abs(body.frontendTotal - calc.grandTotal) > 0.01) {
        console.error("Order amount mismatch detected:", {
          frontendTotal: body.frontendTotal,
          authoritativeTotal: calc.grandTotal,
        });
        return NextResponse.json(
          {
            success: false,
            error: "Order amount mismatch detected. Please review your cart and try again.",
          },
          { status: 400 }
        );
      }
    }

    // Structured diagnostics (never log secrets, API keys, signatures, or sensitive customer details)
    console.log("CREATE ORDER - DIAGNOSTICS", {
      frontendTotal: body.frontendTotal ?? null,
      serverCalculatedTotal: calc.grandTotal,
      authoritativeTotal: calc.grandTotal,
      razorpayAmountPaise: calc.amountInPaise,
      cartItems: calc.items.map((it) => ({
        name: it.productName,
        qty: it.quantity,
        price: it.unitPrice,
      })),
      couponCode: calc.couponCode || "None",
    });

    const rawKeyId = process.env.RAZORPAY_KEY_ID || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || "";
    const keyId = rawKeyId.trim().replace(/^["']|["']$/g, "").trim();

    const rawKeySecret = process.env.RAZORPAY_KEY_SECRET || "";
    const keySecret = rawKeySecret.trim().replace(/^["']|["']$/g, "").trim();

    if (!keyId || !keySecret) {
      console.warn("[RAZORPAY_CONFIG] Missing Razorpay credentials in server environment.", {
        hasKeyId: Boolean(keyId),
        hasKeySecret: Boolean(keySecret),
      });
      return NextResponse.json(
        {
          success: false,
          code: "GATEWAY_CONFIG_MISSING",
          error: "Online payment gateway is temporarily unavailable. Please choose Cash on Delivery or contact us on WhatsApp to complete your order.",
        },
        { status: 503 }
      );
    }

    const isTestKey = keyId.startsWith("rzp_test_");
    const isLiveKey = keyId.startsWith("rzp_live_");

    console.log("[RAZORPAY_ORDER_INIT]", {
      keyMode: isTestKey ? "TEST" : isLiveKey ? "LIVE" : "CUSTOM",
      keyPrefix: keyId.slice(0, 9),
      secretLength: keySecret.length,
      amountPaise: calc.amountInPaise,
    });

    // 2. Create Razorpay Order via REST API
    const authHeader = "Basic " + Buffer.from(`${keyId}:${keySecret}`).toString("base64");
    const receiptId = `rcpt_${Date.now()}_${Math.floor(Math.random() * 1000)}`;

    const razorpayRes = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization: authHeader,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: calc.amountInPaise,
        currency: "INR",
        receipt: receiptId,
        payment_capture: 1, // Auto-capture payment upon successful authorization
        notes: {
          customerName: String(customer.name || "").slice(0, 40),
          customerMobile: String(customer.mobile || "").slice(0, 15),
          customerCity: String(customer.city || "").slice(0, 30),
          itemsCount: String(calc.items.length),
          cartItems: JSON.stringify(calc.items.map((it) => ({ id: it.productId, q: it.quantity }))).slice(0, 250),
        },
      }),
    });

    if (!razorpayRes.ok) {
      const errJson = await razorpayRes.json().catch(() => ({}));
      const upstreamErrorDesc = errJson?.error?.description || "";
      const isAuthFailure = razorpayRes.status === 401 || upstreamErrorDesc.toLowerCase().includes("auth");

      if (isAuthFailure) {
        console.error("[RAZORPAY_AUTH_FAILURE] Upstream Razorpay rejected API credentials (HTTP 401 / Authentication failed).", {
          upstreamStatus: razorpayRes.status,
          upstreamError: upstreamErrorDesc,
          keyMode: isTestKey ? "TEST" : isLiveKey ? "LIVE" : "UNKNOWN",
          keyPrefix: keyId.slice(0, 9),
          secretLength: keySecret.length,
        });

        return NextResponse.json(
          {
            success: false,
            code: "GATEWAY_AUTH_FAILURE",
            error: "Payment gateway authentication error. Please contact store support or select Cash on Delivery.",
          },
          { status: 503 }
        );
      }

      console.error("[RAZORPAY_CREATE_ORDER_FAILED] Razorpay returned non-OK response:", {
        status: razorpayRes.status,
        error: errJson,
      });

      return NextResponse.json(
        {
          success: false,
          code: "GATEWAY_ERROR",
          error: upstreamErrorDesc || "Failed to initialize payment gateway order.",
        },
        { status: razorpayRes.status >= 500 ? 502 : 400 }
      );
    }

    const orderData = await razorpayRes.json();

    // Verify created Razorpay order amount matches authoritative expectation exactly
    if (orderData.amount !== calc.amountInPaise) {
      console.error("[Razorpay Order Create] Gateway returned order amount mismatch:", {
        gatewayOrderAmount: orderData.amount,
        expectedPaise: calc.amountInPaise,
      });
      return NextResponse.json(
        {
          success: false,
          error: "Payment gateway amount mismatch detected. Please try again.",
        },
        { status: 500 }
      );
    }

    console.log(
      `[Razorpay Order Create] Successfully created Razorpay gateway order ${orderData.id} for ₹${calc.grandTotal} (${orderData.amount} paise)`
    );

    // 3. Create/store pending order in Google Sheets database BEFORE customer pays
    const pendingOrder = await createPendingOrder({
      customer: {
        name: String(customer.name).trim(),
        mobile: String(customer.mobile).trim(),
        email: customer.email ? String(customer.email).trim() : "",
        address: customer.address ? String(customer.address).trim() : "",
        city: customer.city ? String(customer.city).trim() : "",
        state: customer.state ? String(customer.state).trim() : "Tamil Nadu",
        pincode: customer.pincode ? String(customer.pincode).trim() : "",
        notes: customer.notes ? String(customer.notes).trim() : "",
      },
      items: calc.items.map((it) => ({
        productId: it.productId,
        quantity: it.quantity,
      })),
      paymentMethod: "Razorpay Online",
      razorpayOrderId: orderData.id,
      razorpayAmount: calc.grandTotal,
      couponCode: calc.couponCode,
      discount: calc.discount,
    });

    const backendOrderId = pendingOrder.orderId || "";
    console.log("[RAZORPAY_CREATE_ORDER] Initialized database order:", {
      backendOrderId,
      razorpayOrderId: orderData.id,
      success: pendingOrder.success,
    });

    // 4. Issue server-signed token locking backendOrderId + razorpayOrderId + amount + couponCode
    const orderToken = createOrderToken({
      backendOrderId,
      razorpayOrderId: orderData.id,
      expectedAmountPaise: calc.amountInPaise,
      customerMobile: customer.mobile,
      couponCode: calc.couponCode,
      timestamp: Date.now(),
    });

    return NextResponse.json({
      success: true,
      orderId: backendOrderId || orderData.id,
      backendOrderId,
      razorpayOrderId: orderData.id,
      orderToken,
      amount: orderData.amount,
      currency: orderData.currency,
      keyId,
      subtotal: calc.subtotal,
      shipping: calc.shipping,
      discount: calc.discount,
      couponCode: calc.couponCode,
      gst: calc.gstTotal,
      grandTotal: calc.grandTotal,
    });
  } catch (err: unknown) {
    console.error("Create Razorpay Order exception:", err);
    return NextResponse.json(
      { success: false, error: "Internal server error occurred." },
      { status: 500 }
    );
  }
}
