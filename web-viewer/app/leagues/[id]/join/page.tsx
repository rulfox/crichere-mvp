import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { JoinLeague } from "@/components/app/JoinLeague";
import { WebAppFrame } from "@/components/app/WebAppFrame";
import { signInPath } from "@/lib/league-detail";
import { webAppEnabled } from "@/lib/server/config";
import { openSession, SESSION_COOKIE } from "@/lib/server/session";

export const metadata: Metadata = { title: "Join as player", robots: { index: false } };
export const dynamic = "force-dynamic";

/** Join as player (docs/WEB-W3.md). proxy.ts already sends signed-out visitors to sign in. */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  if (!webAppEnabled()) notFound();
  const { id } = await params;
  const session = await openSession((await cookies()).get(SESSION_COOKIE)?.value);
  if (!session) redirect(signInPath(`/leagues/${encodeURIComponent(id)}/join`));
  return (
    <WebAppFrame>
      <JoinLeague id={id} me={session.uid} />
    </WebAppFrame>
  );
}
