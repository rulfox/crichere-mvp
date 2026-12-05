import Link from "next/link";
import { Ic } from "./Ic";
import type { LeagueCardData } from "@/lib/client/app-api";
import { entryLabel, shortCode, shortDate, tileColor, TILE_PALETTE } from "@/lib/league-ui";

/** Logo tile: the league's logo over its colour tile and code, or the neutral tile once removed. */
export function LeagueLogo({
  id,
  name,
  logoUrl,
  logoRemoved,
  size,
}: {
  id: string;
  name: string;
  logoUrl?: string | null;
  logoRemoved: boolean;
  size?: "s40";
}) {
  const cls = size ? `llogo ${size}` : "llogo";
  if (logoRemoved) {
    return (
      <span className={`${cls} neutral`} aria-hidden="true">
        <Ic name="shield" />
      </span>
    );
  }
  const tone = `c${TILE_PALETTE.indexOf(tileColor(id) as (typeof TILE_PALETTE)[number]) + 1}`;
  return (
    <span className={`${cls} ${tone}`} aria-hidden="true">
      {shortCode(name)}
      {logoUrl && <img src={logoUrl} alt="" loading="lazy" />}
    </span>
  );
}

/** Dashboard card (board `.lcard`; app LeagueCard in LeagueDashboardScreen.kt). */
export function LeagueCard({ league }: { league: LeagueCardData }) {
  const joined = league.players.length;
  const required = league.playersRequired ?? 0;
  return (
    <Link className="lcard" href={`/leagues/${encodeURIComponent(league.id)}`}>
      <LeagueLogo id={league.id} name={league.name} logoUrl={league.logoUrl} logoRemoved={league.logoRemoved} />
      <span style={{ flex: 1, minWidth: 0 }}>
        <span className="lname" style={{ display: "block" }}>
          {league.name}
        </span>
        <span className="lmeta" style={{ display: "block" }}>
          {league.groundName} · {league.district}
        </span>
        <span className="ichips">
          <span className="ichip">Starts {shortDate(league.startsOn)}</span>
          {league.format?.trim() && <span className="ichip">{league.format}</span>}
          <span className="ichip hi">{entryLabel(league.playerFee)}</span>
        </span>
        <span className="prog">
          {required > 0 ? (
            <span className="bar5">
              <i style={{ width: `${Math.min(100, Math.max(0, (joined / required) * 100))}%` }} />
            </span>
          ) : (
            <span className="grow" />
          )}
          <span className="n">{required > 0 ? `${joined}/${required}` : `${joined} joined`}</span>
        </span>
      </span>
    </Link>
  );
}
