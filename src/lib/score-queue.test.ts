import { beforeEach, describe, expect, it, vi } from "vitest";

type Row = { hole: number; strokes: number };
type Reply = { error: { message: string; code?: string } | null };

const server = vi.hoisted(() => ({
  session: true,
  sent: [] as Row[][],
  /** What the server does with each save; default accepts it. */
  onSend: null as null | ((rows: Row[]) => Promise<Reply> | Reply),
}));

vi.mock("@/lib/supabase/env", () => ({ SUPABASE_ENABLED: true }));
vi.mock("@/lib/supabase/client", () => ({
  getSupabase: () => ({
    auth: { getSession: async () => ({ data: { session: server.session ? {} : null } }) },
    from: () => ({
      upsert: async (rows: Row[]) => {
        server.sent.push(rows);
        return server.onSend ? server.onSend(rows) : { error: null };
      },
    }),
  }),
}));

import { flushQueue, pendingScores, saveScores } from "./score-queue";

const score = (hole: number, strokes: number) => ({ round_id: "r", group_id: "g", hole, golfer_id: "a", side_key: null, strokes });
const phone = { onLine: true };
const queued = () => pendingScores().map((r) => [r.hole, r.strokes]);
const sent = () => server.sent.map((rows) => rows.map((r) => [r.hole, r.strokes]));

async function saveOffline(...rows: ReturnType<typeof score>[]) {
  phone.onLine = false;
  for (const r of rows) expect(await saveScores([r])).toBe("queued");
  phone.onLine = true;
}

beforeEach(() => {
  const store = new Map<string, string>();
  const localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) };
  vi.stubGlobal("localStorage", localStorage);
  vi.stubGlobal("window", new EventTarget());
  vi.stubGlobal("navigator", phone);
  Object.assign(server, { session: true, sent: [], onSend: null });
  phone.onLine = true;
});

describe("score queue", () => {
  it("keeps scores saved without signal and sends them later", async () => {
    await saveOffline(score(1, 4), score(2, 5));
    const r = await flushQueue();
    expect(sent()).toEqual([[[1, 4]], [[2, 5]]]);
    expect(r.sent).toHaveLength(2);
    expect(queued()).toEqual([]);
  });

  it("sends a correction made while the old score is on its way, and sends it last", async () => {
    await saveOffline(score(1, 6));
    let arrive!: () => void;
    server.onSend = (rows) => (rows[0].strokes === 6 ? new Promise((res) => (arrive = () => res({ error: null }))) : { error: null });
    const flushing = flushQueue();
    await vi.waitFor(() => expect(server.sent).toHaveLength(1));
    expect(await saveScores([score(1, 4)])).toBe("queued");
    arrive();
    await flushing;
    expect(sent()).toEqual([[[1, 6]], [[1, 4]]]);
    expect(queued()).toEqual([]);
  });

  it("drops an old queued score when the hole is saved again with signal", async () => {
    await saveOffline(score(1, 6));
    expect(await saveScores([score(1, 4)])).toBe("saved");
    await flushQueue();
    expect(sent()).toEqual([[[1, 4]]]);
  });

  it("keeps everything when signal drops partway through", async () => {
    await saveOffline(score(1, 4), score(2, 5), score(3, 3));
    server.onSend = (rows) => (rows[0].hole === 1 ? { error: null } : { error: { message: "Load failed" } });
    const r = await flushQueue();
    expect(r.waiting).toBe(2);
    expect(queued()).toEqual([[2, 5], [3, 3]]);
  });

  it("reports a refused score and still sends the rest", async () => {
    await saveOffline(score(1, 4), score(2, 5));
    server.onSend = (rows) => (rows[0].hole === 1 ? { error: { message: "violates row-level security policy" } } : { error: null });
    const r = await flushQueue();
    expect(r).toMatchObject({ rejected: 1, waiting: 0 });
    expect(r.rejectedReason).toMatch(/locked/);
  });

  it.each([
    ["the server is briefly down", { message: "Service Unavailable" }],
    ["the sign-in has expired", { message: "JWT expired", code: "PGRST301" }],
    ["the request went out signed out", { message: "permission denied for function trip_shown", code: "42501" }],
  ])("keeps scores when %s", async (_why, error) => {
    await saveOffline(score(1, 4), score(2, 5));
    server.onSend = () => ({ error });
    expect(await flushQueue()).toMatchObject({ rejected: 0, waiting: 2 });
    expect(await saveScores([score(3, 3)])).toBe("queued");
    server.onSend = null;
    await flushQueue();
    expect(sent().slice(-3)).toEqual([[[1, 4]], [[2, 5]], [[3, 3]]]);
    expect(queued()).toEqual([]);
  });

  it("drops a score the database says doesn't belong", async () => {
    await saveOffline(score(1, 4));
    server.onSend = () => ({ error: { message: "That golfer isn't in this group", code: "P0001" } });
    expect(await flushQueue()).toMatchObject({ rejected: 1, waiting: 0 });
  });

  it("holds on to scores while signed out", async () => {
    await saveOffline(score(1, 4));
    server.session = false;
    expect((await flushQueue()).waiting).toBe(1);
    expect(server.sent).toHaveLength(0);
  });
});
