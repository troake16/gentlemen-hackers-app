import { beforeEach, describe, expect, it, vi } from "vitest";

let previewing = false;
vi.mock("@/lib/view-as", () => ({ isPreviewing: () => previewing, PREVIEW_BLOCKED: "blocked" }));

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
});
