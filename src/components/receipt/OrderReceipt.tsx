"use client";

import React, { useState } from "react";
import { Share2, Download, Check, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { generateReceiptPng, ReceiptData } from "@/lib/receipt-generator";

export function OrderReceipt(props: ReceiptData) {
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const isCod = /cod|cash/i.test(props.paymentMethod || "");

  const downloadBlob = (blob: Blob) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `KayalSamayal-Receipt-${props.orderId}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleSharePng = async () => {
    setBusy(true);
    setStatusMsg(null);
    try {
      const blob = await generateReceiptPng(props);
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
          setStatusMsg("Receipt shared!");
          return;
        } catch (err) {
          if (err instanceof Error && err.name === "AbortError") {
            return;
          }
        }
      }

      downloadBlob(blob);
      setStatusMsg("Receipt PNG downloaded!");
    } catch {
      setStatusMsg("Could not generate receipt PNG.");
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadOnly = async () => {
    setBusy(true);
    setStatusMsg(null);
    try {
      const blob = await generateReceiptPng(props);
      downloadBlob(blob);
      setStatusMsg("Receipt PNG downloaded!");
    } catch {
      setStatusMsg("Could not download receipt PNG.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-2xl border border-[#E5DDD0] bg-[#F8F3E9] p-4 sm:p-6">
      <div className="rounded-2xl border border-[#E5DDD0] bg-white p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5DDD0] pb-3">
          <div>
            <p className="font-serif text-lg font-bold text-[#0B3527]">KAYAL SAMAYAL</p>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#C6923B]">
              Payment Receipt
            </p>
          </div>
          <span
            className={`rounded-full px-3 py-1 text-xs font-bold ${
              isCod ? "bg-amber-100 text-amber-900" : "bg-emerald-50 text-emerald-800"
            }`}
          >
            {isCod ? "CASH ON DELIVERY" : "✓ PAYMENT SUCCESSFUL"}
          </span>
        </div>

        <div className="flex items-baseline justify-between">
          <span className="text-xs text-[#29251F]/70">
            {isCod ? "Payable on Delivery" : "Amount Paid"}
          </span>
          <span className="font-serif text-2xl font-bold text-[#0B3527]">
            ₹{props.grandTotal}
          </span>
        </div>

        <div className="flex flex-wrap gap-2 pt-2">
          <Button
            type="button"
            variant="outline"
            size="touch"
            disabled={busy}
            onClick={handleSharePng}
            className="flex-1 font-bold gap-1.5"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Share2 className="h-4 w-4" />}
            <span>Share Receipt</span>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="touch"
            disabled={busy}
            onClick={handleDownloadOnly}
            className="font-semibold gap-1.5 text-xs"
          >
            <Download className="h-4 w-4" />
            <span>Download PNG</span>
          </Button>
        </div>

        {statusMsg && (
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
            <Check className="h-3.5 w-3.5" />
            {statusMsg}
          </p>
        )}
      </div>
    </div>
  );
}
