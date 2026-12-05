import { serverFetch } from "@/lib/api";
import { bffSecret } from "./config";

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
 * The visitor's IP as Railway's edge reports it (X-Real-IP, which the edge sets itself), else the
 * first X-Forwarded-For hop. `null` locally when neither is present.
 */
export function clientIpFrom(headers: Headers): string | null {
  const real = headers.get("x-real-ip")?.trim();
  if (real) return real;
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || null;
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
