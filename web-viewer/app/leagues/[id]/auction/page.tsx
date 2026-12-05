import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LiveAuction } from "@/components/LiveAuction";
import { fetchLeague } from "@/lib/api";
import { leagueMetadata } from "@/lib/league-metadata";

type Props = {
  params: Promise<{ id: string }>;
};

/** Same share tags as league detail; the canonical URL stays `/leagues/<id>`. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return leagueMetadata((await params).id);
}

/** The public live auction viewer (docs/PHASE11.md), moved here from `/leagues/<id>` (WEB-W3 D18). */
export default async function LeagueAuctionPage({ params }: Props) {
  const { id } = await params;
  const league = await fetchLeague(id);
  if (!league) notFound();

  return <LiveAuction league={league} />;
}
