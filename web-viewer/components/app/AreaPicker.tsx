import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Ic } from "./Ic";
import { useModalFocus } from "./useModalFocus";
import { useMediaQuery } from "./useMediaQuery";

export type AreaOption = { key: string; label: string };

/**
 * Choose state / district (board W2 area-*; app AreaPickerSheet.kt): a bottom sheet below 600px,
 * a menu under the chip from 600px. Search keeps options whose name contains the text, ignoring
 * case, as the app does. Render inside a `position: relative` wrapper around the chip.
 */
export function AreaPicker({
  title,
  searchLabel,
  options,
  selected,
  onPick,
  onClose,
}: {
  title: string;
  searchLabel: string;
  options: AreaOption[];
  selected: string | null;
  onPick: (option: AreaOption) => void;
  onClose: () => void;
}) {
  const wide = useMediaQuery("(min-width: 600px)");
  const ref = useRef<HTMLElement>(null);
  const titleId = useId();
  const [query, setQuery] = useState("");
  useModalFocus(ref, onClose, "input");

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? options.filter((o) => o.label.toLowerCase().includes(q)) : options;
  }, [options, query]);

  // The menu closes on a click anywhere outside it (the sheet has its scrim for that).
  useEffect(() => {
    if (!wide) return;
    function onDown(event: PointerEvent) {
      if (ref.current && !ref.current.contains(event.target as Node)) onClose();
    }
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [wide, onClose]);

  const list = (
    <>
      <label className="search">
        <Ic name="search" />
        <input
          type="search"
          value={query}
          placeholder={searchLabel}
          aria-label={searchLabel}
          onChange={(e) => setQuery(e.target.value)}
          autoComplete="off"
        />
      </label>
      <div className="opts" role="listbox" aria-label={title}>
        {visible.map((o) => (
          <button
            key={o.key}
            type="button"
            role="option"
            aria-selected={o.label === selected}
            className={o.label === selected ? "opt on" : "opt"}
            onClick={() => onPick(o)}
          >
            {o.label}
            {o.label === selected && <Ic name="check" />}
          </button>
        ))}
      </div>
    </>
  );

  if (wide) {
    return (
      <section ref={ref} className="menu areamenu" role="dialog" aria-label={title} style={{ left: 0, top: 40 }}>
        {list}
      </section>
    );
  }
  return (
    <>
      <div className="scrimd fixed" style={{ alignItems: "flex-end", padding: 0 }} onClick={onClose} />
      <section ref={ref} className="sheetb fixed" style={{ zIndex: 6 }} role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <div className="handle" />
        <h2 id={titleId}>{title}</h2>
        {list}
      </section>
    </>
  );
}
