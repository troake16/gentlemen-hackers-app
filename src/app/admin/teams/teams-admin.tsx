"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { ImageUp, Plus, Shield, Trash2 } from "lucide-react";
import { Button, ErrorText, Field, inputCls } from "@/components/admin/ui";
import { golferName, type Golfer, type Team, type TeamMember, type Trip } from "@/lib/db";
import { publicUrl } from "@/lib/storage";
import { getSupabase } from "@/lib/supabase/client";

const PALETTE = ["#1b2a5c", "#b3202a", "#2f7d4a", "#c9a14a", "#3f9c8f", "#6b3fa0", "#e07a1f", "#141414"];

export function TeamsAdmin() {
  const [trips, setTrips] = useState<Trip[]>([]);
  const [tripId, setTripId] = useState<string>("");
  const [teams, setTeams] = useState<Team[]>([]);
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [golfers, setGolfers] = useState<Golfer[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const supabase = getSupabase();
    (async () => {
      const [{ data: t }, { data: g }] = await Promise.all([
        supabase.from("trips").select("*").order("year", { ascending: false }),
        supabase.from("golfers").select("*").order("last_name"),
      ]);
      const list = (t as Trip[]) ?? [];
      setTrips(list);
      setGolfers((g as Golfer[]) ?? []);
      setTripId((list.find((x) => x.is_active) ?? list[0])?.id ?? "");
    })();
  }, []);

  const load = useCallback(async () => {
    if (!tripId) return;
    const supabase = getSupabase();
    const [{ data: t }, { data: m }] = await Promise.all([
      supabase.from("teams").select("*").eq("trip_id", tripId).order("name"),
      supabase.from("team_members").select("*").eq("trip_id", tripId),
    ]);
    setTeams((t as Team[]) ?? []);
    setMembers((m as TeamMember[]) ?? []);
  }, [tripId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch when trip changes
    load();
  }, [load]);

  const assigned = useMemo(() => new Map(members.map((m) => [m.golfer_id, m.team_id])), [members]);
  const unassigned = golfers.filter((g) => g.active && !assigned.has(g.id));

  async function run(op: PromiseLike<{ error: { message: string } | null }>) {
    setError(null);
    const { error } = await op;
    if (error) setError(error.message);
    await load();
  }

  const supabase = getSupabase();
  const addTeam = () =>
    run(supabase.from("teams").insert({ trip_id: tripId, name: `New Team ${teams.length + 1}`, color: PALETTE[teams.length % PALETTE.length] }));

  return (
    <div className="space-y-4">
      <Field label="Trip">
        <select className={inputCls} value={tripId} onChange={(e) => setTripId(e.target.value)}>
          {trips.map((t) => (
            <option key={t.id} value={t.id}>
              {t.year} · {t.name}
              {t.is_active ? " (active)" : ""}
            </option>
          ))}
        </select>
      </Field>
      <ErrorText error={error} />

      {teams.map((team) => (
        <TeamCard
          key={team.id}
          team={team}
          version={version}
          roster={golfers.filter((g) => assigned.get(g.id) === team.id)}
          available={unassigned}
          onSave={(patch) => run(supabase.from("teams").update(patch).eq("id", team.id))}
          onDelete={() => {
            if (confirmDelete(team.name)) run(supabase.from("teams").delete().eq("id", team.id));
          }}
          onAdd={(golferId) => run(supabase.from("team_members").insert({ team_id: team.id, golfer_id: golferId, trip_id: tripId }))}
          onRemove={(golferId) => run(supabase.from("team_members").delete().eq("team_id", team.id).eq("golfer_id", golferId))}
          onUploaded={async (path) => {
            await run(supabase.from("teams").update({ logo_path: path }).eq("id", team.id));
            setVersion(Date.now());
          }}
          onError={setError}
        />
      ))}

      <Button variant="ghost" onClick={addTeam} className="w-full" disabled={!tripId}>
        <Plus className="size-4" /> Add team
      </Button>
      {unassigned.length > 0 && teams.length > 0 && (
        <p className="text-xs text-ink/50">
          Not on a team this year: {unassigned.map(golferName).join(", ")}
        </p>
      )}
    </div>
  );
}

// Inline confirm keeps this simple; deleting a team also removes its roster rows.
function confirmDelete(name: string) {
  return typeof window !== "undefined" && window.confirm(`Delete ${name} and its roster for this trip?`);
}

function TeamCard({
  team,
  version,
  roster,
  available,
  onSave,
  onDelete,
  onAdd,
  onRemove,
  onUploaded,
  onError,
}: {
  team: Team;
  version: number;
  roster: Golfer[];
  available: Golfer[];
  onSave: (patch: Partial<Team>) => void;
  onDelete: () => void;
  onAdd: (golferId: string) => void;
  onRemove: (golferId: string) => void;
  onUploaded: (path: string) => void;
  onError: (msg: string) => void;
}) {
  const [name, setName] = useState(team.name);
  const [uploading, setUploading] = useState(false);
  const logo = publicUrl("logos", team.logo_path, version || undefined);

  async function upload(file: File) {
    setUploading(true);
    const ext = file.name.split(".").pop()?.toLowerCase() || "png";
    const path = `teams/${team.id}.${ext}`;
    const { error } = await getSupabase().storage.from("logos").upload(path, file, { upsert: true, contentType: file.type });
    setUploading(false);
    if (error) onError(error.message);
    else onUploaded(path);
  }

  return (
    <div className="space-y-3 rounded-xl border border-navy/10 bg-white p-4 shadow-sm" style={{ borderTop: `4px solid ${team.color}` }}>
      <div className="flex items-center gap-3">
        <label className="relative flex size-16 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full bg-parchment">
          {logo ? (
            <Image src={logo} alt={`${team.name} crest`} fill sizes="64px" className="object-cover" unoptimized />
          ) : (
            <Shield className="size-7" style={{ color: team.color }} />
          )}
          <span className="absolute right-0 bottom-0 rounded-full bg-navy p-1 text-cream">
            <ImageUp className="size-3" />
          </span>
          <input
            type="file"
            accept="image/*"
            className="hidden"
            disabled={uploading}
            onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])}
          />
        </label>
        <div className="flex-1 space-y-2">
          <input
            className={`${inputCls} font-semibold`}
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={() => name.trim() && name !== team.name && onSave({ name: name.trim() })}
          />
          <div className="flex flex-wrap gap-1.5">
            {PALETTE.map((c) => (
              <button
                key={c}
                aria-label={`Color ${c}`}
                onClick={() => onSave({ color: c })}
                className={`size-6 rounded-full ${team.color === c ? "ring-2 ring-offset-2 ring-navy" : ""}`}
                style={{ background: c }}
              />
            ))}
            <input
              type="color"
              value={team.color}
              onChange={(e) => onSave({ color: e.target.value })}
              className="size-6 cursor-pointer rounded-full border-0 bg-transparent p-0"
              aria-label="Custom color"
            />
          </div>
        </div>
      </div>
      {uploading && <p className="text-xs text-ink/50">Uploading crest…</p>}

      <div>
        <p className="mb-1 text-xs font-semibold tracking-wider text-navy/70 uppercase">Roster ({roster.length})</p>
        <ul className="space-y-1">
          {roster.map((g) => (
            <li key={g.id} className="flex items-center gap-2 text-sm">
              <button
                onClick={() => onSave({ captain_id: team.captain_id === g.id ? null : g.id })}
                className={`rounded px-1.5 text-[10px] font-bold ${team.captain_id === g.id ? "bg-crimson text-cream" : "border border-navy/20 text-navy/40"}`}
                title="Toggle captain"
              >
                C
              </button>
              <span className="flex-1">{golferName(g)}</span>
              <button onClick={() => onRemove(g.id)} className="text-xs text-crimson">
                Remove
              </button>
            </li>
          ))}
        </ul>
        {available.length > 0 && (
          <select className={`${inputCls} mt-2 text-sm`} value="" onChange={(e) => e.target.value && onAdd(e.target.value)}>
            <option value="">+ Add golfer to {team.name}</option>
            {available.map((g) => (
              <option key={g.id} value={g.id}>
                {golferName(g)}
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <Field label="Final place">
          <input
            type="number"
            className={inputCls}
            defaultValue={team.final_position ?? ""}
            onBlur={(e) => onSave({ final_position: e.target.value ? Number(e.target.value) : null })}
          />
        </Field>
        <Field label="Final points">
          <input
            type="number"
            step="0.5"
            className={inputCls}
            defaultValue={team.final_points ?? ""}
            onBlur={(e) => onSave({ final_points: e.target.value ? Number(e.target.value) : null })}
          />
        </Field>
      </div>
      <button onClick={onDelete} className="flex items-center gap-1 text-xs text-crimson">
        <Trash2 className="size-3" /> Delete team
      </button>
    </div>
  );
}
