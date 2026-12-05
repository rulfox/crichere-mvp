import { NextRequest } from "next/server";
import { sealSession, SESSION_COOKIE, type Session } from "@/lib/server/session";

export const ORIGIN = "http://localhost:3000";

export function session(overrides: Partial<Session> = {}): Session {
  return { uid: "u-1", at: "access-1", atExp: Date.now() + 10 * 60_000, rt: "refresh-1", pc: true, ...overrides };
}

export async function request(
  path: string,
  init: { method?: string; body?: unknown; origin?: string | null; session?: Session | null; headers?: Record<string, string> } = {},
): Promise<NextRequest> {
  const headers = new Headers(init.headers);
  const method = init.method ?? "GET";
  if (init.origin !== null && method !== "GET") headers.set("origin", init.origin ?? ORIGIN);
  if (init.session) headers.set("cookie", `${SESSION_COOKIE}=${await sealSession(init.session)}`);
  let body: string | undefined;
  if (init.body !== undefined) {
    body = JSON.stringify(init.body);
    headers.set("content-type", "application/json");
  }
  return new NextRequest(`${ORIGIN}${path}`, { method, headers, body });
}

export function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

export const authBody = {
  userId: "u-1",
  accessToken: "access-2",
  accessTokenExpiresAt: "2030-01-01T00:00:00Z",
  refreshToken: "refresh-2",
  profileComplete: true,
  accountRestored: false,
};

/** The Set-Cookie value for the session cookie, or undefined. */
export function sessionSetCookie(response: Response): string | undefined {
  return response.headers.getSetCookie().find((c) => c.startsWith(`${SESSION_COOKIE}=`));
}
