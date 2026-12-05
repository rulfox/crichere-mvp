import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import { notFound } from "next/navigation";
import { AuctionRoom } from "@/components/app/AuctionRoom";
import { LiveAuction } from "@/components/LiveAuction";
import { WebAppFrame } from "@/components/app/WebAppFrame";
import { fetchLeague } from "@/lib/api";
import type { RoomLeague } from "@/lib/auction-room";
import { toDetailLeague, viewerOf } from "@/lib/league-detail";
import { leagueMetadata } from "@/lib/league-metadata";
import { backendFetch, clientIpFrom } from "@/lib/server/backend";
import { webAppEnabled } from "@/lib/server/config";
import { openSession, SESSION_COOKIE } from "@/lib/server/session";

type Props = {
  params: Promise<{ id: string }>;
};

/** Same share tags as league detail; the canonical URL stays `/leagues/<id>`. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return leagueMetadata((await params).id);
}

export const dynamic = "force-dynamic";

/** The room's league: only what bidding and the controls read goes to the browser. */
function roomLeague(raw: Record<string, unknown>, id: string): RoomLeague {
  const n = (v: unknown) => (typeof v === "number" ? v : null);
  const franchises = Array.isArray(raw.franchises) ? (raw.franchises as Record<string, unknown>[]) : [];
  const ranges = Array.isArray(raw.auctionBidRanges) ? (raw.auctionBidRanges as { upTo: number; step: number }[]) : [];
  return {
    id,
    name: typeof raw.name === "string" ? raw.name : "",
    auctionBasePrice: n(raw.auctionBasePrice),
    auctionBidIncrement: n(raw.auctionBidIncrement),
    auctionBidRanges: ranges.map((r) => ({ upTo: Number(r.upTo), step: Number(r.step) })),
    auctionPurse: n(raw.auctionPurse),
    auctionSquadMin: n(raw.auctionSquadMin),
    auctionSquadMax: n(raw.auctionSquadMax),
    franchises: franchises.map((f) => ({ id: String(f.id ?? ""), name: String(f.name ?? ""), ownerUserId: typeof f.ownerUserId === "string" ? f.ownerUserId : null })),
  };
}

/**
 * `/leagues/<id>/auction` (WEB-W3 D18, WEB-W5 D29): signed in as the organizer, a co-organizer or a
 * franchise owner, the live room (bid dock, organizer controls); everyone else the public viewer.
 */
export default async function LeagueAuctionPage({ params }: Props) {
  const { id } = await params;

  if (webAppEnabled()) {
    const session = await openSession((await cookies()).get(SESSION_COOKIE)?.value);
    if (session) {
      try {
        const r = await backendFetch(`/api/v1/leagues/${encodeURIComponent(id)}`, { clientIp: clientIpFrom(await headers()), accessToken: session.at });
        if (r.status === 404) notFound();
        if (r.ok) {
          const raw = (await r.json()) as Record<string, unknown>;
          const viewer = viewerOf(toDetailLeague(raw), session.uid);
          if (viewer.isOrganizer || viewer.myFranchise) {
            return (
              <WebAppFrame>
                <AuctionRoom league={roomLeague(raw, id)} isOrganizer={viewer.isOrganizer} myFranchiseId={viewer.myFranchise?.id ?? null} />
              </WebAppFrame>
            );
          }
        }
      } catch (e) {
        if ((e as { digest?: string }).digest) throw e;
        // Fall through to the public viewer.
      }
    }
  }

  const league = await fetchLeague(id);
  if (!league) notFound();
  return <LiveAuction league={league} />;
}
