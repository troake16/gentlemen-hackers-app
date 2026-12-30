"use client";

import Link from "next/link";
import { ChevronLeft, Loader2 } from "lucide-react";
import { PRACTICE_BLOCKED, usePracticing } from "@/lib/practice";
import { useMe } from "@/lib/use-me";

export const inputCls =
  "w-full rounded-lg border border-navy/20 bg-white px-3 py-2 text-base text-ink focus:border-navy focus:outline-none";

export function Field({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold tracking-wider text-navy/70 uppercase">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-ink/50">{hint}</span>}
    </label>
  );
}

export function Button({
  children,
  variant = "primary",
  busy,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost" | "danger"; busy?: boolean }) {
  const styles = {
    primary: "bg-navy text-cream",
    ghost: "border border-navy/30 text-navy",
    danger: "border border-crimson/40 text-crimson",
  }[variant];
  return (
    <button
      {...props}
      disabled={busy || props.disabled}
      className={`flex items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-50 ${styles} ${props.className ?? ""}`}
    >
      {busy && <Loader2 className="size-4 animate-spin" />}
      {children}
    </button>
  );
}

/** Header + admin-only guard for every admin page. `realOnly` pages edit club-wide data and are off in practice mode. */
export function AdminPage({ title, back, realOnly, children }: { title: string; back?: string; realOnly?: boolean; children: React.ReactNode }) {
  const me = useMe();
  const practicing = usePracticing();
  return (
    <div>
      <header className="pt-safe bg-navy text-cream">
        <div className="flex items-center gap-2 px-4 pt-5 pb-4">
          <Link href={back ?? (title === "Admin" ? "/club/account" : "/admin")} aria-label="Back" className="-ml-1 p-1">
            <ChevronLeft className="size-6" />
          </Link>
          <h1 className="font-display text-3xl leading-none tracking-wide">{title}</h1>
        </div>
        <div className="h-1 bg-crimson" />
      </header>
      {me === undefined ? (
        <p className="flex justify-center py-10 text-ink/50">
          <Loader2 className="size-6 animate-spin" />
        </p>
      ) : me?.golfer?.role !== "admin" ? (
        <p className="px-5 py-10 text-center text-ink/60">Admins only.</p>
      ) : realOnly && practicing ? (
        <p className="px-5 py-10 text-center text-ink/60">{PRACTICE_BLOCKED}</p>
      ) : (
        <div className="px-4 py-5">{children}</div>
      )}
    </div>
  );
}

export function ErrorText({ error }: { error: string | null }) {
  return error ? <p className="text-sm text-crimson">{error}</p> : null;
}
