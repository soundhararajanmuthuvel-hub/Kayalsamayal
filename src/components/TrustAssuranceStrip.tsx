"use client";

import React from "react";
import { ShieldCheck, Truck, BellRing, Headphones } from "lucide-react";

export default function TrustAssuranceStrip() {
  const items = [
    {
      icon: ShieldCheck,
      title: "Secure Online Payments",
      desc: "UPI, Cards & NetBanking via Razorpay",
    },
    {
      icon: BellRing,
      title: "Reliable Order Updates",
      desc: "Instant confirmation & tracking",
    },
    {
      icon: Truck,
      title: "Free Shipping Above ₹500",
      desc: "Fast dispatch across India",
    },
    {
      icon: Headphones,
      title: "Customer Support",
      desc: "Direct WhatsApp & phone assistance",
    },
  ];

  return (
    <section className="bg-[#0B3527] py-10 border-y border-[#103F2E]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="flex items-start gap-3 text-[#F8F3E9]">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#103F2E] text-[#C6923B]">
                  <Icon size={20} />
                </div>
                <div>
                  <p className="text-xs sm:text-sm font-bold text-[#F8F3E9]">{item.title}</p>
                  <p className="mt-0.5 text-[11px] text-[#F8F3E9]/75">{item.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
