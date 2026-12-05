import type { Metadata } from "next";
import { fetchLeague } from "@/lib/api";
import { SITE_NAME, leagueShareDescription } from "@/lib/seo";

/**
 * Link-preview tags for a shared league (docs/PHASE13.md), on league detail and the live auction
 * (WEB-W3 D18). The image is not set here: the colocated `opengraph-image.tsx` renders the league's
 * own card, and file-based metadata adds og:image (with width/height) on top of whatever this returns.
 */
export async function leagueMetadata(id: string): Promise<Metadata> {
  const league = await fetchLeague(id);
  if (!league) return {};

  const name = league.name.trim();
  const description = leagueShareDescription(league);
  const path = `/leagues/${league.id}`;

  return {
    title: name,
    description,
    alternates: { canonical: path },
    openGraph: {
      siteName: SITE_NAME,
      type: "website",
      url: path,
      title: name,
      description,
    },
    twitter: {
      card: "summary_large_image",
      title: name,
      description,
    },
  };
}
