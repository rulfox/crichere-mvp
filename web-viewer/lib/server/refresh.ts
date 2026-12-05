import { backendJson, problemCode, type CallContext } from "./backend";
import { sessionFromAuth, type Session } from "./session";

/**
 * Single-flight refresh (docs/WEB-W1.md finding 2).
 *
 * The backend rotates the refresh token on every use and treats a reused old token as theft
 * (revokes every session of that user), except within 60 seconds when the new token was never
 * used. A page load fires several requests carrying the same old cookie; if each refreshed on its
 * own, the browser could end up keeping a token the backend already replaced, and the next refresh
 * would sign the person out everywhere. So: one backend call per old token, and every request that
 * arrives with that token in the next 60 seconds gets the same answer.
 *
 * Kept on `globalThis` because proxy.ts and the route handlers are separate bundles in the same
 * Node process. Assumes one web server instance (Railway, one replica); with more, a request could
 * land on an instance without the cached answer, which the backend's 60s grace still covers.
 */
export type RefreshResult =
  | { kind: "ok"; session: Session }
  /** Refresh token rejected: signed out. */
  | { kind: "ended" }
  | { kind: "suspended" }
  /** Backend unreachable or failing: keep the cookie, try again later. */
  | { kind: "unavailable" };

const CACHE_MS = 60_000;

type Entry = { promise: Promise<RefreshResult>; settledAt: number | null };

const STORE_KEY = Symbol.for("crichere.refreshSingleFlight");
type Store = Map<string, Entry>;

function store(): Store {
  const g = globalThis as unknown as Record<symbol, Store | undefined>;
  return (g[STORE_KEY] ??= new Map());
}

async function hash(token: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

async function callBackend(refreshToken: string, ctx: CallContext): Promise<RefreshResult> {
  let response: Response;
  try {
    response = await backendJson("/api/v1/auth/refresh", { clientIp: ctx.clientIp }, { refreshToken });
  } catch {
    return { kind: "unavailable" };
  }
  if (response.ok) {
    const session = sessionFromAuth(await response.json());
    return session ? { kind: "ok", session } : { kind: "unavailable" };
  }
  if (response.status === 401 || response.status === 400) return { kind: "ended" };
  if (response.status === 403) {
    const { code } = await problemCode(response);
    return code === "ACCOUNT_SUSPENDED" ? { kind: "suspended" } : { kind: "ended" };
  }
  return { kind: "unavailable" };
}

function prune(map: Store, now: number) {
  for (const [k, entry] of map) {
    if (entry.settledAt !== null && now - entry.settledAt > CACHE_MS) map.delete(k);
  }
}

export async function refreshSession(refreshToken: string, ctx: CallContext, now = () => Date.now()): Promise<RefreshResult> {
  const map = store();
  prune(map, now());
  const k = await hash(refreshToken);
  const existing = map.get(k);
  if (existing) return existing.promise;

  const entry: Entry = { promise: callBackend(refreshToken, ctx), settledAt: null };
  map.set(k, entry);
  const result = await entry.promise;
  if (result.kind === "unavailable") {
    // Nothing was rotated, so the next request may try again.
    map.delete(k);
  } else {
    entry.settledAt = now();
  }
  return result;
}

/** Tests only. */
export function resetRefreshCache() {
  store().clear();
}
