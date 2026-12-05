import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AuctionSettings, type SettingsLeague } from "@/components/app/AuctionSettings";
import { LeagueFormFailed } from "@/components/app/LeagueForm";
import { WebAppFrame } from "@/components/app/WebAppFrame";
import { leaguePath } from "@/lib/league-detail";
import { webAppEnabled } from "@/lib/server/config";
import { loadOrganizerLeague, pick } from "@/lib/server/organizer-league";

export const metadata: Metadata = { title: "Auction settings", robots: { index: false } };
export const dynamic = "force-dynamic";

const KEYS = [
  "id", "name", "auctionStatus", "franchisesRequired", "playersRequired", "auctionBasePrice", "auctionPurse",
  "auctionSquadMin", "auctionSquadMax", "auctionBidIncrement", "auctionBidRanges", "auctionScheduledAt",
] as const;

/** Auction settings (docs/WEB-W5.md): organizer or co-organizer; read-only once the auction started. */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  if (!webAppEnabled()) notFound();
  const { id } = await params;
  const load = await loadOrganizerLeague(id, `${leaguePath(id)}/auction-settings`);
  if (load.kind === "failed") {
    return (
      <WebAppFrame>
        <LeagueFormFailed />
      </WebAppFrame>
    );
  }
  const raw = pick<Partial<SettingsLeague>>(load.raw, KEYS);
  const league: SettingsLeague = {
    id,
    name: raw.name ?? "",
    auctionStatus: raw.auctionStatus ?? "NOT_STARTED",
    franchisesRequired: raw.franchisesRequired ?? null,
    playersRequired: raw.playersRequired ?? null,
    auctionBasePrice: raw.auctionBasePrice ?? null,
    auctionPurse: raw.auctionPurse ?? null,
    auctionSquadMin: raw.auctionSquadMin ?? null,
    auctionSquadMax: raw.auctionSquadMax ?? null,
    auctionBidIncrement: raw.auctionBidIncrement ?? null,
    auctionBidRanges: raw.auctionBidRanges ?? [],
    auctionScheduledAt: raw.auctionScheduledAt ?? null,
  };
  return (
    <WebAppFrame>
      <AuctionSettings league={league} />
    </WebAppFrame>
  );
}
