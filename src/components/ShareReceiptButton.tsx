"use client";

import React, { useState } from "react";
import { Share2, Check, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { generateReceiptPng, ReceiptLineItem } from "@/lib/receipt-generator";

interface ShareReceiptButtonProps {
  orderId: string;
  paymentId?: string;
  customerName?: string;
  orderDate?: string;
  paymentMethod?: string;
  paymentStatus?: string;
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

export function ShareReceiptButton(props: ShareReceiptButtonProps) {
  const [busy, setBusy] = useState(false);
  const [doneText, setDoneText] = useState<string | null>(null);

  const handleShare = async () => {
    if (busy) return;
    setBusy(true);
    setDoneText(null);

    try {
      const blob = await generateReceiptPng({
        orderId: props.orderId,
        paymentId: props.paymentId,
        customerName: props.customerName || "Valued Customer",
        orderDate: props.orderDate || new Date().toLocaleString("en-IN"),
        paymentMethod: props.paymentMethod || "Online",
        paymentStatus: props.paymentStatus || "Confirmed",
        subtotal: props.subtotal,
        gst: props.gst,
        shipping: props.shipping,
        couponCode: props.couponCode,
        discount: props.discount,
        grandTotal: props.grandTotal,
        items: props.items,
        address: props.address,
        city: props.city,
        state: props.state,
        pincode: props.pincode,
        mobile: props.mobile,
      });

      const file = new File([blob], `KayalSamayal-Receipt-${props.orderId}.png`, {
        type: "image/png",
      });

      if (
        typeof navigator !== "undefined" &&
        typeof navigator.share === "function" &&
        typeof navigator.canShare === "function" &&
        navigator.canShare({ files: [file] })
      ) {
        try {
          await navigator.share({
            title: `Kayal Samayal Receipt - ${props.orderId}`,
            text: `Kayal Samayal Order Receipt (${props.orderId}) — ₹${props.grandTotal}`,
            files: [file],
          });
          setDoneText("Receipt Shared!");
          setTimeout(() => setDoneText(null), 2500);
          return;
        } catch (err) {
          if (err instanceof Error && err.name === "AbortError") {
            return;
          }
        }
      }

      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `KayalSamayal-Receipt-${props.orderId}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);

      setDoneText("Receipt Downloaded!");
      setTimeout(() => setDoneText(null), 2500);
    } catch {
      setDoneText(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button
      type="button"
      variant="outline"
      size="touch"
      disabled={busy}
      onClick={handleShare}
      className="font-bold gap-1.5"
    >
      {busy ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : doneText ? (
        <Check className="h-4 w-4 text-emerald-700" />
      ) : (
        <Share2 className="h-4 w-4" />
      )}
      <span>{busy ? "Preparing..." : doneText || "Share Receipt"}</span>
    </Button>
  );
}
