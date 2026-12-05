import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LeagueForm, LeagueFormFailed, type EditTarget } from "@/components/app/LeagueForm";
import { WebAppFrame } from "@/components/app/WebAppFrame";
import { leaguePath } from "@/lib/league-detail";
import { webAppEnabled } from "@/lib/server/config";
import { loadOrganizerLeague, pick } from "@/lib/server/organizer-league";

export const metadata: Metadata = { title: "Edit league", robots: { index: false } };
export const dynamic = "force-dynamic";

/** Only what the form reads goes to the browser. */
const FORM_KEYS = [
  "name", "description", "logoUrl", "bannerUrl", "logoRemoved", "bannerRemoved", "state", "district", "groundId",
  "groundName", "startsOn", "format", "franchisesRequired", "playersRequired", "franchiseFee", "playerFee",
  "organizerUpiId", "awards",
] as const;

/**
 * Edit league (docs/WEB-W4.md): the organizer or a co-organizer of a league that isn't completed (the
 * app shows "Edit league" only in the organizer menu, which a completed league doesn't have).
 */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  if (!webAppEnabled()) notFound();
  const { id } = await params;
  const load = await loadOrganizerLeague(id, `${leaguePath(id)}/edit`);
  return (
    <WebAppFrame>
      {load.kind === "failed" ? <LeagueFormFailed /> : <LeagueForm edit={{ id, league: pick<EditTarget["league"]>(load.raw, FORM_KEYS) }} />}
    </WebAppFrame>
  );
}
