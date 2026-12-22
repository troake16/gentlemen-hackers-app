"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Plus, Trash2, X } from "lucide-react";
import { GOLFER_COLUMNS, shortName, type FreeAgent, type Golfer, type TeamMember } from "@/lib/db";
import { getSupabase } from "@/lib/supabase/client";
import { useActiveTrip } from "@/lib/use-active-trip";
import { useMe } from "@/lib/use-me";

interface Item {
  id: string;
  label: string;
  due_date: string | null;
  sort: number;
}
interface Status {
  item_id: string;
  golfer_id: string;
  done: boolean;
}

/** Trip prep checklist ("Deposit paid", ...). Everyone sees it; only the admin can tick boxes. */
export function ChecklistCard() {
  const trip = useActiveTrip();
  const me = useMe();
  const isAdmin = me?.golfer?.role === "admin";
  const [items, setItems] = useState<Item[]>([]);
  const [status, setStatus] = useState<Status[]>([]);
  const [golfers, setGolfers] = useState<Golfer[]>([]);
  const [newLabel, setNewLabel] = useState("");

  const load = useCallback(async () => {
    if (!trip) return;
    const supabase = getSupabase();
    const [{ data: it }, { data: members }, { data: free }] = await Promise.all([
      supabase.from("checklist_items").select("*").eq("trip_id", trip.id).order("sort"),
      supabase.from("team_members").select("*").eq("trip_id", trip.id),
      supabase.from("trip_free_agents").select("*").eq("trip_id", trip.id),
    ]);
    // Everyone coming: drafted golfers plus free agents not on a team yet.
    const ids = [...new Set([...((members as TeamMember[]) ?? []), ...((free as FreeAgent[]) ?? [])].map((m) => m.golfer_id))];
    const itemIds = ((it as Item[]) ?? []).map((i) => i.id);
    const [{ data: st }, { data: gs }] = await Promise.all([
      supabase.from("checklist_status").select("*").in("item_id", itemIds),
      supabase.from("golfers").select(GOLFER_COLUMNS).in("id", ids).order("last_name"),
    ]);
    setItems((it as Item[]) ?? []);
    setStatus((st as Status[]) ?? []);
    setGolfers((gs as Golfer[]) ?? []);
  }, [trip]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch when trip loads
    load();
  }, [load]);

  if (!trip || (!items.length && !isAdmin)) return null;
  const isDone = (item: string, golfer: string) => status.some((s) => s.item_id === item && s.golfer_id === golfer && s.done);
  const supabase = getSupabase();

  async function toggle(item: string, golfer: string) {
    if (!isAdmin) return;
    const done = !isDone(item, golfer);
    setStatus((s) => [...s.filter((x) => !(x.item_id === item && x.golfer_id === golfer)), { item_id: item, golfer_id: golfer, done }]);
    await supabase.from("checklist_status").upsert({ item_id: item, golfer_id: golfer, done, updated_at: new Date().toISOString() });
  }

  async function addItem() {
    if (!newLabel.trim() || !trip) return;
    await supabase.from("checklist_items").insert({ trip_id: trip.id, label: newLabel.trim(), sort: items.length });
    setNewLabel("");
    load();
  }

  return (
    <section className="px-5 pb-6">
      <h2 className="font-display text-2xl tracking-wide text-navy">Trip Checklist</h2>
      {items.map((item) => {
        const count = golfers.filter((g) => isDone(item.id, g.id)).length;
        return (
          <div key={item.id} className="mt-3 rounded-xl border border-navy/10 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="font-semibold text-navy">{item.label}</p>
              <span className={`text-sm font-semibold ${count === golfers.length ? "text-green-700" : "text-crimson"}`}>
                {count}/{golfers.length}
              </span>
              {isAdmin && (
                <button
                  aria-label="Delete item"
                  className="ml-2 text-ink/30"
                  onClick={async () => {
                    await supabase.from("checklist_items").delete().eq("id", item.id);
                    load();
                  }}
                >
                  <Trash2 className="size-4" />
                </button>
              )}
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {golfers.map((g) => {
                const done = isDone(item.id, g.id);
                return (
                  <button
                    key={g.id}
                    onClick={() => toggle(item.id, g.id)}
                    disabled={!isAdmin}
                    className={`flex items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-medium ${done ? "bg-green-700 text-cream" : "bg-parchment text-ink/60"}`}
                  >
                    {done ? <Check className="size-3" /> : <X className="size-3" />}
                    {shortName(g, golfers)}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
      {isAdmin && (
        <div className="mt-3 flex gap-2">
          <input
            value={newLabel}
            onChange={(e) => setNewLabel(e.target.value)}
            placeholder='Add item, e.g. "Deposit paid"'
            className="flex-1 rounded-lg border border-navy/20 bg-white px-3 py-2 text-sm"
          />
          <button onClick={addItem} className="flex items-center gap-1 rounded-lg bg-navy px-3 text-sm font-semibold text-cream">
            <Plus className="size-4" /> Add
          </button>
        </div>
      )}
      {isAdmin && items.length > 0 && <p className="mt-1 text-xs text-ink/50">Tap a name to mark it done.</p>}
    </section>
  );
}
