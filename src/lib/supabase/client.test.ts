import { beforeEach, describe, expect, it, vi } from "vitest";

let previewing = false;
vi.mock("@/lib/view-as", () => ({ isPreviewing: () => previewing, PREVIEW_BLOCKED: "blocked" }));

let practicing = false;
vi.mock("@/lib/practice", async (original) => ({ ...(await original<typeof import("@/lib/practice")>()), isPracticing: () => practicing }));

const { guardWrites } = await import("./client");

type Result = { data: unknown; error: { message: string } | null };
const ok = (data: unknown = null): Result => ({ data, error: null });

function fakeClient() {
  const calls: string[] = [];
  const builder = (table: string) => ({
    select: () => ({ eq: async () => (ok([table])) }),
    insert: async () => (calls.push(`insert ${table}`), ok()),
    update: () => ({ eq: async () => (calls.push(`update ${table}`), ok()) }),
  });
  const client = {
    from: builder,
    rpc: async (fn: string) => (calls.push(`rpc ${fn}`), ok()),
    storage: { from: (b: string) => ({ upload: async () => (calls.push(`upload ${b}`), ok({})) }) },
  };
  return { client: guardWrites(client as never) as unknown as typeof client, calls };
}

describe("preview write guard", () => {
  beforeEach(() => {
    previewing = false;
    practicing = false;
  });

  it("passes everything through when not previewing", async () => {
    const { client, calls } = fakeClient();
    await client.from("golfers").insert();
    await client.from("golfers").update().eq();
    await client.rpc("reset");
    await client.storage.from("avatars").upload();
    expect(calls).toEqual(["insert golfers", "update golfers", "rpc reset", "upload avatars"]);
  });

  it("blocks writes but not reads while previewing", async () => {
    previewing = true;
    const { client, calls } = fakeClient();
    expect((await client.from("golfers").select().eq()).data).toEqual(["golfers"]);
    expect((await client.from("golfers").insert()).error?.message).toBe("blocked");
    expect((await client.from("golfers").update().eq()).error?.message).toBe("blocked");
    expect((await client.rpc("reset")).error?.message).toBe("blocked");
    expect((await client.storage.from("avatars").upload()).error?.message).toBe("blocked");
    expect(calls).toEqual([]);
  });

  it("only blocks club-wide writes while practicing", async () => {
    practicing = true;
    const { client, calls } = fakeClient();
    expect((await client.from("golfers").update().eq()).error?.message).toMatch(/practice mode/);
    expect((await client.storage.from("avatars").upload()).error?.message).toMatch(/practice mode/);
    await client.from("hole_scores").insert();
    await client.rpc("reset");
    expect(calls).toEqual(["insert hole_scores", "rpc reset"]);
  });
});
