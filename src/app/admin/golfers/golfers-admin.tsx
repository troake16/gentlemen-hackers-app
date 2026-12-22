"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Plus, Search, Trash2, Trophy, UserRound } from "lucide-react";
import { Button, ErrorText, Field, inputCls } from "@/components/admin/ui";
import { GOLFER_COLUMNS, golferName, type Award, type Golfer, type Role } from "@/lib/db";
import type { LoginRow } from "@/lib/logins";
import { getSupabase } from "@/lib/supabase/client";

/** Emails come separately, because only the admin may read them. */
type GolferWithEmail = Golfer & { email: string | null };

const EMPTY: Omit<GolferWithEmail, "id" | "user_id"> = {
  email: "",
  role: "member",
  first_name: "",
  last_name: "",
  nickname: "",
  bio: "",
  tagline: "",
  avatar_path: null,
  first_year: null,
  active: true,
};

export function GolfersAdmin() {
  const [golfers, setGolfers] = useState<GolferWithEmail[]>([]);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<Partial<GolferWithEmail> | null>(null);

  const load = useCallback(async () => {
    const s = getSupabase();
    const [{ data }, logins] = await Promise.all([s.from("golfers").select(GOLFER_COLUMNS).order("last_name").order("first_name"), s.rpc("admin_logins")]);
    const emails = new Map(((logins.data as LoginRow[] | null) ?? []).map((r) => [r.golfer_id, r.email]));
    setEmailError(logins.error ? "Couldn't load login emails. Reload before changing one." : null);
    setGolfers(((data as Golfer[]) ?? []).map((g) => ({ ...g, email: emails.get(g.id) ?? null })));
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = query.toLowerCase();
    return golfers.filter((g) => `${golferName(g)} ${g.email ?? ""} ${g.nickname ?? ""}`.toLowerCase().includes(q));
  }, [golfers, query]);

  if (editing) {
    return (
      <GolferForm
        golfer={editing}
        onDone={async () => {
          setEditing(null);
          await load();
        }}
      />
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="absolute top-2.5 left-3 size-5 text-ink/40" />
          <input className={`${inputCls} pl-10`} placeholder="Search golfers" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <Button onClick={() => setEditing({ ...EMPTY })}>
          <Plus className="size-4" /> Add
        </Button>
      </div>
      <p className="text-xs text-ink/50">
        A golfer with an email can sign in with it. See Admin &gt; Logins for who has.
      </p>
      <ErrorText error={emailError} />
      <ul className="divide-y divide-navy/5 overflow-hidden rounded-xl border border-navy/10 bg-white shadow-sm">
        {filtered.map((g) => (
          <li key={g.id}>
            <button onClick={() => setEditing(g)} className="flex w-full items-center gap-3 px-4 py-3 text-left">
              <UserRound className="size-5 shrink-0 text-navy/40" />
              <div className="min-w-0 flex-1">
                <p className={`font-semibold ${g.active ? "text-ink" : "text-ink/40 line-through"}`}>
                  {golferName(g)}
                  {!g.first_name && <span className="ml-1 text-xs font-normal text-crimson">needs first name</span>}
                </p>
                <p className="truncate text-xs text-ink/50">{g.email || (emailError ? "Email not loaded" : "No login email")}</p>
              </div>
              {g.role !== "member" && (
                <span className="rounded-full bg-parchment px-2 py-0.5 text-[10px] font-semibold text-navy uppercase">{g.role}</span>
              )}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function GolferForm({ golfer, onDone }: { golfer: Partial<GolferWithEmail>; onDone: () => void }) {
  const [form, setForm] = useState(golfer);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = <K extends keyof GolferWithEmail>(key: K, value: GolferWithEmail[K]) => setForm((f) => ({ ...f, [key]: value }));

  async function save() {
    if (!form.last_name?.trim()) return setError("Last name is required.");
    setBusy(true);
    setError(null);
    const email = form.email?.trim() || null;
    const payload = {
      first_name: form.first_name?.trim() ?? "",
      last_name: form.last_name.trim(),
      nickname: form.nickname?.trim() || null,
      // Only sent when edited, so an email that failed to load is never wiped.
      ...(email !== (golfer.email?.trim() || null) && { email }),
      role: form.role ?? "member",
      bio: form.bio?.trim() || null,
      tagline: form.tagline?.trim() || null,
      first_year: form.first_year || null,
      active: form.active ?? true,
    };
    const supabase = getSupabase();
    const { error } = form.id
      ? await supabase.from("golfers").update(payload).eq("id", form.id)
      : await supabase.from("golfers").insert(payload);
    setBusy(false);
    if (error) setError(error.message.includes("golfers_email_key") ? "Another golfer already uses that email." : error.message);
    else onDone();
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <Field label="First name">
          <input className={inputCls} value={form.first_name ?? ""} onChange={(e) => set("first_name", e.target.value)} />
        </Field>
        <Field label="Last name">
          <input className={inputCls} value={form.last_name ?? ""} onChange={(e) => set("last_name", e.target.value)} />
        </Field>
      </div>
      <Field label="Nickname">
        <input className={inputCls} value={form.nickname ?? ""} onChange={(e) => set("nickname", e.target.value)} placeholder='e.g. "Bear Trap"' />
      </Field>
      <Field label="Login email" hint="Whoever signs in with this email becomes this golfer. Leave blank for archive-only.">
        <input type="email" className={inputCls} value={form.email ?? ""} onChange={(e) => set("email", e.target.value)} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Role">
          <select className={inputCls} value={form.role ?? "member"} onChange={(e) => set("role", e.target.value as Role)}>
            <option value="member">Member</option>
            <option value="spectator">Spectator (read-only)</option>
            <option value="admin">Admin</option>
          </select>
        </Field>
        <Field label="Hacker since">
          <input
            type="number"
            inputMode="numeric"
            className={inputCls}
            value={form.first_year ?? ""}
            onChange={(e) => set("first_year", e.target.value ? Number(e.target.value) : null)}
          />
        </Field>
      </div>
      <Field label="Bio (admin-written)">
        <textarea rows={4} className={inputCls} value={form.bio ?? ""} onChange={(e) => set("bio", e.target.value)} />
      </Field>
      <Field label="Tagline / quote" hint="Golfers can also edit this themselves.">
        <input className={inputCls} value={form.tagline ?? ""} onChange={(e) => set("tagline", e.target.value)} />
      </Field>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={form.active ?? true} onChange={(e) => set("active", e.target.checked)} className="size-4" />
        Active club member
      </label>
      {form.id && <AwardsEditor golferId={form.id} />}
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

const AWARD_LABEL: Record<Award["kind"], string> = { champion: "Champion", mvp: "MVP", co_mvp: "Co-MVP", hole_in_one: "Hole-in-one", other: "Other" };

/** Trophy case entries for years without full trip data. Titles from trips in the app are added automatically. */
function AwardsEditor({ golferId }: { golferId: string }) {
  const [awards, setAwards] = useState<Award[]>([]);
  const [year, setYear] = useState(new Date().getFullYear() - 1);
  const [kind, setKind] = useState<Award["kind"]>("champion");
  const [note, setNote] = useState("");

  const load = useCallback(async () => {
    const { data } = await getSupabase().from("awards").select("*").eq("golfer_id", golferId).order("year");
    setAwards((data as Award[]) ?? []);
  }, [golferId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch
    load();
  }, [load]);

  async function add() {
    await getSupabase().from("awards").insert({ golfer_id: golferId, year, kind, note: note.trim() || null });
    setNote("");
    load();
  }

  return (
    <fieldset className="space-y-2 rounded-xl border border-navy/10 p-3">
      <legend className="px-1 text-xs font-semibold tracking-wider text-navy/70 uppercase">Trophy case</legend>
      <p className="text-xs text-ink/50">For past years. Titles from trips set up in the app are added automatically.</p>
      {awards.map((a) => (
        <div key={a.id} className="flex items-center gap-2 text-sm">
          <Trophy className="size-4 text-gold" />
          <span className="flex-1">
            {a.year} {AWARD_LABEL[a.kind]}
            {a.note ? ` · ${a.note}` : ""}
          </span>
          <button
            aria-label="Remove"
            className="text-crimson"
            onClick={async () => {
              await getSupabase().from("awards").delete().eq("id", a.id);
              load();
            }}
          >
            <Trash2 className="size-4" />
          </button>
        </div>
      ))}
      <div className="flex gap-2">
        <input type="number" className={`${inputCls} w-24 text-sm`} value={year} onChange={(e) => setYear(Number(e.target.value))} aria-label="Year" />
        <select className={`${inputCls} text-sm`} value={kind} onChange={(e) => setKind(e.target.value as Award["kind"])} aria-label="Award">
          {Object.entries(AWARD_LABEL).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </div>
      {(kind === "other" || kind === "hole_in_one") && <input className={`${inputCls} text-sm`} placeholder={kind === "hole_in_one" ? "Course and hole, e.g. Eagle's Landing #5" : "What for?"} value={note} onChange={(e) => setNote(e.target.value)} />}
      <Button variant="ghost" onClick={add} className="w-full">
        <Plus className="size-4" /> Add to trophy case
      </Button>
    </fieldset>
  );
}
