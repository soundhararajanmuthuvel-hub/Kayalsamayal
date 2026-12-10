"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import { Play, ExternalLink } from "lucide-react";

function InstagramIcon({ size = 12 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  );
}

function YoutubeIcon({ size = 12 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2.5 17a24.12 24.12 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.56 49.56 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24.12 24.12 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.55 49.55 0 0 1-16.2 0A2 2 0 0 1 2.5 17" />
      <path d="m10 15 5-3-5-3v6Z" />
    </svg>
  );
}

export interface VideoCardItem {
  id: string;
  title: string;
  platform: "instagram" | "youtube";
  url: string;
  thumbnail: string;
}

const DEFAULT_VIDEOS: VideoCardItem[] = [
  {
    id: "vid-1",
    title: "Kayal Curry Masala — Traditional Home Preparation",
    platform: "youtube",
    url: "https://www.youtube.com/",
    thumbnail: "/assets/kayal-curry-masala-pack.webp",
  },
  {
    id: "vid-2",
    title: "Authentic Kayal Kalari Masala Aroma & Blend",
    platform: "instagram",
    url: "https://www.instagram.com/",
    thumbnail: "/assets/kayal-kalari-masala-pack.webp",
  },
  {
    id: "vid-3",
    title: "Coastal Fish Curry with Kayal Fish Curry Masala",
    platform: "youtube",
    url: "https://www.youtube.com/",
    thumbnail: "/assets/fish-curry-masala-pack.webp",
  },
  {
    id: "vid-4",
    title: "Freshly Ground Keerai Podi for Everyday Meals",
    platform: "instagram",
    url: "https://www.instagram.com/",
    thumbnail: "/assets/kayal-keerai-podi-pack.webp",
  },
];

export default function VideoGallerySection() {
  const [videos, setVideos] = useState<VideoCardItem[]>(DEFAULT_VIDEOS);

  useEffect(() => {
    let active = true;
    fetch("/api/settings")
      .then((r) => r.json())
      .then((data) => {
        if (!active || !data?.settings?.social_videos) return;
        try {
          const parsed = JSON.parse(data.settings.social_videos);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setVideos(parsed);
          }
        } catch {
          // keep default gallery if JSON is invalid
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  return (
    <section className="py-16 md:py-24 bg-white border-t border-[#E8E0D0]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center mb-12">
          <h2 className="font-serif text-3xl md:text-4xl font-bold text-[#0B3527] tracking-tight">
            From Our Kitchen to Your Feed
          </h2>
          <p className="mt-3 text-sm md:text-base text-[#29251F]/75">
            Watch traditional South Indian recipes, spice roasting, and everyday cooking moments.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {videos.map((video) => {
            const isIg = video.platform === "instagram";
            return (
              <a
                key={video.id}
                href={video.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex flex-col overflow-hidden rounded-2xl border border-[#E8E0D0] bg-[#F8F3E9] transition-all duration-300 hover:-translate-y-1 hover:shadow-md"
              >
                <div className="relative aspect-[4/3] overflow-hidden bg-[#0B3527]/5">
                  <Image
                    src={video.thumbnail || "/assets/kayal-curry-masala-pack.webp"}
                    alt={video.title}
                    fill
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                    className="object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-[#0B3527]/25 transition-opacity group-hover:bg-[#0B3527]/35 flex items-center justify-center">
                    <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white/95 text-[#0B3527] shadow-md transition-transform duration-300 group-hover:scale-110">
                      <Play size={20} className="ml-0.5 fill-current" />
                    </span>
                  </div>
                  <span className="absolute top-3 left-3 inline-flex items-center gap-1 rounded-full bg-[#0B3527]/90 px-2.5 py-1 text-[11px] font-semibold text-[#F8F3E9]">
                    {isIg ? <InstagramIcon size={12} /> : <YoutubeIcon size={12} />}
                    {isIg ? "Instagram Reel" : "YouTube"}
                  </span>
                </div>

                <div className="flex flex-1 flex-col justify-between p-4">
                  <h3 className="font-serif text-base font-bold text-[#0B3527] line-clamp-2">
                    {video.title}
                  </h3>
                  <span className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[#C6923B] group-hover:text-[#0B3527] transition-colors">
                    {isIg ? "Watch on Instagram" : "Watch on YouTube"}
                    <ExternalLink size={12} />
                  </span>
                </div>
              </a>
            );
          })}
        </div>
      </div>
    </section>
  );
}
