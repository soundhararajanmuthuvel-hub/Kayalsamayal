import { NextRequest, NextResponse } from "next/server";
import { sendOrderConfirmationEmail } from "@/lib/email";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const orderId = String(body.orderId || "").trim();
    const customerEmail = String(body.customerEmail || "").trim();

    if (!orderId || !customerEmail) {
      return NextResponse.json(
        { success: false, error: "orderId and customerEmail are required." },
        { status: 400 }
      );
    }

    const result = await sendOrderConfirmationEmail({
      orderId,
      orderDate: body.orderDate,
      customerName: String(body.customerName || "Valued Customer"),
      customerEmail,
      paymentMethod: String(body.paymentMethod || "Razorpay Online"),
      paymentStatus: String(body.paymentStatus || "Paid"),
      subtotal: Number(body.subtotal || body.grandTotal || 0),
      gst: Number(body.gst || 0),
      shipping: Number(body.shipping || 0),
      couponCode: body.couponCode,
      discount: Number(body.discount || 0),
      grandTotal: Number(body.grandTotal || 0),
      items: Array.isArray(body.items) ? body.items : [],
      address: body.address,
      city: body.city,
      state: body.state,
      pincode: body.pincode,
      forceResend: true,
    });

    if (!result.sent) {
      return NextResponse.json(
        { success: false, error: result.error || "Failed to send confirmation email." },
        { status: result.skipped ? 400 : 502 }
      );
    }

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
