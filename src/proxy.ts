import { NextResponse, type NextRequest } from "next/server";
import { SUPABASE_ENABLED } from "@/lib/supabase/env";
import { supabaseForRequest } from "@/lib/supabase/server";

const PUBLIC_PATHS = ["/login", "/auth"];

/**
 * Keeps the Supabase session fresh on every navigation and sends signed-out
 * visitors to /login. Real authorization is enforced by row level security.
 */
export async function proxy(request: NextRequest) {
  if (!SUPABASE_ENABLED) return NextResponse.next();

  let response = NextResponse.next({ request });
  const supabase = supabaseForRequest(request, () => {
    response = NextResponse.next({ request });
    return response;
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const isPublic = PUBLIC_PATHS.some((p) => request.nextUrl.pathname.startsWith(p));
  if (!user && !isPublic) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|manifest.webmanifest|icon|apple-touch-icon|brand/|.*\\.(?:png|jpg|svg|ico|webp)$).*)"],
};
