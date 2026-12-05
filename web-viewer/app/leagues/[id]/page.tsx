import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import { notFound } from "next/navigation";
import { LiveAuction } from "@/components/LiveAuction";
import { LeagueDetail } from "@/components/app/LeagueDetail";
import { WebAppFrame } from "@/components/app/WebAppFrame";
import { fetchLeague, serverFetch } from "@/lib/api";
import { toDetailLeague, withoutPlayers, type DetailLeague } from "@/lib/league-detail";
import { leagueMetadata } from "@/lib/league-metadata";
import { backendFetch, clientIpFrom } from "@/lib/server/backend";
import { webAppEnabled } from "@/lib/server/config";
import { openSession, SESSION_COOKIE } from "@/lib/server/session";

type Props = {
  params: Promise<{ id: string }>;
};

/** Signed in, the page holds that person's membership and payment links: render per request. */
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return leagueMetadata((await params).id);
}

type Loaded = { kind: "ok"; league: DetailLeague } | { kind: "missing" } | { kind: "failed" };

async function load(response: Promise<Response>): Promise<Loaded> {
  try {
    const r = await response;
    if (r.status === 404) return { kind: "missing" };
    if (!r.ok) return { kind: "failed" };
    return { kind: "ok", league: toDetailLeague(await r.json()) };
  } catch {
    return { kind: "failed" };
  }
}

/** Who this person blocked (R9a/R9b decide before the first paint); empty if it can't be read. */
async function blockedIds(response: Promise<Response>): Promise<string[]> {
  try {
    const r = await response;
    if (!r.ok) return [];
    const list = (await r.json()) as { userId?: unknown }[];
    return Array.isArray(list) ? list.map((b) => String(b.userId ?? "")).filter(Boolean) : [];
  } catch {
    return [];
  }
}

/**
 * League detail for everyone (docs/WEB-W3.md D18). Signed out it is rendered here from an
 * anonymous call with player names and photos left out (D19). Signed in, the backend sees the
 * session (membership, the organizer's signed screenshot links) and the browser reloads after each
 * change. With WEB_APP_ENABLED off the link keeps opening the live auction viewer, as before W3.
 */
export default async function LeaguePage({ params }: Props) {
  const { id } = await params;

  if (!webAppEnabled()) {
    const league = await fetchLeague(id);
    if (!league) notFound();
    return <LiveAuction league={league} />;
  }

  const session = await openSession((await cookies()).get(SESSION_COOKIE)?.value);
  const path = `/api/v1/leagues/${encodeURIComponent(id)}`;
  const ctx = session ? { clientIp: clientIpFrom(await headers()), accessToken: session.at } : null;
  const [loaded, blocked] = await Promise.all([
    ctx ? load(backendFetch(path, ctx)) : load(serverFetch(path, { cache: "no-store" })),
    ctx ? blockedIds(backendFetch("/api/v1/blocks", ctx)) : Promise.resolve([]),
  ]);
  if (loaded.kind === "missing") notFound();

  const league = loaded.kind === "ok" ? (session ? loaded.league : withoutPlayers(loaded.league)) : null;
  return (
    <WebAppFrame>
      <LeagueDetail id={id} initial={league} me={session?.uid ?? null} initialBlocked={blocked} />
    </WebAppFrame>
  );
}
