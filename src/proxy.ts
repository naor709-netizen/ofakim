import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

/**
 * Next 16 renamed `middleware` to `proxy`. Two jobs here:
 *
 * 1. Refresh the Supabase session on every request and write the rotated
 *    cookies back — without this, sessions expire mid-use at random.
 * 2. Bounce anonymous visitors off the staff routes before any of that
 *    page renders. Role and department are checked again in the page's
 *    server component, and enforced for real by RLS in Postgres.
 */
const STAFF_ROUTES = ["/education", "/youth", "/admin"];

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return response;

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cookiesToSet, headers) => {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options)
        );
        // Responses that set auth cookies must never be cached by a CDN,
        // or one visitor's token gets served to the next one.
        Object.entries(headers ?? {}).forEach(([k, v]) =>
          response.headers.set(k, v)
        );
      },
    },
  });

  const { data: { user } } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;
  const isStaffRoute = STAFF_ROUTES.some(
    (r) => path === r || path.startsWith(`${r}/`)
  );

  if (isStaffRoute && !user) {
    const login = request.nextUrl.clone();
    login.pathname = "/login";
    login.search = `?next=${encodeURIComponent(path)}`;
    return NextResponse.redirect(login);
  }

  return response;
}

export const config = {
  matcher: [
    // Everything except static assets and image files — the session still
    // needs refreshing on public pages, just not on a favicon.
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
