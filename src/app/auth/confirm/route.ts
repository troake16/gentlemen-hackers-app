import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { supabaseForRequest } from "@/lib/supabase/server";

/**
 * Email link landing. Handles both link styles Supabase can send:
 * - `?code=` (default template, PKCE): must open in the same browser that asked for it.
 * - `?token_hash=&type=` (custom template): works in any browser.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const code = params.get("code");
  const tokenHash = params.get("token_hash");
  const type = (params.get("type") ?? "email") as EmailOtpType;

  const response = NextResponse.redirect(new URL("/", request.url));
  const supabase = supabaseForRequest(request, () => response);

  let ok = false;
  if (code) ok = !(await supabase.auth.exchangeCodeForSession(code)).error;
  else if (tokenHash) ok = !(await supabase.auth.verifyOtp({ token_hash: tokenHash, type })).error;

  return ok ? response : NextResponse.redirect(new URL("/login?error=link", request.url));
}
