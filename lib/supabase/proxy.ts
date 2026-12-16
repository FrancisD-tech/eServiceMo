import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";


const PUBLIC_EXACT = ["/"];
const PUBLIC_PREFIXES = ["/login", "/register", "/forgot-password", "/auth", "/api/auth", "/api/locations"];

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers?: Record<string, string>) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
          Object.entries(headers ?? {}).forEach(([key, value]) =>
            supabaseResponse.headers.set(key, value)
          );
        },
      },
    }
  );

  // Do not put code between createServerClient and getClaims().
  const { data } = await supabase.auth.getClaims();
  const user = data?.claims;

  const path = request.nextUrl.pathname;
    const isPublic =
    PUBLIC_EXACT.includes(path) ||
    PUBLIC_PREFIXES.some((p) => path.startsWith(p));
  if (!user && !isPublic) {
    const url = request.nextUrl.clone();
        url.pathname = "/login";
        // Remember where they were going, so login can send them back there.
        url.search = "";
        url.searchParams.set("next", path + request.nextUrl.search);
        return NextResponse.redirect(url);
    }

  return supabaseResponse;
}