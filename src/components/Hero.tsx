"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight } from "lucide-react";
import { API_URL } from "@/lib/api";

interface HeroProduct {
  id: string;
  name: string;
  price: number;
  image: string;
}

const INITIAL_HERO_PRODUCTS: HeroProduct[] = [
  {
    id: "kayal-curry-masala",
    name: "Kayal Curry Masala",
    price: 100,
    image: "/assets/kayal-curry-masala-pack.webp",
  },
  {
    id: "kayal-kalari-masala-regular",
    name: "Kayal Kalari Masala",
    price: 110,
    image: "/assets/kayal-kalari-masala-pack.webp",
  },
  {
    id: "fish-curry-masala-regular",
    name: "Fish Curry Masala",
    price: 90,
    image: "/assets/fish-curry-masala-pack.webp",
  },
  {
    id: "kayal-rasam-podi",
    name: "Kayal Rasam Podi",
    price: 50,
    image: "/assets/kayal-rasam-podi-pack.webp",
  },
];

export default function Hero() {
  const [heroProducts, setHeroProducts] = useState<HeroProduct[]>(INITIAL_HERO_PRODUCTS);

  useEffect(() => {
    if (!API_URL) return;
    let active = true;
    fetch(`${API_URL}?action=products`, { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        if (!active || !data?.success || !Array.isArray(data.data)) return;
        const byId = new Map<string, Record<string, unknown>>();
        for (const row of data.data as Record<string, unknown>[]) {
          const id = String(row["Product ID"] ?? row["id"] ?? "").trim();
          if (id) byId.set(id, row);
        }
        setHeroProducts((prev) =>
          prev.map((item) => {
            const sheetRow = byId.get(item.id);
            if (!sheetRow) return item;
            const sheetName = String(sheetRow["Product Name"] ?? item.name).trim();
            const sheetPrice = Number(sheetRow["Price"] ?? item.price);
            return {
              ...item,
              name: sheetName || item.name,
              price: Number.isFinite(sheetPrice) && sheetPrice > 0 ? sheetPrice : item.price,
            };
          })
        );
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  return (
    <section className="bg-[#F8F3E9] border-b border-[#E5DDD0]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 md:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left: Editorial Copy */}
          <div className="lg:col-span-6 space-y-6">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#C6923B]">
              Kayal Samayal · Tirupattur, Tamil Nadu
            </p>

            <h1 className="font-serif text-4xl sm:text-5xl lg:text-[3.25rem] font-bold leading-[1.12] text-[#0B3527] tracking-tight">
              Bringing Traditional South Indian Taste to Your Home
            </h1>

            <p className="max-w-xl text-base sm:text-lg leading-relaxed text-[#29251F]/80">
              Discover authentic masalas, podis and traditional food varieties,
              thoughtfully prepared for everyday cooking.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link
                href="/products"
                className="inline-flex items-center gap-2 rounded-xl bg-[#0B3527] px-6 py-3.5 text-sm font-semibold text-[#F8F3E9] transition-colors hover:bg-[#103F2E]"
              >
                Explore Our Products
                <ArrowRight size={16} />
              </Link>

              <Link
                href="/about"
                className="inline-flex items-center gap-2 rounded-xl border border-[#0B3527]/30 bg-white px-6 py-3.5 text-sm font-semibold text-[#0B3527] transition-colors hover:border-[#0B3527] hover:bg-[#F3ECE0]"
              >
                Discover Our Story
              </Link>
            </div>

            <div className="pt-4 border-t border-[#E5DDD0] flex flex-wrap gap-x-6 gap-y-2 text-xs text-[#29251F]/70">
              <span>Traditional Recipes</span>
              <span>·</span>
              <span>Carefully Selected Ingredients</span>
              <span>·</span>
              <span>Free Delivery Above ₹500</span>
            </div>
          </div>

          {/* Right: Clean Grid of Actual Product Photographs */}
          <div className="lg:col-span-6">
            <div className="grid grid-cols-2 gap-3.5 sm:gap-5">
              {heroProducts.map((product) => (
                <Link
                  key={product.id}
                  href={`/products/${product.id}`}
                  className="group rounded-2xl border border-[#E5DDD0] bg-white p-3 sm:p-4 transition-all duration-300 hover:border-[#C6923B]/60 hover:shadow-md"
                >
                  <div className="relative aspect-square w-full overflow-hidden rounded-xl bg-[#F8F3E9]">
                    <Image
                      src={product.image}
                      alt={product.name}
                      fill
                      sizes="(max-width: 640px) 44vw, (max-width: 1024px) 40vw, 260px"
                      className="object-contain p-1.5 transition-transform duration-500 group-hover:scale-105"
                      priority
                    />
                  </div>
                  <div className="mt-3 flex items-baseline justify-between gap-2">
                    <h2 className="font-serif text-sm sm:text-base font-semibold text-[#0B3527] line-clamp-1">
                      {product.name}
                    </h2>
                    <span className="shrink-0 text-sm font-bold text-[#29251F]">
                      ₹{product.price}
                    </span>
                  </div>
                  <span className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-[#C6923B] opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                    View Product
                    <ArrowRight size={11} />
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
