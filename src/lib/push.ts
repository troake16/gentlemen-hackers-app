"use client";

import { getSupabase } from "@/lib/supabase/client";

/** Public VAPID key (safe to ship). The private half lives only in the database's private schema. */
export const VAPID_PUBLIC_KEY =
  process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ??
  "BNCv0q4FMDxksl6AOMvolUIEZ2rDTvZpLudkL89tQLXz3UQ1a2GKRYCT4zx0ss2B-JBf5-jwDtT8f0EYjIcArpk";

export type PushSupport = "supported" | "needs-install" | "unsupported";

export function pushSupport(): PushSupport {
  if (typeof window === "undefined") return "unsupported";
  const hasApis = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  const standalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  const iOS = /iPhone|iPad|iPod/.test(navigator.userAgent);
  if (iOS && !standalone) return "needs-install";
  return hasApis ? "supported" : "unsupported";
}

function urlBase64ToUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

export async function registerSW() {
  if (!("serviceWorker" in navigator)) return null;
  return navigator.serviceWorker.register("/sw.js", { scope: "/" });
}

export async function currentSubscription() {
  const reg = await navigator.serviceWorker.getRegistration("/");
  return (await reg?.pushManager.getSubscription()) ?? null;
}

export async function subscribe(golferId: string, scoresOnly: boolean) {
  const perm = await Notification.requestPermission();
  if (perm !== "granted") throw new Error("Notifications are blocked. Turn them on in Settings for this app.");
  const reg = (await registerSW())!;
  await navigator.serviceWorker.ready;
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY) }));
  const json = sub.toJSON();
  const { error } = await getSupabase()
    .from("push_subscriptions")
    .upsert({ golfer_id: golferId, endpoint: sub.endpoint, keys: json.keys, scores_only: scoresOnly }, { onConflict: "endpoint" });
  if (error) throw error;
  return sub;
}

export async function setScoresOnly(endpoint: string, scoresOnly: boolean) {
  await getSupabase().from("push_subscriptions").update({ scores_only: scoresOnly }).eq("endpoint", endpoint);
}

export async function unsubscribe() {
  const sub = await currentSubscription();
  if (!sub) return;
  await getSupabase().from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
  await sub.unsubscribe();
}
