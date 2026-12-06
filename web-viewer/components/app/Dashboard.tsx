"use client";

import Link from "next/link";
import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { appApi, type LeagueCardData } from "@/lib/client/app-api";
import { refreshPush } from "@/lib/client/push";
import {
  dashboardReducer,
  hasAreaFilter,
  initialDashboard,
  queryOf,
  type Area,
} from "@/lib/dashboard-state";
import { initials } from "@/lib/profile-form";
import { AreaPicker } from "./AreaPicker";
import { Ic } from "./Ic";
import { LeagueCard } from "./LeagueCard";

type Picker = "state" | "district" | null;

/**
 * Leagues tab (boards W2 Main, dash-tablet, dash-desktop, dash-states, area-*; app
 * LeagueDashboardScreen.kt). "Create a league" (WEB-W4 D26): the header button from 600px, the FAB on a phone.
 */
export function Dashboard() {
  const [s, dispatch] = useReducer(dashboardReducer<LeagueCardData>, undefined, initialDashboard<LeagueCardData>);
  const [picker, setPicker] = useState<Picker>(null);
  const [viewer, setViewer] = useState<{ name: string; photoUrl: string | null } | null>(null);
  const latest = useRef(s);
  latest.current = s;

  const loadViewer = useCallback(() => {
    appApi.profile().then((r) => {
      if (r.ok) setViewer({ name: r.data.name ?? "", photoUrl: r.data.photoRemoved ? null : (r.data.photoUrl ?? null) });
    });
  }, []);

  useEffect(refreshPush, []);
  useEffect(() => {
    appApi.states().then((r) => r.ok && dispatch({ type: "states", states: r.data.map((x) => ({ code: x.code, name: x.name })) }));
    loadViewer();
  }, [loadViewer]);

  // One list request per reload; the reducer drops answers for anything but the newest.
  useEffect(() => {
    const current = latest.current;
    if (current.locating) return;
    const seq = current.seq;
    appApi.leagues(queryOf(current)).then((r) =>
      dispatch(r.ok ? { type: "loaded", seq, leagues: r.data } : { type: "loadFailed", seq }),
    );
  }, [s.seq]);

  function pickState(state: Area) {
    setPicker(null);
    dispatch({ type: "pickState", state });
    appApi.districts(state.code).then((r) => {
      if (r.ok) dispatch({ type: "districts", stateCode: state.code, districts: r.data.map((d) => ({ code: d.id, name: d.name })) });
    });
  }

  function toggleNear() {
    if (s.near) {
      dispatch({ type: "nearOff" });
      return;
    }
    if (!("geolocation" in navigator)) {
      dispatch({ type: "nearFailed", denied: false });
      return;
    }
    dispatch({ type: "nearStart" });
    navigator.geolocation.getCurrentPosition(
      (pos) => dispatch({ type: "nearFound", point: { lat: pos.coords.latitude, lng: pos.coords.longitude } }),
      (err) => dispatch({ type: "nearFailed", denied: err.code === err.PERMISSION_DENIED }),
      { enableHighAccuracy: false, timeout: 15_000, maximumAge: 5 * 60_000 },
    );
  }

  const areaLocked = s.near !== null || s.locating;
  const showClear = hasAreaFilter(s);

  return (
    <div className="wrap dash">
      <div className="dashhead">
        <h1 className="h-page">Leagues</h1>
        <Link className="avatar" href="/profile" aria-label="My profile">
          {viewer?.photoUrl ? <img src={viewer.photoUrl} alt="" /> : initials(viewer?.name ?? "")}
        </Link>
        <Link className="btn pri dashcreate" href="/leagues/new">
          <Ic name="add" />
          Create a league
        </Link>
      </div>

      {s.locationOff && (
        <div className="locoff" role="status">
          <Ic name="location_off" />
          <div>
            <div className="t">Location is off for Crichere</div>
            <div className="b">Allow location in your browser&apos;s site settings to see leagues near you, or pick your area below.</div>
            <div className="a">
              <button type="button" onClick={() => dispatch({ type: "dismissLocationOff" })}>Not now</button>
            </div>
          </div>
        </div>
      )}

      <div className="toolbar dashbar">
        <button
          type="button"
          className={s.locating ? "nearpill busy" : s.near ? "nearpill on" : "nearpill"}
          onClick={toggleNear}
          disabled={s.locating}
          aria-pressed={s.near !== null}
        >
          {s.locating ? (
            <>
              <span className="spin g" style={{ width: 17, height: 17 }} aria-hidden="true" />
              Finding your location…
            </>
          ) : s.near ? (
            <>
              <Ic name="near_me_fill" />
              Showing nearest leagues — tap to clear
            </>
          ) : (
            <>
              <Ic name="near_me" />
              Show nearest to me
            </>
          )}
        </button>
        <span className="chips">
          <span className="anchor">
            <button
              type="button"
              className={s.state ? "areachip sel" : "areachip"}
              disabled={areaLocked}
              aria-haspopup="listbox"
              aria-expanded={picker === "state"}
              onClick={() => setPicker(picker === "state" ? null : "state")}
            >
              {s.state?.name ?? "State"}
              <Ic name={picker === "state" ? "arrow_drop_up" : "arrow_drop_down"} />
            </button>
            {picker === "state" && (
              <AreaPicker
                title="Choose state"
                searchLabel="Search states"
                options={s.states.map((a) => ({ key: a.code, label: a.name }))}
                selected={s.state?.name ?? null}
                onPick={(o) => pickState({ code: o.key, name: o.label })}
                onClose={() => setPicker(null)}
              />
            )}
          </span>
          <span className="anchor">
            <button
              type="button"
              className={s.district ? "areachip sel" : "areachip"}
              disabled={areaLocked || s.state === null}
              aria-haspopup="listbox"
              aria-expanded={picker === "district"}
              onClick={() => setPicker(picker === "district" ? null : "district")}
            >
              {s.district?.name ?? "District"}
              <Ic name={picker === "district" ? "arrow_drop_up" : "arrow_drop_down"} />
            </button>
            {picker === "district" && (
              <AreaPicker
                title="Choose district"
                searchLabel="Search districts"
                options={s.districts.map((a) => ({ key: a.code, label: a.name }))}
                selected={s.district?.name ?? null}
                onPick={(o) => {
                  setPicker(null);
                  dispatch({ type: "pickDistrict", district: { code: o.key, name: o.label } });
                }}
                onClose={() => setPicker(null)}
              />
            )}
          </span>
        </span>
        {showClear && (
          <button type="button" className="txtact" onClick={() => dispatch({ type: "clearArea" })}>
            <Ic name="filter_alt_off" />
            Clear filters
          </button>
        )}
        <span className="grow" />
        <button
          type="button"
          className="txtact"
          onClick={() => {
            dispatch({ type: "reload" });
            loadViewer();
          }}
        >
          <Ic name="refresh" />
          Refresh
        </button>
      </div>
      {s.error && (
        <p className="dasherr" role="alert">
          {s.error}
        </p>
      )}

      {s.loading || s.locating ? (
        <div className="dashload" aria-label="Loading leagues" role="status">
          <span className="spin ring" aria-hidden="true" />
        </div>
      ) : s.leagues.length === 0 ? (
        <div className="dashempty">
          <p>No leagues found.</p>
          {showClear && (
            <button type="button" className="pill42 o" onClick={() => dispatch({ type: "clearArea" })}>
              Clear filters
            </button>
          )}
        </div>
      ) : (
        <div className="cards dashcards">
          {s.leagues.map((league) => (
            <LeagueCard key={league.id} league={league} />
          ))}
        </div>
      )}
      <Link className="fab dashfab" href="/leagues/new">
        <Ic name="add" />
        Create a league
      </Link>
    </div>
  );
}
