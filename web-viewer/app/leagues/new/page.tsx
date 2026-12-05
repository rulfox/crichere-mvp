import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { LeagueForm } from "@/components/app/LeagueForm";
import { WebAppFrame } from "@/components/app/WebAppFrame";
import { signInPath } from "@/lib/league-detail";
import { webAppEnabled } from "@/lib/server/config";
import { openSession, SESSION_COOKIE } from "@/lib/server/session";

export const metadata: Metadata = { title: "Create a league", robots: { index: false } };
export const dynamic = "force-dynamic";

/** Create a league (docs/WEB-W4.md). proxy.ts already sends signed-out visitors to sign in. */
export default async function Page() {
  if (!webAppEnabled()) notFound();
  const session = await openSession((await cookies()).get(SESSION_COOKIE)?.value);
  if (!session) redirect(signInPath("/leagues/new"));
  return (
    <WebAppFrame>
      <LeagueForm edit={null} />
    </WebAppFrame>
  );
}
