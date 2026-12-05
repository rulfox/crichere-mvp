import { NextResponse, type NextRequest } from "next/server";
import { clientIpFrom } from "./backend";
import { siteOrigin, webAppEnabled } from "./config";
import { openSession, sealSession, SESSION_COOKIE, SESSION_COOKIE_OPTIONS, type Session } from "./session";

/** Error body the web app's own routes send to the browser. Never contains tokens. */
export type WebError = { code: string; detail?: string; [extra: string]: unknown };

export function webError(status: number, code: string, extra: Omit<WebError, "code"> = {}): NextResponse {
  return NextResponse.json({ code, ...extra }, { status, headers: { "Cache-Control": "no-store" } });
}

/** 404 for every web-app route while WEB_APP_ENABLED is off. */
export function disabledResponse(): NextResponse | null {
  return webAppEnabled() ? null : new NextResponse(null, { status: 404 });
}

/**
 * CSRF guard for anything that changes state (docs/WEB-W1.md finding 5). Browsers always send
 * Origin on cross-site POST/PUT/PATCH/DELETE; it must be this site. SameSite=Lax already keeps the
 * cookie off cross-site POSTs; this also stops same-site siblings and old browsers.
 */
export function sameOrigin(request: NextRequest): boolean {
  const method = request.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") return true;
  const origin = request.headers.get("origin");
  if (!origin) return false;
  return origin === request.nextUrl.origin || origin === siteOrigin();
}

export function crossOriginResponse(): NextResponse {
  return webError(403, "CROSS_ORIGIN");
}

export async function sessionOf(request: NextRequest): Promise<Session | null> {
  return openSession(request.cookies.get(SESSION_COOKIE)?.value);
}

export function clientIpOf(request: NextRequest): string | null {
  return clientIpFrom(request.headers);
}

export async function setSessionCookie(response: NextResponse, session: Session): Promise<void> {
  response.cookies.set(SESSION_COOKIE, await sealSession(session), SESSION_COOKIE_OPTIONS);
}

export function clearSessionCookie(response: NextResponse): void {
  response.cookies.set(SESSION_COOKIE, "", { ...SESSION_COOKIE_OPTIONS, maxAge: 0 });
}

/** Reads a small JSON body; null when missing, too big or not an object. */
export async function readJson(request: NextRequest, maxBytes = 4096): Promise<Record<string, unknown> | null> {
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > maxBytes) return null;
  try {
    const text = await request.text();
    if (text.length > maxBytes) return null;
    const value = JSON.parse(text);
    return value && typeof value === "object" && !Array.isArray(value) ? value : null;
  } catch {
    return null;
  }
}
