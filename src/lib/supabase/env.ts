export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
/** False in local demo mode (no keys): auth is skipped and pages show demo data. */
export const SUPABASE_ENABLED = Boolean(SUPABASE_URL && SUPABASE_KEY);
