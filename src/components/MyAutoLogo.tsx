"use client";

import React, { useId } from "react";
import { cn } from "@/lib/utils";

interface MyAutoLogoProps {
  collapsed?: boolean;
  tone?: "dark" | "light" | "auto";
  className?: string;
}

export function MyAutoMark({ className }: { className?: string }) {
  const gradId = useId();

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={cn(
        "h-10 w-10 shrink-0 rounded-2xl shadow-lg shadow-blue-600/25",
        className
      )}
    >
      <defs>
        <linearGradient
          id={gradId}
          x1="6"
          y1="4"
          x2="58"
          y2="60"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="45%" stopColor="#2563EB" />
          <stop offset="100%" stopColor="#1D4ED8" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill={`url(#${gradId})`} />
      {/* Top steering-wheel crest arc */}
      <path
        d="M22.2 21.2C24.8 18.7 28.2 17.3 32 17.3C35.8 17.3 39.2 18.7 41.8 21.2C40.1 22.3 38.4 23 36.7 23.4C35.3 22.4 33.7 21.8 32 21.8C30.3 21.8 28.7 22.4 27.3 23.4C25.6 23 23.9 22.3 22.2 21.2Z"
        fill="white"
      />
      {/* Sculpted winged automotive M emblem */}
      <path
        d="M15.6 15.8C19.6 21.9 25.1 25.3 32 25.3C38.9 25.3 44.4 21.9 48.4 15.8C53.2 21.1 55.6 27.9 54.6 35.6C53.7 42.1 50.1 47.7 44.6 51.3C44.5 47.4 45.7 44.3 47.6 40.9C49.7 37.1 50.2 31.8 48.2 26.8C41.8 28.1 37.4 32.9 34.4 41.3C33.6 43.4 32.9 44.8 32 44.8C31.1 44.8 30.4 43.4 29.6 41.3C26.6 32.9 22.2 28.1 15.8 26.8C13.8 31.8 14.3 37.1 16.4 40.9C18.3 44.3 19.5 47.4 19.4 51.3C13.9 47.7 10.3 42.1 9.4 35.6C8.4 27.9 10.8 21.1 15.6 15.8Z"
        fill="white"
      />
      {/* Inner headlight / spoke accents */}
      <path
        d="M20.2 31.4C23.8 33.4 26.2 37.6 26.7 43.8C22.4 41.9 19.8 37.6 20.2 31.4Z"
        fill="white"
        fillOpacity="0.92"
      />
      <path
        d="M43.8 31.4C44.2 37.6 41.6 41.9 37.3 43.8C37.8 37.6 40.2 33.4 43.8 31.4Z"
        fill="white"
        fillOpacity="0.92"
      />
    </svg>
  );
}

export function MyAutoWordmark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 162 34"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="MyAuto"
      className={cn("h-6 w-auto", className)}
    >
      {/* Futuristic wide lowercase geometric lettering inspired by Miracle */}
      <g
        stroke="currentColor"
        strokeWidth="3.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {/* Slanted fluid geometric m */}
        <path d="M2.5 25L8.8 12.6C9.9 10.5 11.7 9.6 13.8 9.6C16 9.6 17.6 11.2 17.6 13.6L14.8 25" />
        <path d="M16.8 13.5C18.4 10.7 20.7 9.6 23.3 9.6C25.8 9.6 27.8 11.4 27.8 14V25" />
        {/* y */}
        <path d="M35.5 10.2L41.8 22.4M48.2 10.2L39 28.4C38.2 29.8 36.9 30.6 35 30.6" />
        {/* a */}
        <rect x="54.8" y="10.2" width="14.5" height="14.8" rx="7.2" />
        <path d="M69.3 17.6V25" />
        {/* u */}
        <path d="M77.8 10.2V18.2C77.8 22.1 80.8 25 84.8 25C88.8 25 91.8 22.1 91.8 18.2V10.2V25" />
        {/* t */}
        <path d="M103.2 5.6V21.5C103.2 23.7 104.8 25 107.2 25H109.6" />
        <path d="M98.8 11.6H108.6" />
        {/* o */}
        <rect x="115.6" y="10.2" width="16" height="14.8" rx="7.4" />
      </g>
      {/* 4-point startup sparkle accent */}
      <path
        d="M144 3L146.1 8.5L151.6 10.6L146.1 12.7L144 18.2L141.9 12.7L136.4 10.6L141.9 8.5L144 3Z"
        fill="#38BDF8"
      />
      <path
        d="M155 0.5L155.9 2.9L158.3 3.8L155.9 4.7L155 7.1L154.1 4.7L151.7 3.8L154.1 2.9L155 0.5Z"
        fill="#60A5FA"
      />
    </svg>
  );
}

export function MyAutoLogo({
  collapsed = false,
  tone = "dark",
  className,
}: MyAutoLogoProps) {
  const wordmarkColor =
    tone === "dark"
      ? "text-white"
      : tone === "light"
        ? "text-slate-950"
        : "text-slate-950 dark:text-white";

  return (
    <div className={cn("flex items-center gap-3 select-none", className)}>
      <MyAutoMark />
      {!collapsed && <MyAutoWordmark className={wordmarkColor} />}
    </div>
  );
}
