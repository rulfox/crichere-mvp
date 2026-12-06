import { cookies, headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { leaguePath, signInPath, toDetailLeague, viewerOf, type DetailLeague } from "@/lib/league-detail";
import { backendFetch, clientIpFrom } from "@/lib/server/backend";
import { openSession, SESSION_COOKIE } from "@/lib/server/session";

export type OrganizerLoad =
  | { kind: "ok"; raw: Record<string, unknown>; league: DetailLeague; me: string }
  | { kind: "failed" };

/**
 * The league for an organizer-only page (edit, auction settings, co-organizers), loaded with the
 * person's session. Signed out → sign in and back; 404 → not found; anyone but the organizer or a
 * co-organizer, and (unless `allowCompleted`) a completed league → the league page.
 */
export async function loadOrganizerLeague(id: string, self: string, allowCompleted = false): Promise<OrganizerLoad> {
  const session = await openSession((await cookies()).get(SESSION_COOKIE)?.value);
  if (!session) redirect(signInPath(self));
  let status = 0;
  let raw: Record<string, unknown> | null = null;
  try {
    const r = await backendFetch(`/api/v1/leagues/${encodeURIComponent(id)}`, {
      clientIp: clientIpFrom(await headers()),
      accessToken: session.at,
    });
    status = r.status;
    if (r.ok) raw = (await r.json()) as Record<string, unknown>;
  } catch {
    status = 0;
  }
  if (status === 404) notFound();
  if (!raw) return { kind: "failed" };
  const league = toDetailLeague(raw);
  if (!viewerOf(league, session.uid).isOrganizer || (!allowCompleted && league.status === "COMPLETED")) redirect(leaguePath(id));
  return { kind: "ok", raw, league, me: session.uid };
}

/** Only `keys` of the league go to the browser (not rosters or payment links). */
export function pick<T>(raw: Record<string, unknown>, keys: readonly string[]): T {
  return Object.fromEntries(keys.filter((k) => k in raw).map((k) => [k, raw[k]])) as T;
}
