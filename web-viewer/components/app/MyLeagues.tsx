"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { appApi, type LeagueSummary, type MyLeagues as MyLeaguesData } from "@/lib/client/app-api";
import { refreshPush } from "@/lib/client/push";
import { longDate } from "@/lib/league-ui";
import { Ic } from "./Ic";
import { LeagueLogo } from "./LeagueCard";
import { PushCard } from "./PushCard";

const SECTIONS: { title: string; key: keyof MyLeaguesData }[] = [
  { title: "Organizing", key: "organizing" },
  { title: "Playing", key: "playing" },
  { title: "Franchise owner", key: "franchiseOwner" },
  { title: "Following", key: "following" },
];

type State = { loading: boolean; data: MyLeaguesData | null; failed: boolean };

/**
 * My leagues tab (boards W2 my-*; app MyLeaguesScreen.kt): four sections, empty ones hidden; an
 * empty state when all are; loading and "Couldn't load" with Retry. A reload keeps the last list
 * on screen. "Create" opens league creation (WEB-W4 D26). Above the lists: the notifications ask (WEB-PUSH).
 */
export function MyLeagues() {
  const [s, setS] = useState<State>({ loading: true, data: null, failed: false });

  const load = useCallback(() => {
    setS((prev) => ({ ...prev, loading: true, failed: false }));
    appApi.myLeagues().then((r) =>
      setS((prev) => (r.ok ? { loading: false, data: r.data, failed: false } : { loading: false, data: prev.data, failed: true })),
    );
  }, []);

  useEffect(load, [load]);
  useEffect(refreshPush, []);

  const data = s.data;
  const empty = data !== null && SECTIONS.every(({ key }) => data[key].length === 0);

  return (
    <div className="wrap myl">
      <div className="mylhead">
        <h1 className="h-page">My leagues</h1>
      </div>
      {data === null && s.loading ? (
        <div className="mylstate" role="status" aria-label="Loading your leagues">
          <span className="spin g" style={{ width: 35, height: 35, borderWidth: 3 }} aria-hidden="true" />
        </div>
      ) : data === null ? (
        <div className="mylstate">
          <div className="notice err" style={{ width: "100%", maxWidth: 420, alignItems: "center" }} role="alert">
            <Ic name="cloud_off" />
            <span className="mylerr">Couldn&apos;t load your leagues.</span>
          </div>
          <button type="button" className="pill42 o" style={{ marginTop: 16, height: 44, padding: "0 22px" }} onClick={load}>
            Retry
          </button>
        </div>
      ) : empty ? (
        <div className="mylstate mylempty">
          <Ic name="sports_cricket" className="big" />
          <h2>No leagues yet</h2>
          <p className="lead">Join one as a player, claim a franchise, follow one, or start your own.</p>
          <div style={{ marginTop: 18, display: "flex", gap: 8 }}>
            <Link className="pill42 f" href="/leagues">
              Browse leagues
            </Link>
            <Link className="pill42 o" href="/leagues/new">
              Create
            </Link>
          </div>
        </div>
      ) : (
        <>
          <PushCard hasLeagues />
          {SECTIONS.filter(({ key }) => data[key].length > 0).map(({ title, key }, i) => (
          <section key={key}>
            <h2 className={i === 0 ? "sec-h first" : "sec-h"}>{title}</h2>
            <div className="cards mylist">
              {data[key].map((league, index) => (
                <LeagueRow key={`${key}-${league.id}-${index}`} league={league} />
              ))}
            </div>
          </section>
          ))}
        </>
      )}
    </div>
  );
}

function LeagueRow({ league }: { league: LeagueSummary }) {
  return (
    <Link className="mrow" href={`/leagues/${encodeURIComponent(league.id)}`}>
      <LeagueLogo id={league.id} name={league.name} logoUrl={league.logoUrl} logoRemoved={league.logoRemoved} size="s40" />
      <span style={{ flex: 1, minWidth: 0 }}>
        <span className="t" style={{ display: "block" }}>
          {league.name}
        </span>
        {/* U4 M5: only the place may be cut short, never the date after it. */}
        <span className="s mylmeta">
          <span className="place">
            {league.groundName} · {league.district}
          </span>
          <span className="date"> · {longDate(league.startsOn)}</span>
        </span>
      </span>
      <Ic name="chevron_right" className="chev" />
    </Link>
  );
}
