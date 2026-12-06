import { useEffect, useId, useRef, useState } from "react";
import { appApi, type Ground } from "@/lib/client/app-api";
import { Ic } from "./Ic";

const DEBOUNCE_MS = 250;

/**
 * The form's Ground section (W4 ground-states I4/I15, create-states I10; app GroundSection):
 * the selected ground with Change (and Clear when creating), or a search over our grounds with
 * the results and "Can't find it? Register a new ground". The app searches on every key; the web
 * waits 250 ms after the last one so a word is one call, not one per letter.
 */
export function GroundPicker({
  edit,
  groundName,
  groundDistrict,
  selected,
  error,
  canRegister,
  field,
  onPick,
  onClear,
  onRegister,
}: {
  edit: boolean;
  groundName: string | null;
  groundDistrict: string | null;
  selected: boolean;
  error: string | null;
  /** Google Maps is available (D23); without it the register link is hidden. */
  canRegister: boolean;
  /** data-field marker for the form's "scroll to the first gap". */
  field: string;
  onPick: (g: Ground) => void;
  onClear: () => void;
  onRegister: () => void;
}) {
  const id = useId();
  const [changing, setChanging] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Ground[]>([]);
  const [searching, setSearching] = useState(false);
  const input = useRef<HTMLInputElement | null>(null);

  // Results arrive 250 ms after the last key; a newer key (or a cleared box) drops the older call.
  useEffect(() => {
    const q = query.trim();
    if (!q) return;
    const ctl = new AbortController();
    const t = setTimeout(async () => {
      const r = await appApi.grounds(q, ctl.signal);
      if (ctl.signal.aborted) return;
      setResults(r.ok ? r.data : []);
      setSearching(false);
    }, DEBOUNCE_MS);
    return () => {
      clearTimeout(t);
      ctl.abort();
    };
  }, [query]);

  function type(value: string) {
    setQuery(value);
    setResults([]);
    setSearching(value.trim() !== "");
  }

  if (selected && !changing) {
    return (
      <div className="groundsel">
        <Ic name="stadium_fill" />
        <div style={{ minWidth: 0 }}>
          <div className="t">{groundName ?? "Ground selected"}</div>
          <div className="s">{groundDistrict ? `Selected · ${groundDistrict}` : "Selected"}</div>
        </div>
        <div className="a">
          <button
            type="button"
            onClick={() => {
              setChanging(true);
              requestAnimationFrame(() => input.current?.focus());
            }}
          >
            Change
          </button>
          {!edit && (
            <button type="button" style={{ color: "#5a665d" }} onClick={onClear}>
              Clear
            </button>
          )}
        </div>
      </div>
    );
  }

  const pick = (g: Ground) => {
    setChanging(false);
    type("");
    onPick(g);
  };
  const showList = query.trim() !== "";
  const errId = `${id}-err`;
  // Board I15: with the error showing, the search is the form field "Ground" with its message.
  // The input stays the same element across both looks so typing never loses focus.
  const errState = Boolean(error) && !query;

  return (
    <>
      <div className={errState ? "fld form err gfld" : undefined}>
        {errState && (
          <label className="lb" htmlFor={id}>
            Ground
          </label>
        )}
        <div className={errState ? "box" : "gsearch"}>
          {!errState && <Ic name="search" />}
          <input
            ref={input}
            id={id}
            data-field={field}
            className={errState ? "v" : undefined}
            value={query}
            placeholder="Search grounds"
            aria-label="Search grounds"
            aria-invalid={errState ? true : undefined}
            aria-describedby={errState ? errId : undefined}
            autoComplete="off"
            maxLength={200}
            onChange={(e) => type(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.preventDefault();
              if (e.key === "Escape" && (query || changing)) {
                type("");
                setChanging(false);
              }
            }}
          />
          {searching && <span className="spin g" style={{ width: 18, height: 18, borderWidth: 2 }} aria-hidden="true" />}
          {(query || (changing && selected)) && (
            <button
              type="button"
              className="gclear"
              aria-label={query ? "Clear search" : "Keep the current ground"}
              onClick={() => {
                if (query) {
                  type("");
                  input.current?.focus();
                } else setChanging(false);
              }}
            >
              <Ic name="close" />
            </button>
          )}
          {errState && <Ic name="error" className="errc" />}
        </div>
        {errState && (
          <div className="sup" id={errId}>
            {error}
          </div>
        )}
      </div>
      {showList && (results.length > 0 || canRegister) && (
        <div className="gres" role="group" aria-label="Grounds">
          {results.map((g) => (
            <button type="button" className="r" key={g.id} onClick={() => pick(g)} aria-label={`${g.name} · ${g.district}`}>
              <Ic name="stadium" />
              <div>
                <div className="t">{g.name}</div>
                <div className="s">{g.district}</div>
              </div>
            </button>
          ))}
          {canRegister && (
            <button type="button" className="r" onClick={onRegister}>
              <Ic name="add_location_alt" className="gadd" />
              <span className="add">Can&apos;t find it? Register a new ground</span>
            </button>
          )}
        </div>
      )}
    </>
  );
}
