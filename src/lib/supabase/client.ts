import { createBrowserClient } from "@supabase/ssr";
import { isPracticing, PRACTICE_BLOCKED, practiceFetch, REAL_ONLY_TABLES } from "@/lib/practice";
import { isPreviewing, PREVIEW_BLOCKED } from "@/lib/view-as";
import { SUPABASE_KEY, SUPABASE_URL } from "./env";

type Client = ReturnType<typeof createBrowserClient>;
let client: Client | undefined;

/** Browser Supabase client (singleton). Sessions persist in cookies and refresh automatically. */
export function getSupabase(): Client {
  client ??= guardWrites(createBrowserClient(SUPABASE_URL, SUPABASE_KEY, { global: { fetch: practiceFetch } }));
  return client;
}

const TABLE_WRITES = new Set(["insert", "update", "upsert", "delete"]);
const STORAGE_WRITES = new Set(["upload", "update", "remove", "move", "copy", "uploadToSignedUrl"]);
const blockedResult = (message: string) => ({ data: null, error: { message }, count: null, status: 403, statusText: "Preview" });

/** Why a write to this table or bucket can't go ahead right now, if it can't. */
function blockedReason(target: string): string | null {
  if (isPreviewing()) return PREVIEW_BLOCKED;
  if (isPracticing() && (REAL_ONLY_TABLES.has(target) || target === "avatars")) return PRACTICE_BLOCKED;
  return null;
}

/** A query builder stand-in: every chained call returns itself, awaiting it gives the error. */
function blockedQuery(message: string): unknown {
  const target = () => {};
  const proxy: unknown = new Proxy(target, {
    get: (_t, prop) => {
      if (prop === "then") return (resolve: (v: unknown) => unknown) => resolve(blockedResult(message));
      return () => proxy;
    },
  });
  return proxy;
}

/** Call methods on the real object with the right `this`, swapping in `override` where it returns something. */
function wrap<T extends object>(obj: T, override: (prop: string | symbol) => unknown): T {
  return new Proxy(obj, {
    get(target, prop) {
      const replaced = override(prop);
      if (replaced !== undefined) return replaced;
      const value = Reflect.get(target, prop, target);
      return typeof value === "function" ? value.bind(target) : value;
    },
  });
}

/**
 * While an admin is previewing as another golfer, every write (tables, rpc, storage) fails
 * with a clear message instead of reaching the database. In practice mode the same goes for
 * club-wide data that has no practice copy. Reads and auth are untouched.
 */
export function guardWrites(c: Client): Client {
  return wrap(c, (prop) => {
    if (prop === "from")
      return (table: string) =>
        wrap(c.from(table), (p) => {
          const reason = typeof p === "string" && TABLE_WRITES.has(p) ? blockedReason(table) : null;
          return reason ? () => blockedQuery(reason) : undefined;
        });
    if (prop === "rpc") return (...args: Parameters<Client["rpc"]>) => (isPreviewing() ? blockedQuery(PREVIEW_BLOCKED) : c.rpc(...args));
    if (prop === "storage")
      return wrap(c.storage, (p) =>
        p === "from"
          ? (bucket: string) =>
              wrap(c.storage.from(bucket), (q) => {
                const reason = typeof q === "string" && STORAGE_WRITES.has(q) ? blockedReason(bucket) : null;
                return reason ? async () => blockedResult(reason) : undefined;
              })
          : undefined,
      );
    return undefined;
  });
}
