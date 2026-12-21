import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { editableTrips, practiceFetch, practiceKey } from "./practice";

let on = false;
const sent = vi.fn<typeof fetch>(async () => new Response("ok"));

beforeEach(() => {
  on = false;
  sent.mockClear();
  vi.stubGlobal("window", {});
  vi.stubGlobal("localStorage", { getItem: () => (on ? "1" : null) });
  vi.stubGlobal("fetch", sent);
});
afterEach(() => vi.unstubAllGlobals());

const header = () => new Headers(sent.mock.calls[0][1]?.headers).get("x-practice");

describe("practice mode requests", () => {
  it("marks database requests only while practicing, keeping their own headers", async () => {
    await practiceFetch("https://x.supabase.co/rest/v1/trips", { headers: { apikey: "k" } });
    expect(header()).toBeNull();
    sent.mockClear();
    on = true;
    await practiceFetch("https://x.supabase.co/rest/v1/trips", { headers: { apikey: "k" } });
    expect(header()).toBe("1");
    expect(new Headers(sent.mock.calls[0][1]?.headers).get("apikey")).toBe("k");
  });

  it("leaves sign-in and storage requests alone", async () => {
    on = true;
    await practiceFetch("https://x.supabase.co/auth/v1/user", { headers: {} });
    expect(header()).toBeNull();
  });

  it("keeps on-device data and editable trips apart", () => {
    const trips = [{ is_practice: true }, { is_practice: false }, {}];
    expect(practiceKey("scores")).toBe("scores");
    expect(editableTrips(trips)).toHaveLength(3);
    on = true;
    expect(practiceKey("scores")).toBe("scores:practice");
    expect(editableTrips(trips)).toEqual([{ is_practice: true }]);
  });
});
