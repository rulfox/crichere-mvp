import { useEffect, useId, useRef, useState } from "react";
import { appApi, type Ground } from "@/lib/client/app-api";
import { loadMaps, searchPlaces, type GMap } from "@/lib/client/maps";
import { areaName, COUNTRY_ZOOM, DISTRICT_ZOOM, GROUND_ZOOM, INDIA_CENTRE, pinLine, searchQueries, type PlaceResult } from "@/lib/geo";
import { GROUND_LOCATION_MISSING_MESSAGE, LIMITS } from "@/lib/league-form";
import { Ic } from "./Ic";
import { useModalFocus } from "./useModalFocus";

const NO_MATCH = "No match. Try a nearby landmark, or move the map by hand.";
type Problem = { title: string; body: string | null };

/**
 * Register a new ground (W4 ground-states I5/I11 on a phone, ground-desktop from 600px; app
 * GroundMapPicker.kt): a Google map with a fixed centre pin that lifts while the map moves, a
 * place search on Enter, the ground's name, then POST /grounds with the pin's position. The pin
 * counts as placed once the map is dragged or a search result is picked, as in the app.
 */
export function GroundRegister({
  state,
  district,
  onClose,
  onRegistered,
}: {
  state: string | null;
  district: string | null;
  onClose: () => void;
  onRegistered: (g: Ground) => void;
}) {
  const ref = useRef<HTMLElement>(null);
  const mapEl = useRef<HTMLDivElement>(null);
  const map = useRef<GMap | null>(null);
  const nameInput = useRef<HTMLInputElement>(null);
  const titleId = useId();
  const [placed, setPlaced] = useState(false);
  const [lifted, setLifted] = useState(false);
  const [mapFailed, setMapFailed] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PlaceResult[]>([]);
  const [noMatch, setNoMatch] = useState(false);
  const [searching, setSearching] = useState(false);
  const [name, setName] = useState("");
  const [nameErr, setNameErr] = useState(false);
  const [nameFocus, setNameFocus] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [busy, setBusy] = useState(false);
  const placedRef = useRef(false);
  const searchSeq = useRef(0);
  const area = areaName(district, state);

  useModalFocus(ref, onClose);

  useEffect(() => {
    let cancelled = false;
    const listeners: { remove(): void }[] = [];
    (async () => {
      try {
        const maps = await loadMaps();
        const { Map } = await maps.importLibrary("maps");
        if (cancelled || !mapEl.current) return;
        const m = new Map(mapEl.current, {
          center: INDIA_CENTRE,
          zoom: COUNTRY_ZOOM,
          disableDefaultUI: true,
          zoomControl: true,
          gestureHandling: "greedy",
          clickableIcons: false,
          keyboardShortcuts: true,
        });
        map.current = m;
        listeners.push(
          m.addListener("dragstart", () => {
            placedRef.current = true;
            setPlaced(true);
            setLifted(true);
          }),
          m.addListener("idle", () => setLifted(false)),
        );
        // Open on the league's district rather than all of India (app: one geocode per open).
        if (area) {
          const [hit] = await searchPlaces([area]);
          if (!cancelled && hit && !placedRef.current) {
            m.setCenter({ lat: hit.lat, lng: hit.lng });
            m.setZoom(DISTRICT_ZOOM);
          }
        }
      } catch {
        if (!cancelled) setMapFailed(true);
      }
    })();
    return () => {
      cancelled = true;
      listeners.forEach((l) => l.remove());
    };
  }, [area]);

  async function search() {
    const q = query.trim();
    if (!q) return;
    const seq = ++searchSeq.current;
    setSearching(true);
    setNoMatch(false);
    setResults([]);
    const found = await searchPlaces(searchQueries(q, district, state));
    if (seq !== searchSeq.current) return;
    setSearching(false);
    setResults(found);
    setNoMatch(found.length === 0);
  }

  function pick(p: PlaceResult) {
    searchSeq.current++;
    setResults([]);
    setNoMatch(false);
    setQuery(p.title);
    placedRef.current = true;
    setPlaced(true);
    map.current?.panTo({ lat: p.lat, lng: p.lng });
    map.current?.setZoom(GROUND_ZOOM);
  }

  async function register() {
    if (busy) return;
    if (!name.trim()) {
      setNameErr(true);
      nameInput.current?.focus();
      return;
    }
    if (!state || !district) {
      setProblem({ title: GROUND_LOCATION_MISSING_MESSAGE, body: null });
      return;
    }
    const centre = map.current?.getCenter();
    if (!placed || !centre) {
      setProblem({ title: "Place the pin first.", body: "Move the map until the pin sits on the ground." });
      return;
    }
    setBusy(true);
    setProblem(null);
    const r = await appApi.createGround({
      name: name.trim().slice(0, LIMITS.groundName),
      state,
      district,
      latitude: centre.lat(),
      longitude: centre.lng(),
    });
    setBusy(false);
    if (r.ok) onRegistered(r.data);
    else setProblem({ title: "Couldn't register this ground.", body: "Check your connection and try again." });
  }

  const showLabel = nameFocus || name !== "" || nameErr;

  return (
    <div className="scrimd fixed greg">
      <section ref={ref} className="dlg gregdlg" role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}>
        <div className="greghd">
          <button type="button" className="backbtn onphoneb" aria-label="Back" onClick={onClose}>
            <Ic name="arrow_back" />
          </button>
          <h2 id={titleId}>Register a new ground</h2>
          <button type="button" className="backbtn onwideb" aria-label="Close" onClick={onClose}>
            <Ic name="close" />
          </button>
        </div>

        <div className="map gregmap">
          <div ref={mapEl} className="gmap" />
          {mapFailed && (
            <div className="gmapfail" role="alert">
              <Ic name="cloud_off" />
              <span>Check your connection and try again.</span>
            </div>
          )}
          <form
            className="msearch"
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              search();
            }}
          >
            <Ic name="search" />
            <input
              value={query}
              placeholder="Search a ground, college or area"
              aria-label="Search a ground, college or area"
              enterKeyHint="search"
              autoComplete="off"
              maxLength={200}
              onChange={(e) => {
                setQuery(e.target.value);
                setNoMatch(false);
                setResults([]);
                searchSeq.current++;
                setSearching(false);
              }}
            />
            {searching && <span className="spin g" style={{ width: 18, height: 18 }} aria-hidden="true" />}
            {query && !searching && (
              <button
                type="button"
                className="gclear"
                aria-label="Clear search"
                onClick={() => {
                  searchSeq.current++;
                  setQuery("");
                  setResults([]);
                  setNoMatch(false);
                }}
              >
                <Ic name="close" />
              </button>
            )}
          </form>
          {(results.length > 0 || noMatch) && (
            <div className="mres" role={noMatch ? "status" : "group"} aria-label={noMatch ? undefined : "Places"}>
              {noMatch ? (
                <p className="nomatch">{NO_MATCH}</p>
              ) : (
                results.map((p, i) => (
                  <button type="button" className="r" key={`${p.lat},${p.lng},${i}`} onClick={() => pick(p)}>
                    <Ic name="location_on" />
                    <div>
                      <div className="t">{p.title}</div>
                      {p.subtitle && <div className="s">{p.subtitle}</div>}
                    </div>
                  </button>
                ))
              )}
            </div>
          )}
          <Ic name="location_on_fill" className={lifted ? "pin lift" : "pin"} />
          <div className="hint" aria-hidden="true">
            Move the map to put the pin on the ground
          </div>
        </div>

        <div className="gregft">
          <div className="gregname">
            <div className={nameErr ? "fld form err" : nameFocus ? "fld form act" : "fld form"}>
              {showLabel && (
                <label className="lb" htmlFor={`${titleId}-name`}>
                  New ground name
                </label>
              )}
              <div className="box">
                <input
                  id={`${titleId}-name`}
                  ref={nameInput}
                  className="v"
                  value={name}
                  placeholder={showLabel ? undefined : "New ground name"}
                  aria-label="New ground name"
                  aria-invalid={nameErr ? true : undefined}
                  aria-describedby={nameErr ? `${titleId}-nerr` : undefined}
                  maxLength={LIMITS.groundName}
                  autoComplete="off"
                  onFocus={() => setNameFocus(true)}
                  onBlur={() => setNameFocus(false)}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (e.target.value.trim()) setNameErr(false);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      register();
                    }
                  }}
                />
                {nameErr && <Ic name="error" className="errc" />}
              </div>
              {nameErr && (
                <div className="sup" id={`${titleId}-nerr`}>
                  Enter the ground name
                </div>
              )}
            </div>
            <p className="shint gpin">{pinLine(placed, district, state)}</p>
            {problem && (
              <div className="notice err gprob" role="alert">
                <Ic name="error" />
                <div className="nb">
                  {problem.title}
                  {problem.body && ` ${problem.body}`}
                </div>
              </div>
            )}
          </div>
          <div className="gregbtns">
            <button type="button" className="btn out" onClick={onClose}>
              Cancel
            </button>
            <button type="button" className="btn pri" onClick={register} disabled={busy} aria-busy={busy}>
              {busy ? "Registering…" : "Register ground"}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
