import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { supabaseForRequest } from "@/lib/supabase/server";

/** Magic-link landing: exchanges the emailed token for a session, then goes home. */
export async function GET(request: NextRequest) {
  const tokenHash = request.nextUrl.searchParams.get("token_hash");
  const type = (request.nextUrl.searchParams.get("type") ?? "email") as EmailOtpType;
  const response = NextResponse.redirect(new URL("/", request.url));
  if (tokenHash) {
    const supabase = supabaseForRequest(request, () => response);
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    if (!error) return response;
  }
  return NextResponse.redirect(new URL("/login?error=link", request.url));
}
