"use client";

import { useCallback, useEffect, useState } from "react";
import { ChevronRight, Plus, Star } from "lucide-react";
import { Button, ErrorText, Field, inputCls } from "@/components/admin/ui";
import { golferName, type Golfer, type Team, type Trip } from "@/lib/db";
import { editableTrips, usePracticing } from "@/lib/practice";
import { getSupabase } from "@/lib/supabase/client";

/** datetime-local <-> ISO, in the device's local time zone. */
const toLocalInput = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
const fromLocalInput = (v: string) => (v ? new Date(v).toISOString() : null);

export function TripsAdmin() {
  const [trips, setTrips] = useState<Trip[]>([]);
  const [editing, setEditing] = useState<Trip | null>(null);
  const practicing = usePracticing();
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data } = await getSupabase().from("trips").select("*").order("year", { ascending: false });
    setTrips(editableTrips((data as Trip[]) ?? []));
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch
    load();
  }, [load]);

  async function addTrip() {
    setError(null);
    const year = Math.max(new Date().getFullYear(), ...trips.map((t) => t.year)) + 1;
    const { error } = await getSupabase().from("trips").insert({ year, name: "Ocean City, MD", location: "Ocean City, MD" });
    if (error) setError(error.message);
    await load();
  }

  if (editing) {
    return (
      <TripForm
        trip={editing}
        onDone={async () => {
          setEditing(null);
          await load();
        }}
      />
    );
  }

  return (
    <div className="space-y-3">
      <ul className="divide-y divide-navy/5 overflow-hidden rounded-xl border border-navy/10 bg-white shadow-sm">
        {trips.map((t) => (
          <li key={t.id}>
            <button onClick={() => setEditing(t)} className="flex w-full items-center gap-3 px-4 py-3 text-left">
              <span className="font-display text-2xl text-navy">{t.year}</span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{t.name}</p>
                <p className="truncate text-xs text-ink/50">{t.champion_team_name ? `Champions: ${t.champion_team_name}` : "No champion recorded"}</p>
              </div>
              {t.is_active && (
                <span className="flex items-center gap-1 rounded-full bg-crimson px-2 py-0.5 text-[10px] font-semibold text-cream uppercase">
                  <Star className="size-3" /> Active
                </span>
              )}
              <ChevronRight className="size-5 text-navy/40" />
            </button>
          </li>
        ))}
      </ul>
      <ErrorText error={error} />
      {!practicing && (
        <>
          <Button variant="ghost" onClick={addTrip} className="w-full">
            <Plus className="size-4" /> Add next year&apos;s trip
          </Button>
          <p className="text-xs text-ink/50">Need an older year for the archive? Add it, then change the year.</p>
        </>
      )}
    </div>
  );
}

function TripForm({ trip, onDone }: { trip: Trip; onDone: () => void }) {
  const [form, setForm] = useState<Trip>(trip);
  const [teams, setTeams] = useState<Team[]>([]);
  const [golfers, setGolfers] = useState<Golfer[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = <K extends keyof Trip>(key: K, value: Trip[K]) => setForm((f) => ({ ...f, [key]: value }));
  const setLodging = (key: keyof Trip["lodging"], value: string) => setForm((f) => ({ ...f, lodging: { ...f.lodging, [key]: value } }));

  useEffect(() => {
    const supabase = getSupabase();
    (async () => {
      const [{ data: t }, { data: g }] = await Promise.all([
        supabase.from("teams").select("*").eq("trip_id", trip.id).order("name"),
        supabase.from("golfers").select("*").order("last_name"),
      ]);
      setTeams((t as Team[]) ?? []);
      setGolfers((g as Golfer[]) ?? []);
    })();
  }, [trip.id]);

  async function save() {
    setBusy(true);
    setError(null);
    const supabase = getSupabase();
    // Only one trip can be active: switch the old one off first.
    if (form.is_active && !trip.is_active) {
      await supabase.from("trips").update({ is_active: false }).eq("is_active", true);
    }
    const { error } = await supabase
      .from("trips")
      .update({
        year: form.year,
        name: form.name.trim(),
        location: form.location?.trim() || null,
        start_date: form.start_date || null,
        end_date: form.end_date || null,
        first_tee_at: form.first_tee_at,
        is_active: form.is_active,
        lodging: form.lodging,
        rules_md: form.rules_md || null,
        champion_team_name: form.champion_team_name || null,
        mvp_golfer_id: form.mvp_golfer_id || null,
        notes: form.notes || null,
      })
      .eq("id", trip.id);
    setBusy(false);
    if (error) setError(error.message);
    else onDone();
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-[6rem_1fr] gap-3">
        <Field label="Year">
          <input type="number" className={inputCls} value={form.year} onChange={(e) => set("year", Number(e.target.value))} />
        </Field>
        <Field label="Name">
          <input className={inputCls} value={form.name} onChange={(e) => set("name", e.target.value)} />
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Start date">
          <input type="date" className={inputCls} value={form.start_date ?? ""} onChange={(e) => set("start_date", e.target.value)} />
        </Field>
        <Field label="End date">
          <input type="date" className={inputCls} value={form.end_date ?? ""} onChange={(e) => set("end_date", e.target.value)} />
        </Field>
      </div>
      <Field label="First tee time" hint="Drives the countdown on the home screen.">
        <input
          type="datetime-local"
          className={inputCls}
          value={toLocalInput(form.first_tee_at)}
          onChange={(e) => set("first_tee_at", fromLocalInput(e.target.value))}
        />
      </Field>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={form.is_active} onChange={(e) => set("is_active", e.target.checked)} className="size-4" />
        This is the active (current) trip
      </label>

      <fieldset className="space-y-3 rounded-xl border border-navy/10 p-3">
        <legend className="px-1 text-xs font-semibold tracking-wider text-navy/70 uppercase">Lodging</legend>
        <input className={inputCls} placeholder="Name (e.g. Home Base)" value={form.lodging.name ?? ""} onChange={(e) => setLodging("name", e.target.value)} />
        <input className={inputCls} placeholder="Address" value={form.lodging.address ?? ""} onChange={(e) => setLodging("address", e.target.value)} />
        <textarea
          rows={2}
          className={inputCls}
          placeholder="Notes (door code, parking, check-in)"
          value={form.lodging.notes ?? ""}
          onChange={(e) => setLodging("notes", e.target.value)}
        />
      </fieldset>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Champions">
          <select className={inputCls} value={form.champion_team_name ?? ""} onChange={(e) => set("champion_team_name", e.target.value || null)}>
            <option value="">Not set</option>
            {teams.map((t) => (
              <option key={t.id} value={t.name}>
                {t.name}
              </option>
            ))}
            {form.champion_team_name && !teams.some((t) => t.name === form.champion_team_name) && (
              <option value={form.champion_team_name}>{form.champion_team_name}</option>
            )}
          </select>
        </Field>
        <Field label="MVP">
          <select className={inputCls} value={form.mvp_golfer_id ?? ""} onChange={(e) => set("mvp_golfer_id", e.target.value || null)}>
            <option value="">Not set</option>
            {golfers.map((g) => (
              <option key={g.id} value={g.id}>
                {golferName(g)}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Field label="Rule Book" hint="Shown on Trip → Rule Book. Start a line with # for a heading, ## for a subheading, - for bullets, ! for a callout. Blank line = new paragraph.">
        <textarea rows={8} className={inputCls} value={form.rules_md ?? ""} onChange={(e) => set("rules_md", e.target.value)} />
      </Field>
      <Field label="Notes">
        <textarea rows={2} className={inputCls} value={form.notes ?? ""} onChange={(e) => set("notes", e.target.value)} />
      </Field>
      <ErrorText error={error} />
      <div className="flex gap-2">
        <Button onClick={save} busy={busy} className="flex-1">
          Save
        </Button>
        <Button variant="ghost" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
