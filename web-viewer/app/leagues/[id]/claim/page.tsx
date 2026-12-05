import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { ClaimFranchise } from "@/components/app/ClaimFranchise";
import { WebAppFrame } from "@/components/app/WebAppFrame";
import { signInPath } from "@/lib/league-detail";
import { webAppEnabled } from "@/lib/server/config";
import { openSession, SESSION_COOKIE } from "@/lib/server/session";

export const metadata: Metadata = { title: "Claim a franchise", robots: { index: false } };
export const dynamic = "force-dynamic";

/** Claim a franchise (docs/WEB-W3.md). proxy.ts already sends signed-out visitors to sign in. */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  if (!webAppEnabled()) notFound();
  const { id } = await params;
  const session = await openSession((await cookies()).get(SESSION_COOKIE)?.value);
  if (!session) redirect(signInPath(`/leagues/${encodeURIComponent(id)}/claim`));
  return (
    <WebAppFrame>
      <ClaimFranchise id={id} me={session.uid} />
    </WebAppFrame>
  );
}
