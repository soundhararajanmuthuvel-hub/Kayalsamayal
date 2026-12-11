export interface OrderEmailItem {
  name: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

export interface OrderEmailData {
  orderId: string;
  orderDate?: string;
  customerName: string;
  customerEmail: string;
  paymentMethod: string;
  paymentStatus: string;
  subtotal: number;
  gst?: number;
  shipping: number;
  couponCode?: string;
  discount: number;
  grandTotal: number;
  items: OrderEmailItem[];
  address?: string;
  city?: string;
  state?: string;
  pincode?: string;
  forceResend?: boolean;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function escapeHtml(str?: string): string {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildOrderEmailHtml(data: OrderEmailData): string {
  const isCod = /cod|cash/i.test(data.paymentMethod || "");
  const heading = isCod ? "Order Received (Cash on Delivery)" : "Order Confirmed & Payment Received";
  const subheading = isCod
    ? "Thank you for your order. Please keep cash ready at the time of delivery."
    : "Thank you for your payment. Your order has been confirmed and is being prepared.";

  const itemRows = (data.items || [])
    .map(
      (it) => `
      <tr>
        <td style="padding:10px 0;border-bottom:1px solid #E5DDD0;color:#29251F;font-size:14px;">
          ${escapeHtml(it.name)} &times; ${it.quantity}
        </td>
        <td style="padding:10px 0;border-bottom:1px solid #E5DDD0;color:#29251F;font-size:14px;text-align:right;white-space:nowrap;">
          &#8377;${it.total}
        </td>
      </tr>`
    )
    .join("");

  const fullAddress = [data.address, data.city, data.state, data.pincode]
    .filter(Boolean)
    .map(escapeHtml)
    .join(", ");

  return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background-color:#F8F3E9;font-family:Georgia,'Times New Roman',serif;color:#29251F;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#F8F3E9;padding:32px 16px;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background-color:#FFFFFF;border:1px solid #E5DDD0;border-radius:16px;overflow:hidden;">
          <tr>
            <td style="background-color:#0B3527;padding:24px 32px;text-align:center;">
              <img src="https://www.kayalsamayal.in/logo.png" alt="Kayal Samayal" width="64" height="64" style="border-radius:12px;display:block;margin:0 auto 12px;" />
              <h1 style="margin:0;color:#F8F3E9;font-size:22px;letter-spacing:0.5px;">KAYAL SAMAYAL</h1>
              <p style="margin:6px 0 0;color:#C6923B;font-size:12px;font-family:Arial,sans-serif;letter-spacing:1.5px;text-transform:uppercase;">${escapeHtml(heading)}</p>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 32px;font-family:Arial,sans-serif;">
              <p style="margin:0 0 12px;font-size:15px;">Dear <strong>${escapeHtml(data.customerName || "Valued Customer")}</strong>,</p>
              <p style="margin:0 0 20px;font-size:14px;color:#575048;line-height:1.5;">${escapeHtml(subheading)}</p>

              <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#F8F3E9;border-radius:10px;padding:14px 16px;margin-bottom:20px;font-size:13px;">
                <tr><td style="padding:4px 0;color:#575048;">Order ID</td><td style="padding:4px 0;text-align:right;font-weight:bold;color:#0B3527;">${escapeHtml(data.orderId)}</td></tr>
                <tr><td style="padding:4px 0;color:#575048;">Order Date</td><td style="padding:4px 0;text-align:right;">${escapeHtml(data.orderDate || new Date().toLocaleString("en-IN"))}</td></tr>
                <tr><td style="padding:4px 0;color:#575048;">Payment Method</td><td style="padding:4px 0;text-align:right;">${escapeHtml(data.paymentMethod)}</td></tr>
                <tr><td style="padding:4px 0;color:#575048;">Payment Status</td><td style="padding:4px 0;text-align:right;font-weight:bold;color:#0B3527;">${escapeHtml(data.paymentStatus)}</td></tr>
              </table>

              <h2 style="margin:0 0 10px;font-size:15px;color:#0B3527;font-family:Georgia,serif;">Order Items</h2>
              <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:18px;">
                ${itemRows}
              </table>

              <table width="100%" cellpadding="0" cellspacing="0" style="font-size:13px;margin-bottom:20px;">
                <tr><td style="padding:4px 0;color:#575048;">Subtotal</td><td style="padding:4px 0;text-align:right;">&#8377;${data.subtotal}</td></tr>
                ${data.gst && data.gst > 0 ? `<tr><td style="padding:4px 0;color:#575048;">GST</td><td style="padding:4px 0;text-align:right;">&#8377;${data.gst}</td></tr>` : ""}
                <tr><td style="padding:4px 0;color:#575048;">Shipping</td><td style="padding:4px 0;text-align:right;">${data.shipping === 0 ? "FREE" : `&#8377;${data.shipping}`}</td></tr>
                ${data.discount > 0 ? `<tr><td style="padding:4px 0;color:#065F46;">Discount${data.couponCode ? ` (${escapeHtml(data.couponCode)})` : ""}</td><td style="padding:4px 0;text-align:right;color:#065F46;">-&#8377;${data.discount}</td></tr>` : ""}
                <tr><td style="padding:10px 0 0;border-top:2px solid #0B3527;font-size:16px;font-weight:bold;color:#0B3527;">${isCod ? "Total Payable" : "Total Paid"}</td><td style="padding:10px 0 0;border-top:2px solid #0B3527;font-size:16px;font-weight:bold;color:#0B3527;text-align:right;">&#8377;${data.grandTotal}</td></tr>
              </table>

              ${fullAddress ? `<p style="margin:0 0 6px;font-size:13px;font-weight:bold;color:#0B3527;">Delivery Address</p><p style="margin:0 0 20px;font-size:13px;color:#575048;line-height:1.5;">${fullAddress}</p>` : ""}

              <p style="margin:0;font-size:12px;color:#575048;">Need help? Contact us on WhatsApp at <strong>+91 9003860616</strong> or visit <a href="https://www.kayalsamayal.in" style="color:#0B3527;font-weight:bold;">kayalsamayal.in</a>.</p>
            </td>
          </tr>
          <tr>
            <td style="background-color:#F8F3E9;padding:16px 32px;text-align:center;font-family:Arial,sans-serif;font-size:11px;color:#6B655D;">
              Kayal Samayal &middot; Tirupattur, Tamil Nadu &middot; <a href="https://www.kayalsamayal.in" style="color:#0B3527;">https://www.kayalsamayal.in</a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export async function sendOrderConfirmationEmail(
  data: OrderEmailData
): Promise<{ sent: boolean; skipped?: boolean; error?: string; id?: string }> {
  const apiKey = (process.env.EMAIL_API_KEY || "").trim();
  const from = (process.env.ORDER_EMAIL_FROM || "Kayal Samayal <orders@kayalsamayal.in>").trim();
  const replyTo = (process.env.ORDER_EMAIL_REPLY_TO || "kayalsamayaloffical@gmail.com").trim();

  if (!apiKey || !from) {
    return {
      sent: false,
      skipped: true,
      error: "EMAIL_API_KEY or ORDER_EMAIL_FROM not configured.",
    };
  }

  const to = String(data.customerEmail || "").trim();
  if (!to || !EMAIL_REGEX.test(to)) {
    return { sent: false, skipped: true, error: "Invalid or missing customer email." };
  }

  const isCod = /cod|cash/i.test(data.paymentMethod || "");
  const subject = isCod
    ? `Kayal Samayal Order Received (${data.orderId}) - Cash on Delivery`
    : `Kayal Samayal Order Confirmed (${data.orderId}) - Payment Received`;

  const headers: Record<string, string> = {
    Authorization: `Bearer ${apiKey}`,
    "Content-Type": "application/json",
  };

  if (!data.forceResend) {
    headers["Idempotency-Key"] = `order-${data.orderId}-${isCod ? "cod" : "paid"}`;
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers,
      body: JSON.stringify({
        from,
        to: [to],
        ...(replyTo ? { reply_to: replyTo } : {}),
        subject,
        html: buildOrderEmailHtml(data),
      }),
    });

    const json = await res.json().catch(() => null);
    if (!res.ok) {
      return { sent: false, error: json?.message || `Email provider HTTP ${res.status}` };
    }
    return { sent: true, id: json?.id };
  } catch (err) {
    return { sent: false, error: err instanceof Error ? err.message : "Email send failed." };
  }
}
