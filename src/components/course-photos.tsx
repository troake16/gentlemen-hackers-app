"use client";

import { useRef, useState } from "react";
import type { CoursePhoto } from "@/lib/db";
import { coursePhotoUrl } from "@/lib/storage";

/**
 * Swipeable course photos (scroll-snap, one per screen) with the day and course name
 * laid over the bottom. With no photos it draws a simple fairway scene instead, so a
 * course card never looks broken before the admin adds pictures.
 */
export function CoursePhotos({
  name,
  photos,
  kicker,
  className = "",
}: {
  name: string;
  photos: CoursePhoto[];
  /** Small line above the course name, e.g. "Friday · April 9". */
  kicker?: string;
  className?: string;
}) {
  const [index, setIndex] = useState(0);
  const strip = useRef<HTMLDivElement>(null);
  const credit = photos[index]?.credit;

  return (
    <div className={`relative aspect-video w-full overflow-hidden bg-navy ${className}`}>
      {photos.length ? (
        <div
          ref={strip}
          className="flex h-full snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          onScroll={(e) => {
            const el = e.currentTarget;
            const i = Math.round(el.scrollLeft / el.clientWidth);
            if (i !== index) setIndex(i);
          }}
        >
          {photos.map((p, i) => (
            // eslint-disable-next-line @next/next/no-img-element -- site and storage photos, sized by CSS
            <img
              key={p.path}
              src={coursePhotoUrl(p.path)}
              alt={i === 0 ? name : `${name}, photo ${i + 1}`}
              loading={i === 0 ? "eager" : "lazy"}
              className="h-full w-full shrink-0 snap-center object-cover"
            />
          ))}
        </div>
      ) : (
        <FairwayArt />
      )}

      <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-navy-deep/90 via-navy-deep/45 to-transparent px-4 pt-14 pb-3">
        {kicker && <p className="text-sm font-semibold tracking-wider text-gold uppercase drop-shadow">{kicker}</p>}
        <p className="font-display text-3xl leading-none text-cream drop-shadow">{name}</p>
      </div>

      {photos.length > 1 && (
        <div className="absolute top-3 left-3 flex gap-1.5 rounded-full bg-navy-deep/50 px-2 py-1.5">
          {photos.map((p, i) => (
            <button
              key={p.path}
              type="button"
              aria-label={`Photo ${i + 1}`}
              className={`size-2 rounded-full ${i === index ? "bg-cream" : "bg-cream/40"}`}
              onClick={() => strip.current?.scrollTo({ left: i * strip.current.clientWidth, behavior: "smooth" })}
            />
          ))}
        </div>
      )}
      {credit && (
        <p className="pointer-events-none absolute top-2 right-2 max-w-[60%] truncate rounded bg-navy-deep/50 px-1.5 py-0.5 text-[10px] text-cream/85">
          Photo: {credit}
        </p>
      )}
    </div>
  );
}

/** Sky, dunes, a fairway and a flag: the stand-in until a course has photos. */
function FairwayArt() {
  return (
    <svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" className="h-full w-full" aria-hidden>
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6ec1ea" />
          <stop offset="1" stopColor="#d9eef7" />
        </linearGradient>
      </defs>
      <rect width="320" height="200" fill="url(#sky)" />
      <circle cx="262" cy="46" r="18" fill="#faf7f0" opacity="0.85" />
      <path d="M0 112 Q60 92 120 106 T240 100 T320 104 V200 H0Z" fill="#3f7a4a" />
      <path d="M0 130 Q80 112 170 126 T320 120 V200 H0Z" fill="#4f9158" />
      <path d="M0 158 Q90 138 190 150 T320 146 V200 H0Z" fill="#62a866" />
      <ellipse cx="214" cy="138" rx="34" ry="7" fill="#7cc27b" />
      <ellipse cx="96" cy="150" rx="22" ry="5" fill="#efe8d8" />
      <line x1="220" y1="137" x2="220" y2="96" stroke="#faf7f0" strokeWidth="2" />
      <path d="M220 96 L242 102 L220 108Z" fill="#b3202a" />
    </svg>
  );
}
