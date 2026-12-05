import { NextResponse, type NextRequest } from "next/server";
import { backendFetch, problemCode } from "./backend";
import {
  clearSessionCookie,
  clientIpOf,
  crossOriginResponse,
  disabledResponse,
  readBodyCapped,
  sameOrigin,
  sessionOf,
  setSessionCookie,
  webError,
} from "./http";
import { refreshSession } from "./refresh";
import type { Session } from "./session";

/**
 * Same-origin door to the backend for the browser (docs/WEB-W1.md, D11): `/api/v1/<path>` here is
 * `/api/v1/<path>` on the backend, with the session's access token added. The browser never holds
 * a token, so it can't call the backend directly for anything signed-in.
 *
 * Refused (finding 7): `admin/**` (its own cookie and site) and `auth/**` (the web's own OTP routes
 * handle sign-in; refresh/logout are server-side). Incoming cookies and Authorization are dropped.
 */
export const MAX_BODY_BYTES = 1_000_000;

const BLOCKED_ROOTS = new Set(["admin", "auth"]);
const FORWARD_REQUEST_HEADERS = ["accept", "content-type", "if-none-match", "last-event-id"];
const FORWARD_RESPONSE_HEADERS = ["content-type", "etag", "cache-control", "retry-after", "location"];

export function isAllowedPath(segments: string[]): boolean {
  if (segments.length === 0) return false;
  if (BLOCKED_ROOTS.has(segments[0].toLowerCase())) return false;
  return segments.every((s) => s !== "" && s !== "." && s !== ".." && !s.includes("/") && !s.includes("\\"));
}

export async function proxyToBackend(request: NextRequest, segments: string[]): Promise<NextResponse> {
  const disabled = disabledResponse();
  if (disabled) return disabled;
  if (!sameOrigin(request)) return crossOriginResponse();
  if (!isAllowedPath(segments)) return webError(404, "NOT_FOUND");

  const method = request.method.toUpperCase();
  let body: Uint8Array<ArrayBuffer> | undefined;
  if (method !== "GET" && method !== "HEAD") {
    const read = await readBodyCapped(request, MAX_BODY_BYTES);
    if (read === "too-large") return webError(413, "PAYLOAD_TOO_LARGE");
    body = read ?? undefined;
  }

  const path = `/api/v1/${segments.map(encodeURIComponent).join("/")}${request.nextUrl.search}`;
  const headers = new Headers();
  for (const name of FORWARD_REQUEST_HEADERS) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  const clientIp = clientIpOf(request);

  const call = (session: Session | null) =>
    backendFetch(path, { clientIp, accessToken: session?.at }, { method, headers, body });

  let session = await sessionOf(request);
  let refreshed: Session | null = null;
  let response: Response;
  try {
    response = await call(session);
    // proxy.ts refreshes before the expiry; this covers a token that expired in between.
    if (response.status === 401 && session) {
      const result = await refreshSession(session.rt, { clientIp });
      if (result.kind === "ok") {
        session = refreshed = result.session;
        response = await call(session);
      } else if (result.kind === "suspended") {
        return ended("ACCOUNT_SUSPENDED", 403);
      } else if (result.kind === "ended") {
        return ended("SESSION_ENDED", 401);
      }
    }
  } catch {
    return webError(502, "BACKEND_UNREACHABLE");
  }

  if (response.status === 401 && session) return ended("SESSION_ENDED", 401);
  if (response.status === 403 && session) {
    const { code } = await problemCode(response);
    if (code === "ACCOUNT_SUSPENDED") return ended("ACCOUNT_SUSPENDED", 403);
  }

  const outHeaders = new Headers();
  for (const name of FORWARD_RESPONSE_HEADERS) {
    const value = response.headers.get(name);
    if (value) outHeaders.set(name, value);
  }
  if (!outHeaders.has("cache-control")) outHeaders.set("cache-control", "no-store");

  // A profile save changes whether the profile is complete; the cookie remembers that for proxy.ts
  // (profile setup vs the tabs), so keep it in step (docs/WEB-W2.md).
  if (session && response.ok && method === "PUT" && isOwnProfile(segments)) {
    const text = await response.text();
    const out = new NextResponse(text, { status: response.status, headers: outHeaders });
    const complete = profileCompleteOf(text);
    if (complete !== null && complete !== session.pc) refreshed = { ...session, pc: complete };
    if (refreshed) await setSessionCookie(out, refreshed);
    return out;
  }

  const out = new NextResponse(response.body, { status: response.status, headers: outHeaders });
  if (refreshed) await setSessionCookie(out, refreshed);
  return out;
}

function isOwnProfile(segments: string[]): boolean {
  return segments.length === 2 && segments[0] === "profiles" && segments[1] === "me";
}

function profileCompleteOf(body: string): boolean | null {
  try {
    const value = JSON.parse(body) as { profileComplete?: unknown };
    return typeof value.profileComplete === "boolean" ? value.profileComplete : null;
  } catch {
    return null;
  }
}

function ended(code: "SESSION_ENDED" | "ACCOUNT_SUSPENDED", status: number): NextResponse {
  const response = webError(status, code);
  clearSessionCookie(response);
  return response;
}
