"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";

const MAX = 16; // degrees of lean at the extremes

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * The club crest as a 3D badge: it leans toward a finger dragging on it and springs back on release.
 * Reduced-motion users get a still crest.
 */
export function TiltCrest({ size = 132 }: { size?: number }) {
  const badge = useRef<HTMLDivElement>(null);
  const shine = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = badge.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const target = { x: 0, y: 0 }; // rotateX, rotateY in degrees
    const cur = { x: 0, y: 0 };
    let dragging = false;
    let frame = 0;

    const tick = () => {
      cur.x += (target.x - cur.x) * 0.12;
      cur.y += (target.y - cur.y) * 0.12;
      el.style.transform = `perspective(600px) rotateX(${cur.x.toFixed(2)}deg) rotateY(${cur.y.toFixed(2)}deg)`;
      if (shine.current) {
        shine.current.style.backgroundPosition = `${50 - cur.y * 2.5}% ${50 + cur.x * 2.5}%`;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);

    // Lean toward the finger, spring back on release.
    const onDown = (e: PointerEvent) => {
      dragging = true;
      el.setPointerCapture(e.pointerId);
      onMove(e);
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      const r = el.getBoundingClientRect();
      const dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
      const dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
      target.x = clamp(-dy * MAX, -MAX, MAX);
      target.y = clamp(dx * MAX, -MAX, MAX);
    };
    const onUp = () => {
      dragging = false;
      target.x = 0;
      target.y = 0;
    };
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerup", onUp);
    el.addEventListener("pointercancel", onUp);

    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerup", onUp);
      el.removeEventListener("pointercancel", onUp);
    };
  }, []);

  return (
    <div
      ref={badge}
      className="relative touch-none drop-shadow-lg select-none will-change-transform"
      style={{ width: size, height: size }}
    >
      <Image src="/brand/crest.png" alt="Gentlemen Hackers Golf Club crest" width={size} height={size} priority draggable={false} />
      {/* A soft glare that slides across the badge as it leans. */}
      <div
        ref={shine}
        aria-hidden
        className="pointer-events-none absolute inset-[1.5%] rounded-full mix-blend-soft-light"
        style={{
          backgroundImage: "radial-gradient(circle at center, rgba(255,255,255,0.55), rgba(255,255,255,0) 45%)",
          backgroundSize: "200% 200%",
          backgroundPosition: "50% 50%",
        }}
      />
    </div>
  );
}
