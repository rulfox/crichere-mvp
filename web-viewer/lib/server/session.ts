import { EncryptJWT, jwtDecrypt } from "jose";
import { sessionSecret } from "./config";

/**
 * The signed-in session lives only in this cookie (docs/WEB-W1.md D11). It holds the backend's
 * access and refresh tokens, encrypted (A256GCM) so page scripts, extensions reading cookies and
 * logs never see a usable token. HttpOnly + Secure + SameSite=Lax; `__Host-` pins it to this host
 * and path `/`.
 */
export const SESSION_COOKIE = "__Host-crichere_session";

/** Matches the backend refresh token's 30 days; each refresh re-issues the cookie. */
export const SESSION_MAX_AGE_SECONDS = 30 * 24 * 60 * 60;

export type Session = {
  /** Backend user id. */
  uid: string;
  /** Access JWT (15 minutes). */
  at: string;
  /** Access token expiry, epoch milliseconds. */
  atExp: number;
  /** Opaque rotating refresh token (30 days). */
  rt: string;
  /** profileComplete from the last sign-in or refresh. */
  pc: boolean;
};

/** Refresh this long before the access token runs out, so a request never races its expiry. */
export const REFRESH_MARGIN_MS = 60_000;

let cachedKey: { secret: string; key: Uint8Array } | null = null;

async function key(): Promise<Uint8Array> {
  const secret = sessionSecret();
  if (cachedKey?.secret === secret) return cachedKey.key;
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret));
  cachedKey = { secret, key: new Uint8Array(digest) };
  return cachedKey.key;
}

export async function sealSession(session: Session): Promise<string> {
  return new EncryptJWT({ ...session })
    .setProtectedHeader({ alg: "dir", enc: "A256GCM" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE_SECONDS}s`)
    .encrypt(await key());
}

/** `null` for a missing, tampered, expired or malformed cookie: the caller treats it as signed out. */
export async function openSession(value: string | undefined | null): Promise<Session | null> {
  if (!value) return null;
  try {
    const { payload } = await jwtDecrypt(value, await key());
    const { uid, at, atExp, rt, pc } = payload as Record<string, unknown>;
    if (typeof uid !== "string" || typeof at !== "string" || typeof rt !== "string") return null;
    if (typeof atExp !== "number" || typeof pc !== "boolean") return null;
    return { uid, at, atExp, rt, pc };
  } catch {
    return null;
  }
}

export function needsRefresh(session: Session, now = Date.now()): boolean {
  return session.atExp - now < REFRESH_MARGIN_MS;
}

export const SESSION_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: "lax" as const,
  path: "/",
  maxAge: SESSION_MAX_AGE_SECONDS,
};

/** The backend AuthResponse (sign-in and refresh) as a session. */
export function sessionFromAuth(body: {
  userId?: string;
  accessToken?: string;
  accessTokenExpiresAt?: string;
  refreshToken?: string;
  profileComplete?: boolean;
}): Session | null {
  const atExp = body.accessTokenExpiresAt ? Date.parse(body.accessTokenExpiresAt) : NaN;
  if (!body.userId || !body.accessToken || !body.refreshToken || Number.isNaN(atExp)) return null;
  return { uid: body.userId, at: body.accessToken, atExp, rt: body.refreshToken, pc: body.profileComplete === true };
}
