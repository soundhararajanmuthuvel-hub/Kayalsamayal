import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { verifyOrderToken } from "@/lib/orderToken";
import { calculateOrderTotals, getProductPrice } from "@/lib/pricing";
import { confirmRazorpayOrder, validateCouponBackend } from "@/lib/api";
import { sendOrderConfirmationEmail } from "@/lib/email";
import { products } from "@/data/products";
import { CouponValidationResult } from "@/lib/coupons";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      orderToken,
      razorpay_payment_id,
      razorpay_order_id,
      razorpay_signature,
      customer,
      items,
    } = body;

    console.log("[PAYMENT_FLOW] 2 VERIFY_REQUEST", {
      hasOrderToken: !!orderToken,
      hasPaymentId: !!razorpay_payment_id,
      hasOrderId: !!razorpay_order_id,
      hasSignature: !!razorpay_signature,
      itemsCount: Array.isArray(items) ? items.length : 0,
      customerMobile: customer?.mobile ? String(customer.mobile).slice(-4).padStart(10, "*") : null,
    });

    if (!orderToken || !razorpay_payment_id || !razorpay_signature) {
      console.error("[PAYMENT_FLOW] 2 VERIFY_REQUEST_FAILED: Missing required payment verification parameters.");
      return NextResponse.json(
        { success: false, error: "Missing required payment verification parameters." },
        { status: 400 }
      );
    }

    // 1. Retrieve & validate the expected, trusted Razorpay Order ID from server-signed token
    const tokenPayload = verifyOrderToken(orderToken);
    if (!tokenPayload) {
      console.error("[PAYMENT_FLOW] 5 ORDER_TOKEN_VERIFICATION_FAILED: Invalid or expired payment session token.");
      return NextResponse.json(
        {
          success: false,
          error: "Invalid or expired payment session token. Verification failed.",
        },
        { status: 403 }
      );
    }

    const serverStoredRazorpayOrderId = tokenPayload.razorpayOrderId;

    // Verify client-returned order ID matches server-stored order ID if supplied
    if (razorpay_order_id && razorpay_order_id !== serverStoredRazorpayOrderId) {
      console.error("[PAYMENT_FLOW] 5 ORDER_TOKEN_VERIFICATION_FAILED: Order ID mismatch", {
        clientOrderId: razorpay_order_id,
        serverStoredOrderId: serverStoredRazorpayOrderId,
      });
      return NextResponse.json(
        {
          success: false,
          error: "Payment order ID mismatch. Verification failed.",
        },
        { status: 400 }
      );
    }

    console.log("[PAYMENT_FLOW] 5 ORDER_TOKEN_VERIFICATION_SUCCESS", {
      razorpayOrderId: serverStoredRazorpayOrderId,
    });

    const rawKeySecret = process.env.RAZORPAY_KEY_SECRET;
    const keySecret = (rawKeySecret || "").trim().replace(/^["']|["']$/g, "").trim();
    if (!keySecret) {
      console.error("[PAYMENT_FLOW] SERVER_CONFIG_ERROR: RAZORPAY_KEY_SECRET is missing.");
      return NextResponse.json(
        { success: false, error: "Payment configuration error on server." },
        { status: 500 }
      );
    }

    // 2. Strict HMAC-SHA256 signature verification using server-stored Order ID
    const signatureBody = `${serverStoredRazorpayOrderId}|${razorpay_payment_id}`;
    const expectedSignature = crypto
      .createHmac("sha256", keySecret)
      .update(signatureBody)
      .digest("hex");

    const sigBuf = Buffer.from(String(razorpay_signature), "utf-8");
    const expBuf = Buffer.from(expectedSignature, "utf-8");
    const isSignatureValid =
      sigBuf.length === expBuf.length && crypto.timingSafeEqual(sigBuf, expBuf);

    if (!isSignatureValid) {
      console.error("[PAYMENT_FLOW] 3 SIGNATURE_VERIFICATION_FAILED", {
        serverStoredRazorpayOrderId,
        razorpay_payment_id,
      });
      return NextResponse.json(
        { success: false, error: "Invalid payment signature. Payment could not be verified." },
        { status: 400 }
      );
    }

    console.log("[PAYMENT_FLOW] 3 SIGNATURE_VERIFICATION_SUCCESS", {
      serverStoredRazorpayOrderId,
      razorpay_payment_id,
    });

    // 3. Authoritative calculation & amount verification (with dynamic coupon validation if present)
    let dynamicValidation: CouponValidationResult | undefined;
    if (tokenPayload.couponCode && typeof tokenPayload.couponCode === "string" && tokenPayload.couponCode.trim()) {
      let approxSubtotal = 0;
      if (Array.isArray(items)) {
        for (const it of items) {
          const product = products.find((p) => p.id === it.productId);
          if (product) {
            approxSubtotal += getProductPrice(product) * Math.max(1, Number(it.quantity) || 1);
          }
        }
      }
      const backendVal = await validateCouponBackend(
        tokenPayload.couponCode,
        approxSubtotal,
        customer?.mobile || tokenPayload.customerMobile
      );
      if (backendVal.success !== false && (backendVal.valid === true || backendVal.valid === false)) {
        if (backendVal.valid) {
          dynamicValidation = {
            valid: true,
            code: backendVal.code || tokenPayload.couponCode.trim().toUpperCase(),
            discountAmount: backendVal.discountAmount,
            discountType: backendVal.discountType,
            discountValue: backendVal.discountValue,
            maximumDiscount: backendVal.maximumDiscount,
            message: backendVal.message,
          };
        }
      }
    }

    const calc = calculateOrderTotals(items, {
      couponCode: tokenPayload.couponCode,
      customerMobile: customer?.mobile || tokenPayload.customerMobile,
      couponValidation: dynamicValidation,
    });

    if (!calc.valid) {
      console.error("[PAYMENT_FLOW] 4 AMOUNT_VERIFICATION_FAILED", calc.error);
      return NextResponse.json(
        { success: false, error: calc.error || "Invalid order calculation." },
        { status: 400 }
      );
    }

    if (calc.amountInPaise !== tokenPayload.expectedAmountPaise) {
      console.error("[PAYMENT_FLOW] 4 AMOUNT_VERIFICATION_FAILED: Mismatch", {
        calculatedPaise: calc.amountInPaise,
        tokenExpectedPaise: tokenPayload.expectedAmountPaise,
      });
      return NextResponse.json(
        {
          success: false,
          error: "Order amount mismatch detected. Order could not be confirmed.",
        },
        { status: 400 }
      );
    }

    console.log("[PAYMENT_FLOW] 4 AMOUNT_VERIFICATION_SUCCESS", {
      amountInPaise: calc.amountInPaise,
      grandTotal: calc.grandTotal,
    });

    // 4. Server-Side Gateway Verification: Fetch Razorpay Payment Entity via REST API
    const rawKeyId = process.env.RAZORPAY_KEY_ID || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
    const keyId = (rawKeyId || "").trim().replace(/^["']|["']$/g, "").trim();
    const authHeader = "Basic " + Buffer.from(`${keyId}:${keySecret}`).toString("base64");
    const paymentApiRes = await fetch(
      `https://api.razorpay.com/v1/payments/${razorpay_payment_id}`,
      {
        headers: {
          Authorization: authHeader,
          "Content-Type": "application/json",
        },
      }
    );

    if (!paymentApiRes.ok) {
      const errData = await paymentApiRes.json().catch(() => ({}));
      console.error("[RAZORPAY_PAYMENT_FLOW] RAZORPAY_PAYMENT_STATUS_FETCH_FAILED", errData);
      return NextResponse.json(
        {
          success: false,
          error: "Could not verify payment status with payment gateway. Please contact support.",
        },
        { status: 502 }
      );
    }

    const paymentEntity = await paymentApiRes.json();

    // Verify payment entity fields strictly
    if (paymentEntity.order_id !== serverStoredRazorpayOrderId) {
      console.error("[RAZORPAY_PAYMENT_FLOW] RAZORPAY_ORDER_MISMATCH", {
        paymentOrderId: paymentEntity.order_id,
        expectedOrderId: serverStoredRazorpayOrderId,
      });
      return NextResponse.json(
        {
          success: false,
          error: "Payment does not match the active checkout order session.",
        },
        { status: 400 }
      );
    }

    if (paymentEntity.currency !== "INR") {
      console.error("[RAZORPAY_PAYMENT_FLOW] INVALID_CURRENCY", paymentEntity.currency);
      return NextResponse.json(
        { success: false, error: "Invalid payment currency." },
        { status: 400 }
      );
    }

    if (paymentEntity.amount !== calc.amountInPaise) {
      console.error("[RAZORPAY_PAYMENT_FLOW] PAYMENT_ENTITY_AMOUNT_MISMATCH", {
        gatewayAmount: paymentEntity.amount,
        expectedAmount: calc.amountInPaise,
      });
      return NextResponse.json(
        { success: false, error: "Payment amount does not match order value." },
        { status: 400 }
      );
    }

    // Razorpay payment status handling:
    // If the payment is in "authorized" state, auto-capture it via Razorpay Capture API
    let paymentStatus = paymentEntity.status;
    if (paymentStatus === "authorized") {
      console.log("[RAZORPAY_PAYMENT_FLOW] RAZORPAY_PAYMENT_STATUS_AUTHORIZED - Capturing payment...", {
        paymentId: razorpay_payment_id,
        amount: calc.amountInPaise,
      });
      try {
        const captureRes = await fetch(
          `https://api.razorpay.com/v1/payments/${razorpay_payment_id}/capture`,
          {
            method: "POST",
            headers: {
              Authorization: authHeader,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              amount: calc.amountInPaise,
              currency: "INR",
            }),
          }
        );
        if (captureRes.ok) {
          const capturedEntity = await captureRes.json();
          paymentStatus = capturedEntity.status;
          console.log("[RAZORPAY_PAYMENT_FLOW] RAZORPAY_PAYMENT_STATUS_CAPTURED_AFTER_CAPTURE", {
            paymentId: razorpay_payment_id,
            status: paymentStatus,
          });
        } else {
          // If capture returned 400, re-fetch to see if auto-capture completed concurrently
          const refetchRes = await fetch(`https://api.razorpay.com/v1/payments/${razorpay_payment_id}`, {
            headers: { Authorization: authHeader, "Content-Type": "application/json" },
          });
          if (refetchRes.ok) {
            const refetched = await refetchRes.json();
            paymentStatus = refetched.status;
          }
        }
      } catch (capErr) {
        console.error("[RAZORPAY_PAYMENT_FLOW] Capture API exception:", capErr);
      }
    }

    if (paymentStatus !== "captured") {
      console.error("[RAZORPAY_PAYMENT_FLOW] RAZORPAY_PAYMENT_STATUS_NOT_CAPTURED", {
        paymentId: razorpay_payment_id,
        status: paymentStatus,
      });
      return NextResponse.json(
        {
          success: false,
          error: `Payment is not in captured status (current status: ${paymentStatus}). Order was not created.`,
        },
        { status: 400 }
      );
    }

    console.log("[RAZORPAY_PAYMENT_FLOW] RAZORPAY_PAYMENT_STATUS_CONFIRMED", {
      paymentId: razorpay_payment_id,
      status: paymentStatus,
    });

    // 5. Create & confirm Kayal Samayal order in Google Apps Script database idempotently
    const rawAuthSecret = process.env.SERVER_AUTH_SECRET || process.env.RAZORPAY_KEY_SECRET;
    const serverAuthSecret = (rawAuthSecret || "").trim().replace(/^["']|["']$/g, "").trim();

    if (!serverAuthSecret) {
      console.warn("[PAYMENT_VERIFICATION] Neither SERVER_AUTH_SECRET nor RAZORPAY_KEY_SECRET configured.");
    }

    const cleanOrderId = String(serverStoredRazorpayOrderId || "").trim();
    const cleanPaymentId = String(razorpay_payment_id || "").trim();

    const serverAuthToken = crypto
      .createHmac("sha256", serverAuthSecret)
      .update(`KAYAL_ORDER_AUTH:${cleanOrderId}:${cleanPaymentId}`)
      .digest("hex");

    const orderResponse = await confirmRazorpayOrder({
      orderId: tokenPayload.backendOrderId,
      razorpayOrderId: serverStoredRazorpayOrderId,
      razorpayPaymentId: razorpay_payment_id,
      razorpaySignature: razorpay_signature,
      razorpayAmount: calc.grandTotal,
      serverAuthToken,
      customer: {
        name: String(customer?.name || "").trim(),
        mobile: String(customer?.mobile || "").trim(),
        email: customer?.email ? String(customer.email).trim() : "",
        address: customer?.address ? String(customer.address).trim() : "",
        city: customer?.city ? String(customer.city).trim() : "",
        state: customer?.state ? String(customer.state).trim() : "Tamil Nadu",
        pincode: customer?.pincode ? String(customer.pincode).trim() : "",
        notes: customer?.notes ? String(customer.notes).trim() : "",
      },
      items: calc.items.map((it) => ({
        productId: it.productId,
        productName: it.productName,
        tier: it.tier,
        quantity: it.quantity,
        unitPrice: it.unitPrice,
        gstRate: it.gstRate,
        lineTotal: it.lineTotal,
      })),
      couponCode: calc.couponCode,
      discount: calc.discount,
      items_notes:
        calc.items.map((it) => `${it.productName} x${it.quantity} (₹${it.lineTotal})`).join("; ") +
        (customer?.notes ? ` | Notes: ${customer.notes}` : ""),
    });

    if (!orderResponse || !orderResponse.success || (orderResponse as { orderItemsSaved?: boolean }).orderItemsSaved === false) {
      const errMsg =
        (orderResponse as { orderItemsError?: string })?.orderItemsError ||
        orderResponse?.error ||
        orderResponse?.message ||
        "Failed to persist order in database.";
      console.error("[PAYMENT_VERIFICATION_PERSISTENCE_FAILED]", {
        backendOrderId: orderResponse?.orderId || null,
        razorpayOrderId: serverStoredRazorpayOrderId,
        razorpayPaymentId: razorpay_payment_id,
        appsScriptSuccess: orderResponse?.success ?? false,
        appsScriptStep: orderResponse?.step || "createOrder",
        ordersRowCreated: false,
        error: errMsg,
      });

      // Safe recovery: Payment was verified and captured on Razorpay gateway,
      // but database persistence failed. Report persistenceError honestly so UI
      // never claims "Order saved to database" when Sheets write failed.
      const fallbackOrderId = tokenPayload.backendOrderId || `KYS-${serverStoredRazorpayOrderId.slice(-8)}`;
      return NextResponse.json({
        success: true,
        persisted: false,
        paymentVerified: true,
        persistenceError: errMsg,
        orderId: fallbackOrderId,
        customerId: "",
        grandTotal: calc.grandTotal,
        paymentStatus: "Paid",
        paymentMethod: "Razorpay Online",
        recovered: true,
        message: "Payment verified with Razorpay, but order saving is pending. Please do not pay again.",
        orderResponse: {
          success: true,
          persisted: false,
          orderId: fallbackOrderId,
          customerId: "",
          subtotal: calc.subtotal,
          shipping: calc.shipping,
          discount: calc.discount,
          gst: calc.gstTotal,
          grandTotal: calc.grandTotal,
          paymentStatus: "Paid",
          paymentMethod: "Razorpay Online",
          orderStatus: "Payment Verified (Sync Pending)",
          recovered: true,
          message: `Payment verified with Razorpay gateway. Database sync pending (${errMsg}).`,
          items: calc.items.map((it) => ({
            productId: it.productId,
            productName: it.productName,
            tier: it.tier,
            quantity: it.quantity,
            unitPrice: it.unitPrice,
            total: it.lineTotal,
          })),
        },
      });
    }

    console.log("[PAYMENT_VERIFICATION_SUCCESS]", {
      backendOrderId: orderResponse.orderId,
      razorpayOrderId: serverStoredRazorpayOrderId,
      razorpayPaymentId: razorpay_payment_id,
      appsScriptSuccess: true,
      appsScriptStep: orderResponse.step || "Completed",
      ordersRowCreated: true,
      idempotent: !!orderResponse.idempotent,
    });

    const emailResult = await sendOrderConfirmationEmail({
      orderId: orderResponse.orderId || serverStoredRazorpayOrderId,
      customerName: String(customer?.name || "").trim(),
      customerEmail: String(customer?.email || "").trim(),
      paymentMethod: "Razorpay Online",
      paymentStatus: "Paid",
      subtotal: calc.subtotal,
      gst: calc.gstTotal,
      shipping: calc.shipping,
      couponCode: calc.couponCode,
      discount: calc.discount,
      grandTotal: calc.grandTotal,
      items: calc.items.map((it) => ({
        name: it.productName,
        quantity: it.quantity,
        unitPrice: it.unitPrice,
        total: it.lineTotal,
      })),
      address: customer?.address ? String(customer.address).trim() : "",
      city: customer?.city ? String(customer.city).trim() : "",
      state: customer?.state ? String(customer.state).trim() : "Tamil Nadu",
      pincode: customer?.pincode ? String(customer.pincode).trim() : "",
    }).catch(() => ({ sent: false, error: "Email dispatch exception" }));

    return NextResponse.json({
      success: true,
      persisted: true,
      emailSent: emailResult.sent,
      orderId: orderResponse.orderId,
      customerId: orderResponse.customerId,
      grandTotal: orderResponse.grandTotal,
      paymentStatus: "Paid",
      paymentMethod: "Razorpay Online",
      orderResponse,
    });
  } catch (err: unknown) {
    console.error("[PAYMENT_FLOW] VERIFY_EXCEPTION", err);
    return NextResponse.json(
      { success: false, error: "Internal server error verifying payment." },
      { status: 500 }
    );
  }
}
