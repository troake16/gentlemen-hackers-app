"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogOut, Settings, ShieldCheck } from "lucide-react";
import { getSupabase } from "@/lib/supabase/client";
import { setPracticing } from "@/lib/practice";
import { useMe } from "@/lib/use-me";
import { setViewAs, SPECTATOR_PREVIEW_ID } from "@/lib/view-as";
import { ViewAsPicker } from "@/components/view-as";
import { AsOfPicker } from "@/components/as-of";

export function AccountCard() {
  const me = useMe();
  const router = useRouter();
  if (!me) return null;

  async function signOut() {
    setViewAs(null);
    setPracticing(false);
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
            {me.golfer.role === "admin" ? "Club admin" : me.golfer.role === "spectator" ? "Spectator" : "Member"}
            {!me.preview && <> · {me.email}</>}
          </p>
        </>
      ) : (
        <p className="text-sm text-ink/70">
          Signed in as <strong>{me.email}</strong>, but that email isn&apos;t on the club roster yet. Ask the admin to add you.
        </p>
      )}
      {me.preview && (
        <div className="mt-3 flex items-center justify-between gap-3 rounded-lg bg-gold/20 px-3 py-2 text-sm text-navy">
          <span>
            You&apos;re previewing. Signed in as admin {me.preview.admin.first_name}.
          </span>
          <button onClick={() => setViewAs(null)} className="shrink-0 font-semibold text-crimson">
            Exit preview
          </button>
        </div>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-3">
        {me.golfer?.role === "admin" && (
          <Link href="/admin" className="flex items-center gap-1 rounded-lg bg-navy px-3 py-1.5 text-sm font-semibold text-cream">
            <Settings className="size-4" /> Admin tools
          </Link>
        )}
        {me.golfer?.role === "admin" && <ViewAsPicker />}
        {me.golfer?.role === "admin" && <AsOfPicker />}
        {me.golfer && me.golfer.id !== SPECTATOR_PREVIEW_ID && (
          <Link href="/me" className="rounded-lg border border-navy/30 px-3 py-1.5 text-sm font-semibold text-navy">
            My profile
          </Link>
        )}
        <button onClick={signOut} className="flex items-center gap-1 text-sm font-semibold text-crimson">
          <LogOut className="size-4" /> Sign out
        </button>
      </div>
    </div>
  );
}
