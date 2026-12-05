import Link from "next/link";
import type { ReactNode } from "react";
import { leaguePath } from "@/lib/league-detail";
import { Ic } from "./Ic";
import { ShellNav } from "./ShellNav";

/**
 * Join / claim page frame. Phone: the app's flow bar (✕ + title) and a save bar at the bottom
 * (join-phone, claim-phone). From 600px: rail or sidebar, a back link named after the league and
 * the page title (join-desktop). No bottom tab bar: these are pushed screens.
 */
export function FlowPage({
  leagueId,
  leagueName,
  title,
  children,
}: {
  leagueId: string;
  leagueName: string | null;
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="shell" style={{ flex: 1 }}>
      <ShellNav pushed />
      <main className="content jnmain" id="main">
        <div className="wrap jn">
          <div className="flowbar jnbar">
            <Link className="backbtn" href={leaguePath(leagueId)} aria-label="Close">
              <Ic name="close" />
            </Link>
            <h1>{title}</h1>
          </div>
          <Link className="txtact jnback" href={leaguePath(leagueId)}>
            <Ic name="arrow_back" />
            {leagueName ?? "League"}
          </Link>
          <h1 className="h-screen jnh">{title}</h1>
          {children}
        </div>
      </main>
    </div>
  );
}

export function FlowLoading() {
  return (
    <div className="jnstate" role="status" aria-label="Loading">
      <span className="spin g" style={{ width: 35, height: 35, borderWidth: 3 }} aria-hidden="true" />
    </div>
  );
}

export function FlowFailed({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="ldfailbody">
      <Ic name="cloud_off" className="big" />
      <h2>Couldn&apos;t load this league</h2>
      <p className="lead" style={{ marginTop: 8 }}>Check your connection and try again.</p>
      <button type="button" className="pill42 o" style={{ marginTop: 18 }} onClick={onRetry}>
        Retry
      </button>
    </div>
  );
}
