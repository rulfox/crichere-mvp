"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import {
  addDays,
  addMonths,
  beforeDay,
  compose,
  dayLabel,
  dayOf,
  dialNumbers,
  dialValueAt,
  headline,
  initial,
  MONTHS,
  monthGrid,
  sameDay,
  shownHour,
  timeTitle,
  to24,
  uses24Hour,
  WEEKDAYS,
  type Day,
} from "@/lib/date-picker";
import { Ic } from "./Ic";
import { useModalFocus } from "./useModalFocus";

/**
 * Auction date and time (docs/WEB-W5.md D30; boards W5 picker-states / picker-desktop; app ScheduleDatePicker /
 * ScheduleTimePicker, boards J10 / J11 / J13): the date dialog first (past days off, Next only once a day is picked),
 * then the time dial (12- or 24-hour as the browser's locale); Back returns to the date, keeping it.
 * Keyboard: arrows move between days; on the time step, arrows change the hour or minute and digits type it.
 */
export function DateTimePicker({ value, onPick, onClose }: { value: string | null; onPick: (iso: string) => void; onClose: () => void }) {
  const [now] = useState(() => new Date());
  const today = dayOf(now);
  const [start] = useState(() => initial(value, now));
  const [day, setDay] = useState<Day | null>(start.day);
  const [view, setView] = useState(start.view);
  const [step, setStep] = useState<"date" | "time">("date");
  const [hour24, setHour24] = useState(start.hour24);
  const [minute, setMinute] = useState(start.minute);
  const [h24] = useState(() => uses24Hour());

  return (
    <>
      <div className="scrimd fixed dtpscrim" onClick={onClose} />
      {step === "date" ? (
        <DateStep
          key="date"
          onClose={onClose}
          today={today}
          day={day}
          view={view}
          onView={setView}
          onDay={setDay}
          onCancel={onClose}
          onNext={() => day && setStep("time")}
        />
      ) : (
        day && (
          <TimeStep
            key="time"
            onClose={onClose}
            day={day}
            h24={h24}
            hour24={hour24}
            minute={minute}
            onHour={setHour24}
            onMinute={setMinute}
            onBack={() => setStep("date")}
            onOk={() => onPick(compose(day, hour24, minute))}
          />
        )
      )}
    </>
  );
}

function DateStep({
  onClose,
  today,
  day,
  view,
  onView,
  onDay,
  onCancel,
  onNext,
}: {
  onClose: () => void;
  today: Day;
  day: Day | null;
  view: { y: number; m: number };
  onView: (v: { y: number; m: number }) => void;
  onDay: (d: Day) => void;
  onCancel: () => void;
  onNext: () => void;
}) {
  const ref = useRef<HTMLElement>(null);
  useModalFocus(ref, onClose, ".d.sel, .d.today, .d:not(:disabled)");
  const grid = monthGrid(view.y, view.m);
  const atToday = view.y === today.y && view.m === today.m;

  function onKey(event: KeyboardEvent<HTMLDivElement>) {
    const moves: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    const delta = moves[event.key];
    if (delta === undefined) return;
    event.preventDefault();
    const from = day ?? today;
    const next = addDays(from, delta);
    if (beforeDay(next, today)) return;
    onDay(next);
    onView({ y: next.y, m: next.m });
    requestAnimationFrame(() => ref.current?.querySelector<HTMLElement>(".d.sel")?.focus());
  }

  return (
    <section ref={ref} className="mdp dtp" role="dialog" aria-modal="true" aria-labelledby="dtp-t" tabIndex={-1}>
      <div className="ttl" id="dtp-t">
        Auction date
      </div>
      <div className={day ? "hl" : "hl ph"} aria-live="polite">
        {headline(day)}
      </div>
      <div className="div" />
      <div className="mon">
        <span className="m">
          {MONTHS[view.m]} {view.y}
        </span>
        <button type="button" aria-label="Previous month" disabled={atToday} onClick={() => onView(addMonths(view.y, view.m, -1))}>
          <Ic name="chevron_left" />
        </button>
        <button type="button" aria-label="Next month" onClick={() => onView(addMonths(view.y, view.m, 1))}>
          <Ic name="chevron_right" />
        </button>
      </div>
      <div className="grid" role="grid" aria-label={`${MONTHS[view.m]} ${view.y}`} onKeyDown={onKey}>
        {WEEKDAYS.map((w, i) => (
          <span key={`w${i}`} className="wd" aria-hidden="true">
            {w}
          </span>
        ))}
        {grid.map((d, i) => {
          if (d === null) return <span key={`b${i}`} />;
          const x = { y: view.y, m: view.m, d };
          const past = beforeDay(x, today);
          const sel = sameDay(x, day);
          const cls = ["d", past && "off", sameDay(x, today) && "today", sel && "sel"].filter(Boolean).join(" ");
          return (
            <button
              key={d}
              type="button"
              className={cls}
              disabled={past}
              aria-label={dayLabel(x)}
              aria-pressed={sel}
              tabIndex={sel || (!day && sameDay(x, today)) ? 0 : -1}
              onClick={() => onDay(x)}
            >
              {d}
            </button>
          );
        })}
      </div>
      <div className="acts">
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
        <button type="button" disabled={!day} onClick={onNext}>
          Next
        </button>
      </div>
    </section>
  );
}

function TimeStep({
  onClose,
  day,
  h24,
  hour24,
  minute,
  onHour,
  onMinute,
  onBack,
  onOk,
}: {
  onClose: () => void;
  day: Day;
  h24: boolean;
  hour24: number;
  minute: number;
  onHour: (h: number) => void;
  onMinute: (m: number) => void;
  onBack: () => void;
  onOk: () => void;
}) {
  const ref = useRef<HTMLElement>(null);
  useModalFocus(ref, onClose, ".tb.on");
  const [mode, setMode] = useState<"hour" | "minute">("hour");
  const typed = useRef("");
  const dial = useRef<HTMLDivElement>(null);
  const pm = hour24 >= 12;
  const R = 128;

  function pickAt(event: PointerEvent<HTMLDivElement>, done: boolean) {
    const box = dial.current?.getBoundingClientRect();
    if (!box) return;
    const v = dialValueAt(event.clientX - box.left - box.width / 2, event.clientY - box.top - box.height / 2, R, mode, h24);
    if (mode === "minute") onMinute(v);
    else onHour(h24 ? v : to24(v, pm));
    // M3: lifting the finger on an hour moves on to the minutes.
    if (done && mode === "hour") setMode("minute");
  }

  function onKey(part: "hour" | "minute", event: KeyboardEvent<HTMLButtonElement>) {
    const step = event.key === "ArrowUp" ? 1 : event.key === "ArrowDown" ? -1 : 0;
    if (step) {
      event.preventDefault();
      if (part === "hour") onHour((hour24 + step + 24) % 24);
      else onMinute((minute + step + 60) % 60);
      return;
    }
    if (!/^\d$/.test(event.key)) return;
    event.preventDefault();
    typed.current = (typed.current + event.key).slice(-2);
    const n = Number(typed.current);
    if (part === "minute") onMinute(n < 60 ? n : Number(event.key));
    else if (h24) onHour(n < 24 ? n : Number(event.key));
    else {
      const h12 = n >= 1 && n <= 12 ? n : Number(event.key) || 12;
      onHour(to24(h12, pm));
    }
  }

  const selected = mode === "minute" ? minute : h24 ? hour24 : shownHour(hour24, false);
  const numbers = dialNumbers(mode, h24);
  const angle = mode === "minute" ? minute * 6 : (selected % 12) * 30;
  const innerSel = h24 && mode === "hour" && hour24 >= 12;
  const handLen = innerSel ? 46 : 76;

  return (
    <section ref={ref} className="mtp dtp" role="dialog" aria-modal="true" aria-labelledby="dtp-tt" tabIndex={-1}>
      <div className="ttl" id="dtp-tt">
        {timeTitle(day)}
      </div>
      <div className="sel">
        <button
          type="button"
          className={mode === "hour" ? "tb on" : "tb"}
          aria-label={`Hour, ${shownHour(hour24, h24)}`}
          onClick={() => {
            typed.current = "";
            setMode("hour");
          }}
          onKeyDown={(e) => onKey("hour", e)}
        >
          {String(shownHour(hour24, h24)).padStart(2, "0")}
        </button>
        <span className="colon" aria-hidden="true">
          :
        </span>
        <button
          type="button"
          className={mode === "minute" ? "tb on" : "tb"}
          aria-label={`Minute, ${minute}`}
          onClick={() => {
            typed.current = "";
            setMode("minute");
          }}
          onKeyDown={(e) => onKey("minute", e)}
        >
          {String(minute).padStart(2, "0")}
        </button>
        {!h24 && (
          <span className="per" role="radiogroup" aria-label="AM or PM">
            <button type="button" role="radio" aria-checked={!pm} className={pm ? "" : "on"} onClick={() => pm && onHour(hour24 - 12)}>
              AM
            </button>
            <button type="button" role="radio" aria-checked={pm} className={pm ? "on" : ""} onClick={() => !pm && onHour(hour24 + 12)}>
              PM
            </button>
          </span>
        )}
      </div>
      <div
        ref={dial}
        className="dial"
        aria-hidden="true"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          pickAt(e, false);
        }}
        onPointerMove={(e) => e.buttons && pickAt(e, false)}
        onPointerUp={(e) => pickAt(e, true)}
      >
        {numbers.map((n, i) => {
          const a = ((i % 12) * 30 - 90) * (Math.PI / 180);
          const r = n.inner ? 64 : 100;
          const on = n.value === (mode === "minute" ? minute : h24 ? hour24 : shownHour(hour24, false));
          return (
            <span key={`${n.inner}-${n.value}`} className={["n", on && "on", n.inner && "in"].filter(Boolean).join(" ")} style={{ left: R + r * Math.cos(a), top: R + r * Math.sin(a) }}>
              {n.label}
            </span>
          );
        })}
        <span className="hand" style={{ height: handLen, transform: `rotate(${angle + 180}deg)` }} />
        <span className="ctr" />
      </div>
      <div className="acts">
        <button type="button" onClick={onBack}>
          Back
        </button>
        <button type="button" onClick={onOk}>
          OK
        </button>
      </div>
    </section>
  );
}
