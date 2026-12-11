"use client";

import React, { useState } from "react";
import { Share2, Check } from "lucide-react";
import { Button } from "@/components/ui/button";

interface ShareReceiptButtonProps {
  orderId: string;
  customerName?: string;
  orderDate?: string;
  paymentMethod?: string;
  paymentStatus?: string;
  subtotal?: number;
  couponCode?: string;
  discount?: number;
  grandTotal: number;
}

export function ShareReceiptButton({
  orderId,
  customerName,
  orderDate,
  paymentMethod,
  paymentStatus,
  subtotal,
  couponCode,
  discount,
  grandTotal,
}: ShareReceiptButtonProps) {
  const [copied, setCopied] = useState(false);

  const buildReceiptText = () => {
    const lines = [
      "KAYAL SAMAYAL",
      "ORDER PAYMENT RECEIPT",
      "",
      `Order ID: ${orderId}`,
      `Customer: ${customerName || "Valued Customer"}`,
      `Date: ${orderDate || new Date().toLocaleString("en-IN")}`,
      `Payment Method: ${paymentMethod || "Online"}`,
      `Payment Status: ${paymentStatus || "Confirmed"}`,
    ];

    if (subtotal !== undefined && subtotal > 0) {
      lines.push(`Subtotal: ₹${subtotal}`);
    }
    if (couponCode) {
      lines.push(`Coupon: ${couponCode}`);
    }
    if (discount !== undefined && discount > 0) {
      lines.push(`Discount: ₹${discount}`);
    }

    lines.push(
      `Total Paid: ₹${grandTotal}`,
      "",
      "Thank you for shopping with Kayal Samayal!",
      "",
      "https://www.kayalsamayal.in"
    );

    return lines.join("\n");
  };

  const handleShare = async () => {
    const text = buildReceiptText();

    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: `Kayal Samayal Receipt - ${orderId}`,
          text,
          url: "https://www.kayalsamayal.in",
        });
        return;
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") {
          return;
        }
      }
    }

    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
      } catch {
        // ignore clipboard errors
      }
    }
  };

  return (
    <Button
      type="button"
      variant="outline"
      size="touch"
      onClick={handleShare}
      className="font-bold gap-1.5"
    >
      {copied ? <Check className="h-4 w-4 text-emerald-700" /> : <Share2 className="h-4 w-4" />}
      <span>{copied ? "Receipt Copied!" : "Share Receipt"}</span>
    </Button>
  );
}
