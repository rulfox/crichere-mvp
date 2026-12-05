import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { LeagueForm, LeagueFormFailed, type EditTarget } from "@/components/app/LeagueForm";
import { WebAppFrame } from "@/components/app/WebAppFrame";
import { leaguePath, signInPath, toDetailLeague, viewerOf } from "@/lib/league-detail";
import { backendFetch, clientIpFrom } from "@/lib/server/backend";
import { webAppEnabled } from "@/lib/server/config";
import { openSession, SESSION_COOKIE } from "@/lib/server/session";

export const metadata: Metadata = { title: "Edit league", robots: { index: false } };
export const dynamic = "force-dynamic";

/**
 * Edit league (docs/WEB-W4.md). Loaded here with the person's session; anyone but the organizer or
 * a co-organizer, and a completed league, goes back to the league page (the app shows "Edit league"
 * only in the organizer menu, which a completed league doesn't have).
 */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  if (!webAppEnabled()) notFound();
  const { id } = await params;
  const self = `${leaguePath(id)}/edit`;
  const session = await openSession((await cookies()).get(SESSION_COOKIE)?.value);
  if (!session) redirect(signInPath(self));

  let status = 0;
  let raw: unknown = null;
  try {
    const r = await backendFetch(`/api/v1/leagues/${encodeURIComponent(id)}`, {
      clientIp: clientIpFrom(await headers()),
      accessToken: session.at,
    });
    status = r.status;
    if (r.ok) raw = await r.json();
  } catch {
    status = 0;
  }
  if (status === 404) notFound();
  const failed = raw === null;

  if (!failed) {
    const league = toDetailLeague(raw);
    if (!viewerOf(league, session.uid).isOrganizer || league.status === "COMPLETED") redirect(leaguePath(id));
  }

  return (
    <WebAppFrame>
      {failed ? <LeagueFormFailed /> : <LeagueForm edit={{ id, league: formFields(raw) }} />}
    </WebAppFrame>
  );
}

/** Only what the form reads goes to the browser (not the rosters or payment links). */
const FORM_KEYS = [
  "name", "description", "logoUrl", "bannerUrl", "logoRemoved", "bannerRemoved", "state", "district", "groundId",
  "groundName", "startsOn", "format", "franchisesRequired", "playersRequired", "franchiseFee", "playerFee",
  "organizerUpiId", "awards",
] as const;

function formFields(raw: unknown): EditTarget["league"] {
  const l = (raw ?? {}) as Record<string, unknown>;
  return Object.fromEntries(FORM_KEYS.filter((k) => k in l).map((k) => [k, l[k]])) as EditTarget["league"];
}
