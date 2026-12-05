import { serverFetch } from "@/lib/api";
import { bffSecret, isProduction } from "./config";

/**
 * A call from this server to the backend on behalf of one browser (docs/WEB-W1.md). Adds the
 * caller's IP with the shared key, so the backend's per-IP limits (OTP send, verify) count each
 * visitor separately instead of all web users as one (backend WebClientIp.kt).
 */
export type CallContext = {
  clientIp: string | null;
  accessToken?: string | null;
};

export function backendHeaders(ctx: CallContext, extra?: HeadersInit): Headers {
  const headers = new Headers(extra);
  const secret = bffSecret();
  if (secret && ctx.clientIp) {
    headers.set("X-Crichere-Web-Key", secret);
    headers.set("X-Crichere-Client-Ip", ctx.clientIp);
  }
  if (ctx.accessToken) headers.set("Authorization", `Bearer ${ctx.accessToken}`);
  return headers;
}

export function backendFetch(path: string, ctx: CallContext, init: RequestInit = {}): Promise<Response> {
  return serverFetch(path, { ...init, cache: "no-store", headers: backendHeaders(ctx, init.headers) });
}

export async function backendJson(path: string, ctx: CallContext, body: unknown): Promise<Response> {
  return backendFetch(path, ctx, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(body),
  });
}

/**
 * The visitor's IP as Railway's edge reports it. In production only X-Real-IP counts: the edge sets
 * it itself and overwrites what a client sends (verified, docs/PHASE20.md), while the left-most
 * X-Forwarded-For hop is whatever the client wrote. Outside production (local, e2e) there is no
 * edge, so the X-Forwarded-For hop Next adds is used. Anything that isn't an IP literal is dropped,
 * and `null` means the backend falls back to the connection address.
 */
export function clientIpFrom(headers: Headers): string | null {
  const real = headers.get("x-real-ip")?.trim();
  if (real) return isIpLiteral(real) ? real : null;
  if (isProduction()) return null;
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded && isIpLiteral(forwarded) ? forwarded : null;
}

const IPV4 = /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;
const IPV6 = /^[0-9A-Fa-f:.]{2,45}$/;

/** Same text-only check as the backend's WebClientIpFilter.isIpLiteral. */
export function isIpLiteral(value: string): boolean {
  if (IPV4.test(value)) return true;
  const colons = value.split(":").length - 1;
  return value.includes(":") && IPV6.test(value) && colons >= 2 && colons <= 7;
}

/** `code` from an application/problem+json body, or null. */
export async function problemCode(response: Response): Promise<{ code: string | null; body: Record<string, unknown> | null }> {
  try {
    const body = (await response.clone().json()) as Record<string, unknown>;
    return { code: typeof body.code === "string" ? body.code : null, body };
  } catch {
    return { code: null, body: null };
  }
}
