import { NextRequest, NextResponse } from "next/server";
import { API_URL } from "@/lib/api";
import { requireAdminSession } from "@/lib/admin-session";
import { sendOrderConfirmationEmail } from "@/lib/email";

export async function POST(req: NextRequest) {
  const session = requireAdminSession(req);
  if (!session.authenticated) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const orderId = String(body.orderId || "").trim();

    if (!orderId) {
      return NextResponse.json({ success: false, error: "orderId is required." }, { status: 400 });
    }
    if (!API_URL) {
      return NextResponse.json({ success: false, error: "API_URL not configured." }, { status: 500 });
    }

    const orderRes = await fetch(`${API_URL}?action=order&id=${encodeURIComponent(orderId)}`, {
      method: "GET",
      headers: { Accept: "application/json" },
      cache: "no-store",
    });

    if (!orderRes.ok) {
      return NextResponse.json(
        { success: false, error: `Failed to fetch order (HTTP ${orderRes.status}).` },
        { status: 502 }
      );
    }

    const orderJson = await orderRes.json().catch(() => null);
    const o = orderJson?.data?.order;
    if (!orderJson?.success || !o) {
      return NextResponse.json({ success: false, error: "Order not found." }, { status: 404 });
    }

    const sigVerified = String(o["Signature Verified"] || "").trim();
    const paymentStatus = String(o["Payment Status"] || o["Status"] || "").trim();
    const isPaid =
      sigVerified === "Yes" ||
      /verified/i.test(sigVerified) ||
      /^paid$/i.test(paymentStatus);

    if (!isPaid) {
      return NextResponse.json(
        { success: false, error: "Cannot resend confirmation email for an unpaid order." },
        { status: 400 }
      );
    }

    const customerEmail = String(o["Email"] || o.email || "").trim();
    if (!customerEmail) {
      return NextResponse.json(
        { success: false, error: "Order has no customer email address." },
        { status: 400 }
      );
    }

    const items = Array.isArray(orderJson?.data?.items)
      ? orderJson.data.items.map((it: { name?: string; qty?: number; price?: number }) => {
          const qty = Math.max(1, Number(it.qty || 1));
          const total = Number(it.price || 0);
          return {
            name: String(it.name || "Item"),
            quantity: qty,
            unitPrice: qty > 0 ? Math.round((total / qty) * 100) / 100 : total,
            total,
          };
        })
      : [];

    const result = await sendOrderConfirmationEmail({
      orderId: String(o["Order ID"] || orderId),
      orderDate: String(o["Order Date"] || o["Timestamp"] || ""),
      customerName: String(o["Full Name"] || o["Customer Name"] || "Valued Customer"),
      customerEmail,
      paymentMethod: String(o["Payment Method"] || "Razorpay Online"),
      paymentStatus: "Paid",
      subtotal: Number(o["Subtotal"] || o["Grand Total"] || 0),
      gst: Number(o["GST"] || 0),
      shipping: Number(o["Shipping"] || 0),
      couponCode: String(o["Coupon Code"] || ""),
      discount: Number(o["Discount"] || 0),
      grandTotal: Number(o["Grand Total"] || o["Final Amount"] || o["Amount"] || 0),
      items,
      address: String(o["Shipping Address"] || o["Address"] || ""),
      city: String(o["City/Town"] || ""),
      state: String(o["State"] || ""),
      pincode: String(o["Pincode"] || ""),
      forceResend: true,
    });

    if (!result.sent) {
      return NextResponse.json(
        { success: false, error: result.error || "Failed to send confirmation email." },
        { status: 502 }
      );
    }

    console.log("[ADMIN_RESEND_EMAIL]", {
      admin: session.username,
      orderId,
      emailId: result.id,
    });

    return NextResponse.json({
      success: true,
      emailId: result.id,
      message: `Confirmation email sent to ${customerEmail}`,
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : "Internal server error." },
      { status: 500 }
    );
  }
}
