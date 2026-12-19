"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";

type OrientationCtor = typeof DeviceOrientationEvent & { requestPermission?: () => Promise<"granted" | "denied"> };

const MAX = 16; // degrees of lean at the extremes
const GRANTED_KEY = "gh:tilt-granted";

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * The club crest as a 3D badge: it leans as the phone tilts, and follows a finger when dragged.
 * iPhone Safari only shares motion after a tap, so the first tap on the crest asks for it, and once
 * granted, any later tap on the page quietly turns it back on. Reduced-motion users get a still crest.
 */
export function TiltCrest({ size = 132 }: { size?: number }) {
  const badge = useRef<HTMLDivElement>(null);
  const shine = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = badge.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const target = { x: 0, y: 0 }; // rotateX, rotateY in degrees
    const cur = { x: 0, y: 0 };
    let base: { beta: number; gamma: number } | null = null;
    let dragging = false;
    let listening = false;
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

    const onOrient = (e: DeviceOrientationEvent) => {
      if (dragging || e.beta == null || e.gamma == null) return;
      // Neutral is however the phone is being held; it drifts slowly so a new grip settles back to flat.
      if (!base) base = { beta: e.beta, gamma: e.gamma };
      base.beta += (e.beta - base.beta) * 0.01;
      base.gamma += (e.gamma - base.gamma) * 0.01;
      target.x = clamp(-(e.beta - base.beta) * 0.8, -MAX, MAX);
      target.y = clamp((e.gamma - base.gamma) * 0.8, -MAX, MAX);
    };
    const listen = () => {
      if (listening) return;
      listening = true;
      window.addEventListener("deviceorientation", onOrient);
    };

    const Ctor = (window as { DeviceOrientationEvent?: OrientationCtor }).DeviceOrientationEvent;
    const needsPermission = typeof Ctor?.requestPermission === "function";
    const ask = () => {
      Ctor!.requestPermission!()
        .then((r) => {
          if (r !== "granted") return;
          localStorage.setItem(GRANTED_KEY, "1");
          listen();
        })
        .catch(() => {});
    };

    let onAnyTap: (() => void) | null = null;
    if (Ctor && !needsPermission) listen();
    else if (needsPermission && localStorage.getItem(GRANTED_KEY)) {
      // Already allowed before: the next tap anywhere re-enables it without a prompt.
      onAnyTap = () => {
        ask();
        if (onAnyTap) document.removeEventListener("click", onAnyTap);
      };
      document.addEventListener("click", onAnyTap);
    }

    // Drag fallback (and a fun fidget everywhere): lean toward the finger, spring back on release.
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
    const onClick = () => {
      if (needsPermission && !listening) ask();
    };
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerup", onUp);
    el.addEventListener("pointercancel", onUp);
    el.addEventListener("click", onClick);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("deviceorientation", onOrient);
      if (onAnyTap) document.removeEventListener("click", onAnyTap);
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerup", onUp);
      el.removeEventListener("pointercancel", onUp);
      el.removeEventListener("click", onClick);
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
