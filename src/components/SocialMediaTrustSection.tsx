"use client";

import React, { useEffect, useState } from "react";
import { ArrowUpRight, Sparkles, Play } from "lucide-react";

function InstagramIcon({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  );
}

function YoutubeIcon({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2.5 17a24.12 24.12 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.56 49.56 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24.12 24.12 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.55 49.55 0 0 1-16.2 0A2 2 0 0 1 2.5 17" />
      <path d="m10 15 5-3-5-3v6Z" />
    </svg>
  );
}

interface InstagramPost {
  url: string;
  thumbnail: string;
  caption?: string;
}

interface YoutubeVideo {
  url: string;
  thumbnail: string;
  title: string;
}

interface SocialSettings {
  instagram_url?: string;
  instagram_handle?: string;
  instagram_followers?: string;
  instagram_posts?: string;
  youtube_url?: string;
  youtube_handle?: string;
  youtube_subscribers?: string;
  youtube_videos?: string;
}

function parseJsonArray<T>(raw?: string): T[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function SocialMediaTrustSection() {
  const [settings, setSettings] = useState<SocialSettings>({});

  useEffect(() => {
    let active = true;
    fetch("/api/settings")
      .then((r) => r.json())
      .then((data) => {
        if (!active || !data?.settings) return;
        setSettings(data.settings);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const igUrl = settings.instagram_url?.trim() || "https://www.instagram.com/";
  const ytUrl = settings.youtube_url?.trim() || "https://www.youtube.com/";
  const igPosts = parseJsonArray<InstagramPost>(settings.instagram_posts).filter(
    (p) => p.url && p.thumbnail
  );
  const ytVideos = parseJsonArray<YoutubeVideo>(settings.youtube_videos).filter(
    (v) => v.url && v.thumbnail
  );

  return (
    <section className="py-16 md:py-24 bg-[#F8F3E9] border-t border-[#E8E0D0]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center mb-12">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0B3527]/10 px-3.5 py-1 text-xs font-semibold tracking-wide text-[#0B3527] uppercase mb-3">
            <Sparkles size={13} className="text-[#C6923B]" />
            Community & Heritage
          </span>
          <h2 className="font-serif text-3xl md:text-4xl font-bold text-[#0B3527] tracking-tight">
            Discover Kayal Samayal Beyond Your Kitchen
          </h2>
          <p className="mt-3 text-sm md:text-base text-[#29251F]/80">
            Follow our journey, explore traditional recipes and see how our customers enjoy Kayal Samayal.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8">
          {/* Instagram Card */}
          <div className="flex flex-col justify-between rounded-2xl border border-[#E2D9C8] bg-white p-6 md:p-8 shadow-xs transition-all duration-300 hover:-translate-y-1 hover:shadow-md">
            <div>
              <div className="flex items-start justify-between gap-4 mb-6">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#0B3527] text-[#F8F3E9]">
                    <InstagramIcon size={24} />
                  </div>
                  <div>
                    <h3 className="font-serif text-xl font-bold text-[#0B3527]">Instagram</h3>
                    <p className="text-xs text-[#29251F]/70">
                      {settings.instagram_handle?.trim() || "@kayalsamayal"}
                    </p>
                  </div>
                </div>
                {settings.instagram_followers?.trim() && (
                  <span className="rounded-full bg-[#F8F3E9] border border-[#E2D9C8] px-3 py-1 text-xs font-semibold text-[#0B3527]">
                    {settings.instagram_followers.trim()} Followers
                  </span>
                )}
              </div>

              {igPosts.length > 0 ? (
                <div className="grid grid-cols-3 gap-2.5 mb-6">
                  {igPosts.slice(0, 3).map((post, idx) => (
                    <a
                      key={post.url + idx}
                      href={post.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group/item relative aspect-square overflow-hidden rounded-xl bg-[#F8F3E9] border border-[#E8E0D0]"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={post.thumbnail}
                        alt={post.caption || "Kayal Samayal Instagram post"}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover/item:scale-105"
                      />
                      <span className="absolute top-2 right-2 flex h-6 w-6 items-center justify-center rounded-full bg-[#0B3527]/85 text-white">
                        <InstagramIcon size={12} />
                      </span>
                    </a>
                  ))}
                </div>
              ) : (
                <div className="mb-6 rounded-xl border border-dashed border-[#E2D9C8] bg-[#F8F3E9]/60 p-6 text-center">
                  <p className="text-xs text-[#29251F]/70">
                    Visit our official Instagram profile for traditional recipes and kitchen stories.
                  </p>
                </div>
              )}

              <p className="text-sm text-[#29251F]/80 mb-5">
                Daily kitchen stories, authentic South Indian spice blends, and home-cooked family recipes.
              </p>
            </div>

            <a
              href={igUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0B3527] px-5 py-3 text-sm font-semibold text-[#F8F3E9] transition-colors hover:bg-[#103F2E]"
            >
              <InstagramIcon size={16} />
              Follow Us on Instagram
              <ArrowUpRight size={16} />
            </a>
          </div>

          {/* YouTube Card */}
          <div className="flex flex-col justify-between rounded-2xl border border-[#E2D9C8] bg-white p-6 md:p-8 shadow-xs transition-all duration-300 hover:-translate-y-1 hover:shadow-md">
            <div>
              <div className="flex items-start justify-between gap-4 mb-6">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#0B3527] text-[#C6923B]">
                    <YoutubeIcon size={24} />
                  </div>
                  <div>
                    <h3 className="font-serif text-xl font-bold text-[#0B3527]">YouTube</h3>
                    <p className="text-xs text-[#29251F]/70">
                      {settings.youtube_handle?.trim() || "Kayal Samayal"}
                    </p>
                  </div>
                </div>
                {settings.youtube_subscribers?.trim() && (
                  <span className="rounded-full bg-[#F8F3E9] border border-[#E2D9C8] px-3 py-1 text-xs font-semibold text-[#0B3527]">
                    {settings.youtube_subscribers.trim()} Subscribers
                  </span>
                )}
              </div>

              {ytVideos.length > 0 ? (
                <div className="grid grid-cols-2 gap-3 mb-6">
                  {ytVideos.slice(0, 2).map((video, idx) => (
                    <a
                      key={video.url + idx}
                      href={video.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group/item overflow-hidden rounded-xl border border-[#E8E0D0] bg-[#F8F3E9]"
                    >
                      <div className="relative aspect-video overflow-hidden">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={video.thumbnail}
                          alt={video.title}
                          className="h-full w-full object-cover transition-transform duration-500 group-hover/item:scale-105"
                        />
                        <div className="absolute inset-0 bg-[#0B3527]/25 flex items-center justify-center">
                          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/95 text-[#0B3527] shadow-sm">
                            <Play size={15} className="ml-0.5 fill-current" />
                          </span>
                        </div>
                      </div>
                      <p className="p-2.5 text-xs font-medium text-[#29251F] line-clamp-1">
                        {video.title}
                      </p>
                    </a>
                  ))}
                </div>
              ) : (
                <div className="mb-6 rounded-xl border border-dashed border-[#E2D9C8] bg-[#F8F3E9]/60 p-6 text-center">
                  <p className="text-xs text-[#29251F]/70">
                    Visit our official YouTube channel for step-by-step traditional cooking videos.
                  </p>
                </div>
              )}

              <p className="text-sm text-[#29251F]/80 mb-5">
                Step-by-step traditional South Indian cooking videos and behind-the-scenes spice preparation.
              </p>
            </div>

            <a
              href={ytUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#0B3527] bg-[#F8F3E9] px-5 py-3 text-sm font-semibold text-[#0B3527] transition-colors hover:bg-[#0B3527] hover:text-[#F8F3E9]"
            >
              <YoutubeIcon size={16} />
              Subscribe on YouTube
              <ArrowUpRight size={16} />
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
