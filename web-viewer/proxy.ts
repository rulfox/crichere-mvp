import { NextResponse, type NextRequest } from "next/server";
import { clientIpFrom } from "@/lib/server/backend";
import { webAppEnabled } from "@/lib/server/config";
import { refreshSession } from "@/lib/server/refresh";
import { needsRefresh, openSession, sealSession, SESSION_COOKIE, SESSION_COOKIE_OPTIONS, type Session } from "@/lib/server/session";
import { safeNext } from "@/lib/next-path";

/**
 * Runs before every page and web-app API route (docs/WEB-W1.md):
 * - refreshes the session cookie when the access token is about to run out. Server components
 *   can't set cookies (finding 3), so this is the one place a page load refreshes;
 * - sends signed-out visitors of app pages to Sign in, and signed-in ones away from it and from
 *   the landing page.
 * While WEB_APP_ENABLED is off it does nothing; the pages and routes answer 404 themselves.
 */

/**
 * Join, claim and edit need a session, as does create (`/leagues/new`, WEB-W4); `/leagues/<id>`
 * and its `/auction` stay public (WEB-W3 D18).
 */
const JOIN_OR_CLAIM = /^\/leagues\/[^/]+\/(join|claim|edit|auction-settings|co-organizers)$/;

/** Pages that need a session. `/leagues` is exact; under it only join and claim do. */
function isProtected(path: string): boolean {
  return (
    path === "/leagues" ||
    path === "/leagues/new" ||
    JOIN_OR_CLAIM.test(path) ||
    path === "/my-leagues" ||
    path.startsWith("/my-leagues/") ||
    path === "/profile" ||
    path.startsWith("/profile/")
  );
}

export async function proxy(request: NextRequest) {
  if (!webAppEnabled()) return NextResponse.next();

  const path = request.nextUrl.pathname;
  // Sign-in and sign-out routes manage the cookie themselves.
  if (path.startsWith("/api/auth/otp") || path === "/api/auth/logout") return NextResponse.next();

  const cookie = request.cookies.get(SESSION_COOKIE)?.value;
  let session: Session | null = await openSession(cookie);
  let newCookie: string | null = null;
  let dropCookie = cookie !== undefined && session === null;

  if (session && needsRefresh(session)) {
    const result = await refreshSession(session.rt, { clientIp: clientIpFrom(request.headers) });
    if (result.kind === "ok") {
      session = result.session;
      newCookie = await sealSession(session);
    } else if (result.kind === "ended" || result.kind === "suspended") {
      session = null;
      dropCookie = true;
      if (result.kind === "suspended" && !path.startsWith("/api/")) {
        return finish(NextResponse.redirect(new URL("/suspended", request.url)), null, true);
      }
    }
    // "unavailable": keep the old cookie; the page shows its own error if the backend is down.
  }

  const isPage = !path.startsWith("/api/");
  if (isPage) {
    if (!session && isProtected(path)) {
      const url = new URL("/sign-in", request.url);
      url.searchParams.set("next", path + request.nextUrl.search);
      return finish(NextResponse.redirect(url), null, dropCookie);
    }
    // As in the app, the tabs wait for a complete profile, and setup is only for finishing one.
    if (session && !session.pc && isProtected(path) && path !== "/profile/setup") {
      return finish(NextResponse.redirect(new URL("/profile/setup", request.url)), newCookie, false);
    }
    if (session && session.pc && path === "/profile/setup") {
      return finish(NextResponse.redirect(new URL("/leagues", request.url)), newCookie, false);
    }
    if (session && (path === "/" || path === "/sign-in")) {
      const next = path === "/sign-in" ? safeNext(request.nextUrl.searchParams.get("next")) : null;
      const target = session.pc ? (next ?? "/leagues") : "/profile/setup";
      return finish(NextResponse.redirect(new URL(target, request.url)), newCookie, false);
    }
  }

  // Hand the refreshed cookie to this request's page/route as well as to the browser.
  if (newCookie || dropCookie) {
    if (newCookie) request.cookies.set(SESSION_COOKIE, newCookie);
    else request.cookies.delete(SESSION_COOKIE);
    return finish(NextResponse.next({ request: { headers: request.headers } }), newCookie, dropCookie);
  }
  return NextResponse.next();
}

function finish(response: NextResponse, newCookie: string | null, dropCookie: boolean): NextResponse {
  if (newCookie) response.cookies.set(SESSION_COOKIE, newCookie, SESSION_COOKIE_OPTIONS);
  else if (dropCookie) response.cookies.set(SESSION_COOKIE, "", { ...SESSION_COOKIE_OPTIONS, maxAge: 0 });
  return response;
}

export const config = {
  matcher: [
    "/",
    "/sign-in",
    "/leagues",
    // League detail reads the session (refreshed here first); join and claim need one.
    "/leagues/:id",
    "/leagues/:id/join",
    "/leagues/:id/claim",
    "/leagues/:id/edit",
    "/leagues/:id/auction-settings",
    "/leagues/:id/co-organizers",
    // The auction stays public; signed in, the session decides the bidder / organizer layout (WEB-W5 D29).
    "/leagues/:id/auction",
    "/my-leagues/:path*",
    "/profile/:path*",
    "/suspended",
    "/api/auth/:path*",
    "/api/v1/:path*",
  ],
};
