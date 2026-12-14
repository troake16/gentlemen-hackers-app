"use client";

import { useRouter } from "next/navigation";
import { LogOut, ShieldCheck } from "lucide-react";
import { getSupabase } from "@/lib/supabase/client";
import { useMe } from "@/lib/use-me";

export function AccountCard() {
  const me = useMe();
  const router = useRouter();
  if (!me) return null;

  async function signOut() {
    await getSupabase().auth.signOut();
    router.replace("/login");
  }

  return (
    <div className="rounded-xl border border-navy/10 bg-white p-4 shadow-sm">
      {me.golfer ? (
        <>
          <p className="font-display text-2xl text-navy">
            {me.golfer.first_name} {me.golfer.last_name}
          </p>
          <p className="flex items-center gap-1 text-sm text-ink/60">
            {me.golfer.role === "admin" && <ShieldCheck className="size-4 text-crimson" />}
            {me.golfer.role === "admin" ? "Club admin" : me.golfer.role === "spectator" ? "Spectator" : "Member"} · {me.email}
          </p>
        </>
      ) : (
        <p className="text-sm text-ink/70">
          Signed in as <strong>{me.email}</strong>, but that email isn&apos;t on the club roster yet. Ask the admin to add you.
        </p>
      )}
      <button onClick={signOut} className="mt-3 flex items-center gap-1 text-sm font-semibold text-crimson">
        <LogOut className="size-4" /> Sign out
      </button>
    </div>
  );
}
