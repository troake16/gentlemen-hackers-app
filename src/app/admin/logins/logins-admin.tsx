"use client";

import { useEffect, useState } from "react";
import { Loader2, X } from "lucide-react";
import { Button, ErrorText } from "@/components/admin/ui";
import { GOLFER_COLUMNS, golferName, type FreeAgent, type Golfer, type TeamMember } from "@/lib/db";
import { groupLogins, loginState, type LoginEntry, type LoginRow, type LoginState } from "@/lib/logins";
import { getSupabase } from "@/lib/supabase/client";

const STATE: Record<LoginState, { label: string; className: string }> = {
  signed_in: { label: "Signed in", className: "bg-emerald-100 text-emerald-900" },
  code_sent: { label: "Code sent", className: "bg-gold/30 text-ink" },
  not_yet: { label: "Not yet", className: "bg-parchment text-ink/75" },
  no_email: { label: "No email", className: "bg-crimson/10 text-crimson" },
};

const when = (iso: string) => new Date(iso).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

function detail(r: LoginRow): string {
  const state = loginState(r);
  if (state === "signed_in") return `Last used the app ${when(r.last_active_at ?? r.last_sign_in_at!)}`;
  if (state === "code_sent") return `Asked for a code ${when(r.asked_at!)}, never entered it`;
  return state === "not_yet" ? "Hasn't tried to sign in" : "Add one in Golfers";
}

function Row({ name, email, row, children }: { name: string; email: string | null; row: LoginRow; children?: React.ReactNode }) {
  const s = STATE[loginState(row)];
  return (
    <li className="flex items-center gap-3 px-4 py-3">
      <div className="min-w-0 flex-1">
        <p className="font-semibold break-words text-ink">{name}</p>
        <p className="text-sm text-ink/70">{detail(row)}</p>
        {email && <p className="truncate text-xs text-ink/55">{email}</p>}
      </div>
      <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${s.className}`}>{s.label}</span>
      {children}
    </li>
  );
}

function Section({ title, entries }: { title: string; entries: LoginEntry[] }) {
  if (!entries.length) return null;
  return (
    <section>
      <h2 className="mb-2 flex items-baseline justify-between font-display text-2xl text-navy">
        {title}
        <span className="font-sans text-sm font-semibold text-ink/70">
          {entries.filter((e) => e.state === "signed_in").length} of {entries.length} signed in
        </span>
      </h2>
      <ul className="divide-y divide-navy/5 overflow-hidden rounded-xl border border-navy/10 bg-white shadow-sm">
        {entries.map((e) => (
          <Row key={e.golfer.id} name={golferName(e.golfer)} email={e.email} row={e} />
        ))}
      </ul>
    </section>
  );
}

/** Sign-ins that match no golfer, usually typos. Clearing one deletes that login, not a golfer. */
function NotOnRoster({ rows, onCleared }: { rows: LoginRow[]; onCleared: (emails: string[]) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!rows.length) return null;

  async function clear(emails: string[]) {
    const what = emails.length === 1 ? emails[0] : `all ${emails.length} emails`;
    if (!window.confirm(`Clear ${what}? Anyone cleared can still ask for a new code.`)) return;
    setBusy(true);
    setError(null);
    const { data: cleared, error: failed } = await getSupabase().rpc("admin_clear_logins", { p_emails: emails });
    setBusy(false);
    if (failed) {
      const missing = /could not find the function|does not exist/i.test(failed.message);
      return setError(missing ? "Clearing needs a database update first. Run clear_logins.sql in the Supabase SQL editor." : failed.message);
    }
    // Fewer cleared than asked: one was added to the roster since this page loaded.
    if (cleared !== emails.length) return setError("Some of these have changed. Reopen this page to see the latest.");
    onCleared(emails);
  }

  const emails = rows.flatMap((r) => (r.email ? [r.email] : []));
  return (
    <section>
      <h2 className="mb-1 font-display text-2xl text-navy">Not on the roster</h2>
      <p className="mb-2 text-sm text-ink/70">These emails don&apos;t match a golfer, so they can&apos;t see anything. Check for a typo in Golfers, or clear them.</p>
      <ul className="divide-y divide-navy/5 overflow-hidden rounded-xl border border-crimson/30 bg-white shadow-sm">
        {rows.map((r) => (
          <Row key={r.email} name={r.email ?? "Unknown"} email={null} row={r}>
            {r.email && (
              <button type="button" aria-label={`Clear ${r.email}`} disabled={busy} onClick={() => clear([r.email!])} className="-mr-2 shrink-0 p-2 text-crimson disabled:opacity-50">
                <X className="size-5" />
              </button>
            )}
          </Row>
        ))}
      </ul>
      {emails.length > 1 && (
        <Button type="button" variant="danger" busy={busy} onClick={() => clear(emails)} className="mt-3 w-full">
          Clear all {emails.length}
        </Button>
      )}
      <ErrorText error={error} />
    </section>
  );
}

/** Who has got into the app, this trip's golfers first. Only the admin can load this. */
export function LoginsAdmin() {
  const [data, setData] = useState<ReturnType<typeof groupLogins> | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const s = getSupabase();
      const [logins, golfers, trip] = await Promise.all([
        s.rpc("admin_logins"),
        s.from("golfers").select(GOLFER_COLUMNS),
        s.from("trips").select("id").eq("is_active", true).maybeSingle(),
      ]);
      if (logins.error) {
        const missing = /could not find the function|does not exist/i.test(logins.error.message);
        return setError(missing ? "This page needs a database update first. Run uat_fixes.sql in the Supabase SQL editor." : logins.error.message);
      }
      const tripId = (trip.data as { id: string } | null)?.id;
      const [members, free] = tripId
        ? await Promise.all([s.from("team_members").select("*").eq("trip_id", tripId), s.from("trip_free_agents").select("*").eq("trip_id", tripId)])
        : [{ data: [] }, { data: [] }];
      const coming = new Set([...((members.data as TeamMember[]) ?? []), ...((free.data as FreeAgent[]) ?? [])].map((x) => x.golfer_id));
      setData(groupLogins((logins.data as LoginRow[]) ?? [], (golfers.data as Golfer[]) ?? [], coming));
    })();
  }, []);

  if (error) return <ErrorText error={error} />;
  if (!data)
    return (
      <p className="flex justify-center py-10 text-ink/50">
        <Loader2 className="size-6 animate-spin" />
      </p>
    );
  return (
    <div className="space-y-6">
      <Section title="This trip" entries={data.trip} />
      <Section title="Everyone else" entries={data.others} />
      <p className="text-xs text-ink/55">&ldquo;Last used&rdquo; can run up to about an hour behind.</p>
      <NotOnRoster rows={data.unknown} onCleared={(emails) => setData({ ...data, unknown: data.unknown.filter((r) => !emails.includes(r.email ?? "")) })} />
    </div>
  );
}
