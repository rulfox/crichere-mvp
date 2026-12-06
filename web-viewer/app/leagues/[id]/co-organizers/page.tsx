import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CoOrganizers } from "@/components/app/CoOrganizers";
import { LeagueFormFailed } from "@/components/app/LeagueForm";
import { WebAppFrame } from "@/components/app/WebAppFrame";
import type { LeagueRole } from "@/lib/client/app-api";
import { leaguePath } from "@/lib/league-detail";
import { webAppEnabled } from "@/lib/server/config";
import { loadOrganizerLeague } from "@/lib/server/organizer-league";

export const metadata: Metadata = { title: "Manage co-organizers", robots: { index: false } };
export const dynamic = "force-dynamic";

/** Manage co-organizers (docs/WEB-W5.md): the organizer or a co-organizer (who may remove themselves). */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  if (!webAppEnabled()) notFound();
  const { id } = await params;
  const load = await loadOrganizerLeague(id, `${leaguePath(id)}/co-organizers`);
  if (load.kind === "failed") {
    return (
      <WebAppFrame>
        <LeagueFormFailed />
      </WebAppFrame>
    );
  }
  const raw = load.raw as { name?: string; organizerUserId?: string; coOrganizers?: LeagueRole[] };
  return (
    <WebAppFrame>
      <CoOrganizers
        me={load.me}
        league={{ id, name: raw.name ?? "", organizerUserId: raw.organizerUserId ?? "", coOrganizers: Array.isArray(raw.coOrganizers) ? raw.coOrganizers : [] }}
      />
    </WebAppFrame>
  );
}
