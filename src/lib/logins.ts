import type { Golfer } from "@/lib/db";

/** One row from the `admin_logins()` database function. */
export interface LoginRow {
  golfer_id: string | null;
  email: string | null;
  /** When that email first asked for a sign-in code. */
  asked_at: string | null;
  last_sign_in_at: string | null;
  last_active_at: string | null;
}

export type LoginState = "signed_in" | "code_sent" | "not_yet" | "no_email";
export type LoginEntry = LoginRow & { golfer: Golfer; state: LoginState };

const ORDER: LoginState[] = ["signed_in", "code_sent", "not_yet", "no_email"];

export function loginState(r: Pick<LoginRow, "email" | "asked_at" | "last_sign_in_at">): LoginState {
  if (r.last_sign_in_at) return "signed_in";
  if (r.asked_at) return "code_sent";
  return r.email ? "not_yet" : "no_email";
}

/** Split logins into this trip's golfers, everyone else on the roster, and sign-ins that match nobody. */
export function groupLogins(rows: LoginRow[], golfers: Golfer[], coming: Set<string>) {
  const byId = new Map(golfers.map((g) => [g.id, g]));
  const entries = rows
    .flatMap((r): LoginEntry[] => {
      const golfer = r.golfer_id ? byId.get(r.golfer_id) : undefined;
      return golfer ? [{ ...r, golfer, state: loginState(r) }] : [];
    })
    .sort(
      (a, b) =>
        ORDER.indexOf(a.state) - ORDER.indexOf(b.state) ||
        (b.last_active_at ?? "").localeCompare(a.last_active_at ?? "") ||
        a.golfer.last_name.localeCompare(b.golfer.last_name) ||
        a.golfer.first_name.localeCompare(b.golfer.first_name),
    );
  return {
    trip: entries.filter((e) => coming.has(e.golfer.id)),
    others: entries.filter((e) => !coming.has(e.golfer.id)),
    unknown: rows.filter((r) => !r.golfer_id),
  };
}
