import { createServerClient } from "@supabase/ssr";
import type { NextRequest, NextResponse } from "next/server";
import { SUPABASE_KEY, SUPABASE_URL } from "./env";

/** Supabase client bound to a request/response pair (used by the proxy and route handlers). */
export function supabaseForRequest(request: NextRequest, getResponse: () => NextResponse) {
  return createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cookies) => {
        cookies.forEach(({ name, value }) => request.cookies.set(name, value));
        const response = getResponse();
        cookies.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
}
