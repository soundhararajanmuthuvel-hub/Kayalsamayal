export interface ReceiptLineItem {
  name: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

export interface ReceiptData {
  orderId: string;
  paymentId?: string;
  customerName: string;
  orderDate: string;
  paymentMethod: string;
  paymentStatus: string;
  subtotal?: number;
  gst?: number;
  shipping?: number;
  couponCode?: string;
  discount?: number;
  grandTotal: number;
  items?: ReceiptLineItem[];
  address?: string;
  city?: string;
  state?: string;
  pincode?: string;
  mobile?: string;
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = String(text || "").split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : [""];
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export async function generateReceiptPng(data: ReceiptData): Promise<Blob> {
  const W = 1080;
  const padX = 64;
  const cardX = 48;
  const cardW = W - cardX * 2;
  const innerPad = 48;
  const contentW = cardW - innerPad * 2;

  const isCod = /cod|cash/i.test(data.paymentMethod || "");
  const items = Array.isArray(data.items) ? data.items : [];

  // Pre-calculate dynamic height
  const tempCanvas = document.createElement("canvas");
  const tCtx = tempCanvas.getContext("2d")!;
  tCtx.font = "500 24px Georgia, serif";

  let itemsHeight = 0;
  for (const item of items) {
    const wrapped = wrapText(tCtx, item.name, contentW - 260);
    itemsHeight += wrapped.length * 32 + 18;
  }

  const fullAddress = [data.address, data.city, data.state, data.pincode]
    .filter(Boolean)
    .join(", ");
  tCtx.font = "400 22px system-ui, -apple-system, sans-serif";
  const addrLines = fullAddress ? wrapText(tCtx, fullAddress, contentW) : [];

  const baseHeight = 980;
  const H = Math.max(
    1280,
    baseHeight + itemsHeight + addrLines.length * 30 + (data.couponCode ? 46 : 0) + (data.paymentId ? 44 : 0)
  );

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;

  // 1. Warm Cream Background
  ctx.fillStyle = "#F8F3E9";
  ctx.fillRect(0, 0, W, H);

  // 2. White Receipt Card
  drawRoundedRect(ctx, cardX, 48, cardW, H - 96, 28);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#E5DDD0";
  ctx.stroke();

  let y = 112;
  const left = cardX + innerPad;
  const right = cardX + cardW - innerPad;

  // Brand Header
  ctx.fillStyle = "#0B3527";
  ctx.font = "bold 42px Georgia, serif";
  ctx.fillText("KAYAL SAMAYAL", left, y);

  ctx.fillStyle = "#C6923B";
  ctx.font = "600 20px system-ui, -apple-system, sans-serif";
  ctx.fillText("PAYMENT RECEIPT", left, y + 36);

  // Status Pill
  const statusText = isCod ? "CASH ON DELIVERY" : "✓ PAYMENT SUCCESSFUL";
  ctx.font = "bold 20px system-ui, -apple-system, sans-serif";
  const pillW = ctx.measureText(statusText).width + 36;
  drawRoundedRect(ctx, right - pillW, y - 30, pillW, 44, 22);
  ctx.fillStyle = isCod ? "#FEF3C7" : "#ECFDF5";
  ctx.fill();
  ctx.fillStyle = isCod ? "#92400E" : "#065F46";
  ctx.fillText(statusText, right - pillW + 18, y - 1);

  y += 74;
  ctx.strokeStyle = "#E5DDD0";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(left, y);
  ctx.lineTo(right, y);
  ctx.stroke();

  // Payment Summary
  y += 46;
  ctx.fillStyle = "#29251F";
  ctx.font = "400 24px system-ui, -apple-system, sans-serif";
  ctx.fillText(`Thank you, ${data.customerName || "Valued Customer"}`, left, y);

  y += 54;
  ctx.fillStyle = "#0B3527";
  ctx.font = "bold 56px Georgia, serif";
  ctx.fillText(`₹${data.grandTotal}`, left, y);

  ctx.fillStyle = "#6B655D";
  ctx.font = "600 20px system-ui, -apple-system, sans-serif";
  ctx.fillText(isCod ? "PAYABLE ON DELIVERY (INR)" : "AMOUNT PAID (INR)", left, y + 32);

  y += 66;
  ctx.beginPath();
  ctx.moveTo(left, y);
  ctx.lineTo(right, y);
  ctx.stroke();

  // Order Details
  y += 42;
  const drawRow = (label: string, val: string, boldVal = false) => {
    ctx.fillStyle = "#6B655D";
    ctx.font = "500 22px system-ui, -apple-system, sans-serif";
    ctx.fillText(label, left, y);

    ctx.fillStyle = "#29251F";
    ctx.font = `${boldVal ? "700" : "500"} 22px system-ui, -apple-system, sans-serif`;
    const vw = ctx.measureText(val).width;
    ctx.fillText(val, right - vw, y);
    y += 38;
  };

  drawRow("Order ID", data.orderId, true);
  if (data.paymentId) drawRow("Razorpay Payment ID", data.paymentId);
  drawRow("Order Date", data.orderDate);
  drawRow("Payment Method", data.paymentMethod);
  drawRow("Payment Status", data.paymentStatus, true);
  if (data.couponCode) drawRow("Coupon Applied", data.couponCode, true);

  // Products
  if (items.length > 0) {
    y += 14;
    ctx.beginPath();
    ctx.moveTo(left, y);
    ctx.lineTo(right, y);
    ctx.stroke();
    y += 40;

    ctx.fillStyle = "#0B3527";
    ctx.font = "bold 24px Georgia, serif";
    ctx.fillText("Items Ordered", left, y);
    y += 36;

    for (const item of items) {
      ctx.fillStyle = "#29251F";
      ctx.font = "500 22px system-ui, -apple-system, sans-serif";
      const lines = wrapText(ctx, `${item.name} × ${item.quantity}`, contentW - 180);
      const itemTotalStr = `₹${item.total}`;
      const tw = ctx.measureText(itemTotalStr).width;
      ctx.fillText(itemTotalStr, right - tw, y);
      for (const line of lines) {
        ctx.fillText(line, left, y);
        y += 30;
      }
      y += 8;
    }
  }

  // Price Breakdown
  y += 12;
  ctx.beginPath();
  ctx.moveTo(left, y);
  ctx.lineTo(right, y);
  ctx.stroke();
  y += 40;

  if (data.subtotal !== undefined && data.subtotal > 0) {
    drawRow("Subtotal", `₹${data.subtotal}`);
  }
  if (data.gst !== undefined && data.gst > 0) {
    drawRow("GST", `₹${data.gst}`);
  }
  if (data.shipping !== undefined) {
    drawRow("Shipping", data.shipping === 0 ? "FREE" : `₹${data.shipping}`);
  }
  if (data.discount !== undefined && data.discount > 0) {
    drawRow("Coupon Discount", `-₹${data.discount}`);
  }
  drawRow(isCod ? "Total Payable" : "Total Paid", `₹${data.grandTotal}`, true);

  // Delivery Info
  if (fullAddress) {
    y += 14;
    ctx.beginPath();
    ctx.moveTo(left, y);
    ctx.lineTo(right, y);
    ctx.stroke();
    y += 40;

    ctx.fillStyle = "#0B3527";
    ctx.font = "bold 22px Georgia, serif";
    ctx.fillText("Delivery Address", left, y);
    y += 32;

    ctx.fillStyle = "#29251F";
    ctx.font = "400 21px system-ui, -apple-system, sans-serif";
    for (const line of addrLines) {
      ctx.fillText(line, left, y);
      y += 28;
    }
    if (data.mobile) {
      ctx.fillText(`Phone: ${data.mobile}`, left, y + 4);
      y += 32;
    }
  }

  // Footer
  const footerY = H - 108;
  ctx.strokeStyle = "#E5DDD0";
  ctx.beginPath();
  ctx.moveTo(left, footerY - 34);
  ctx.lineTo(right, footerY - 34);
  ctx.stroke();

  ctx.fillStyle = "#0B3527";
  ctx.font = "600 21px Georgia, serif";
  ctx.fillText("Thank you for choosing Kayal Samayal.", left, footerY);

  ctx.fillStyle = "#6B655D";
  ctx.font = "400 18px system-ui, -apple-system, sans-serif";
  ctx.fillText("https://www.kayalsamayal.in", left, footerY + 30);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Failed to generate PNG receipt."));
    }, "image/png");
  });
}
