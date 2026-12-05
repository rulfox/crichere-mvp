"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { appApi } from "@/lib/client/app-api";
import {
  digitsOnly,
  fromLeague,
  fromLocalInput,
  gmtOffset,
  ladderPreview,
  LOCKED_NOTE,
  MAX_BID_RANGES,
  previewPlaceholder,
  rangeStart,
  SCHEDULED_TIME_PASSED,
  SCHEDULED_TIME_PAST,
  saveErrorBody,
  scheduleLabel,
  squadWarning,
  toLocalInput,
  toRequest,
  validate,
  validateRanges,
  withBidMode,
  withoutRange,
  type AuctionField,
  type BidMode,
  type SettingsForm,
} from "@/lib/auction-settings";
import { groupedRupees, type PreviewLine } from "@/lib/bid-ladder";
import { leaguePath } from "@/lib/league-detail";
import { TextField } from "./FormField";
import { Ic } from "./Ic";
import { ShellNav } from "./ShellNav";
import { useSnack } from "./Snack";

/** What the page loads on the server (only these fields reach the browser). */
export type SettingsLeague = {
  id: string;
  name: string;
  auctionStatus: string;
  franchisesRequired: number | null;
  playersRequired: number | null;
  auctionBasePrice: number | null;
  auctionPurse: number | null;
  auctionSquadMin: number | null;
  auctionSquadMax: number | null;
  auctionBidIncrement: number | null;
  auctionBidRanges: { upTo: number; step: number }[];
  auctionScheduledAt: string | null;
};

/** "1,00,000" for typed digits (the decimal part, if any, kept as typed). */
function grouped(raw: string): string {
  if (!raw) return "";
  const [int, dec] = raw.split(".");
  const g = int ? groupedRupees(Number(int)) : "";
  return dec === undefined ? g : `${g}.${dec}`;
}
/** Digits and one decimal point (the budget, as in the app). */
function amountDigits(raw: string): string {
  const clean = raw.replace(/[^\d.]/g, "");
  const i = clean.indexOf(".");
  return i < 0 ? clean : clean.slice(0, i + 1) + clean.slice(i + 1).replace(/\./g, "");
}
const isPast = (iso: string | null, now = Date.now()) => iso !== null && new Date(iso).getTime() <= now;

/**
 * Auction settings (W5 boards Main, settings-phone-same, settings-desktop, settings-states; app
 * AuctionSettingsScreen.kt, BidStepsSection.kt, AuctionSettingsViewModel.kt). A field's mistake shows
 * once it is edited, every one after a Save tap; Save greys out while any shows. Once the auction has
 * started nothing here changes.
 */
export function AuctionSettings({ league: initial }: { league: SettingsLeague }) {
  const router = useRouter();
  const uid = useId();
  const [league, setLeague] = useState(initial);
  const [form, setForm] = useState<SettingsForm>(() => fromLeague(initial));
  const [touched, setTouched] = useState<Set<AuctionField>>(new Set());
  const [touchedRanges, setTouchedRanges] = useState<Set<number>>(new Set());
  const [attempted, setAttempted] = useState(false);
  const [timeError, setTimeError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const { snack, show } = useSnack();
  const locked = league.auctionStatus !== "NOT_STARTED";
  const back = leaguePath(league.id);

  const allErrors = useMemo(() => validate(form), [form]);
  const allRangeErrors = useMemo(() => validateRanges(form), [form]);
  const errors = new Map([...allErrors].filter(([k]) => attempted || touched.has(k)));
  const rangeErrors = new Map([...allRangeErrors].filter(([k]) => attempted || touchedRanges.has(k)));
  const canSave = !locked && !saving && errors.size === 0 && rangeErrors.size === 0 && timeError === null;
  const passed = timeError === null && form.scheduledAt !== null && form.scheduledAt === league.auctionScheduledAt && isPast(form.scheduledAt);
  const warning = squadWarning(form, league.franchisesRequired, league.playersRequired);
  const preview = ladderPreview(form);

  function edit(field: AuctionField, value: string) {
    setForm((f) => ({ ...f, [field]: value }));
    setTouched((t) => new Set(t).add(field));
    setSaveError(null);
  }
  function editRange(index: number, key: "upTo" | "step", value: string) {
    setForm((f) => ({ ...f, ranges: f.ranges.map((r, i) => (i === index ? { ...r, [key]: value } : r)) }));
    setTouchedRanges((t) => new Set(t).add(index));
    setSaveError(null);
  }
  function setMode(mode: BidMode) {
    setForm((f) => withBidMode(f, mode));
    setTouchedRanges(new Set());
    setSaveError(null);
  }
  function removeRange(index: number) {
    setForm((f) => withoutRange(f, index));
    setTouchedRanges((t) => new Set([...t].filter((i) => i !== index).map((i) => (i > index ? i - 1 : i))));
    setSaveError(null);
  }
  /** A newly picked time must be in the future; putting back the saved one only warns if it passed. */
  function setTime(iso: string | null) {
    setForm((f) => ({ ...f, scheduledAt: iso }));
    setTimeError(iso !== null && iso !== league.auctionScheduledAt && isPast(iso) ? SCHEDULED_TIME_PAST : null);
    setSaveError(null);
  }
  function clearTime() {
    const previous = form.scheduledAt;
    setTime(null);
    show("Auction time cleared", { action: { label: "Undo", run: () => setTime(previous) } });
  }

  async function save() {
    if (saving || locked) return;
    if (allErrors.size || allRangeErrors.size) {
      setAttempted(true);
      return;
    }
    if (timeError) return;
    setSaving(true);
    setSaveError(null);
    const r = await appApi.saveAuctionSettings(league.id, toRequest(form));
    setSaving(false);
    if (r.ok) {
      const next = { ...league, ...(r.data as Partial<SettingsLeague>) };
      setLeague(next);
      setForm(fromLeague(next));
      setTouched(new Set());
      setTouchedRanges(new Set());
      setAttempted(false);
      show("Auction settings saved");
      router.refresh();
    } else {
      setSaveError(saveErrorBody(r.error.code, r.error.status === 0));
    }
  }

  const saveLabel = saving ? "Saving…" : "Save";
  const dis = locked || saving;

  return (
    <div className="shell" style={{ flex: 1 }}>
      <ShellNav pushed />
      <main className="content w5 asmain" id="main">
        <form
          className="asform"
          aria-labelledby={`${uid}-t`}
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <div className="flowbar asbar">
            <Link className="backbtn" href={back} aria-label="Back">
              <Ic name="arrow_back" />
            </Link>
            <h1 id={`${uid}-t`}>Auction Settings</h1>
            {!locked && (
              <button type="submit" className={saving ? "savep busy" : canSave ? "savep" : "savep dis"} disabled={!canSave} aria-busy={saving}>
                {saving && <span className="spin" aria-hidden="true" />}
                {saveLabel}
              </button>
            )}
          </div>
          <div className="wrap asw">
            <div className="lfact">
              <Link className="txtact" href={back}>
                <Ic name="arrow_back" />
                {league.name}
              </Link>
              <span className="gap" />
              {!locked && (
                <>
                  <Link className="btn out lfcancel" href={back}>
                    Cancel
                  </Link>
                  <button type="submit" className={canSave || saving ? "btn pri lfsave" : "btn pri dis lfsave"} disabled={!canSave} aria-busy={saving}>
                    {saveLabel}
                  </button>
                </>
              )}
            </div>
            <h1 className="h-screen lfh">Auction settings</h1>

            <div className="ascols">
              <div className="asbody">
                {locked && (
                  <div className="notice warn asnote">
                    <Ic name="lock" />
                    <div className="nb">{LOCKED_NOTE}</div>
                  </div>
                )}
                {saveError && (
                  <div className="notice err asnote" role="alert">
                    <Ic name="cloud_off" />
                    <div>
                      <div className="nt">Couldn’t save auction settings</div>
                      <div className="nb">{saveError}</div>
                    </div>
                  </div>
                )}

                <h2 className="sh">When</h2>
                <ScheduleField
                  value={form.scheduledAt}
                  error={timeError ?? (passed ? SCHEDULED_TIME_PASSED : null)}
                  disabled={dis}
                  onPick={setTime}
                  onClear={clearTime}
                />
                {!timeError && !passed && (
                  <p className="hint2">
                    Optional. Uses your phone’s time zone. <span className="mono">{gmtOffset()}</span>
                  </p>
                )}

                <h2 className="sh">Franchises</h2>
                <div className="two">
                  <TextField label="Min players" value={form.squadMin} inputMode="numeric" maxLength={4} disabled={dis} error={errors.get("squadMin") ?? null} onChange={(v) => edit("squadMin", v.replace(/[^\d.]/g, ""))} />
                  <TextField label="Max players" value={form.squadMax} inputMode="numeric" maxLength={4} disabled={dis} error={errors.get("squadMax") ?? null} onChange={(v) => edit("squadMax", v.replace(/[^\d.]/g, ""))} />
                </div>
                <p className="hint2">How many players each franchise buys.</p>
                <div style={{ height: 7 }} />
                <TextField
                  label="Budget per franchise (₹)"
                  value={grouped(form.purse)}
                  inputMode="decimal"
                  maxLength={16}
                  disabled={dis}
                  error={errors.get("purse") ?? null}
                  onChange={(v) => edit("purse", amountDigits(v))}
                />

                <Bidding
                  form={form}
                  errors={errors}
                  rangeErrors={rangeErrors}
                  preview={preview}
                  disabled={dis}
                  onField={edit}
                  onRange={editRange}
                  onMode={setMode}
                  onAdd={() => {
                    setForm((f) => (f.ranges.length < MAX_BID_RANGES ? { ...f, ranges: [...f.ranges, { upTo: "", step: "" }] } : f));
                    setSaveError(null);
                  }}
                  onRemove={removeRange}
                />

                {warning && !locked && (
                  <div className="notice warn asnote" role="status">
                    <Ic name="warning" />
                    <div className="nb">{warning}</div>
                  </div>
                )}
              </div>

              <aside className="asaside" aria-label="Summary">
                <div className="eyeb">SUMMARY</div>
                <div className="summary">
                  <div className="r">
                    <span className="k">When</span>
                    <span className="v">{scheduleLabel(form.scheduledAt) ?? "Not set"}</span>
                  </div>
                  <div className="r">
                    <span className="k">Franchises</span>
                    <span className="v">{league.franchisesRequired ?? "Not set"}</span>
                  </div>
                  <div className="r">
                    <span className="k">Players per franchise</span>
                    <span className="v">{form.squadMin && form.squadMax ? `${form.squadMin}–${form.squadMax}` : "Not set"}</span>
                  </div>
                  <div className="r">
                    <span className="k">Budget per franchise</span>
                    <span className="v mono">{form.purse ? `₹${grouped(form.purse)}` : "Not set"}</span>
                  </div>
                  <div className="r">
                    <span className="k">Starting price</span>
                    <span className="v mono">{form.basePrice ? `₹${grouped(form.basePrice)}` : "Not set"}</span>
                  </div>
                  <div className="r">
                    <span className="k">How bids go up</span>
                    <span className="v">{form.bidMode === "ranges" ? "Changes with price" : "Same amount always"}</span>
                  </div>
                </div>
              </aside>
            </div>
          </div>
        </form>
      </main>
      {snack}
    </div>
  );
}

/** "Auction date & time": the board field with the browser's date-time picker over it; ✕ clears a set time. */
function ScheduleField({
  value,
  error,
  disabled,
  onPick,
  onClear,
}: {
  value: string | null;
  error: string | null;
  disabled: boolean;
  onPick: (iso: string | null) => void;
  onClear: () => void;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const label = scheduleLabel(value);
  const cls = ["fld", "form", "datef", disabled && "dis", error && "err"].filter(Boolean).join(" ");
  // The picker can't go before now (app J10: past days disabled).
  const [min, setMin] = useState("");
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the current minute, read after hydration
    setMin(toLocalInput(new Date().toISOString()));
  }, []);
  return (
    <div className={cls}>
      {label && (
        <label className="lb" htmlFor={id}>
          Auction date &amp; time
        </label>
      )}
      <div className="box">
        <span className={label ? "v" : "ph"} aria-hidden="true">
          {label ?? "Auction date & time"}
        </span>
        <input
          id={id}
          ref={input}
          type="datetime-local"
          className="datein"
          value={toLocalInput(value)}
          min={min || undefined}
          disabled={disabled}
          aria-label="Auction date & time"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-err` : undefined}
          onClick={(e) => {
            try {
              e.currentTarget.showPicker?.();
            } catch {
              /* the native control still opens */
            }
          }}
          onChange={(e) => e.target.value && onPick(fromLocalInput(e.target.value))}
        />
        {value && !disabled ? (
          <button type="button" className="gclear asclear" aria-label="Clear auction time" onClick={onClear}>
            <Ic name="close" />
          </button>
        ) : error ? (
          <Ic name="error" className="errc" />
        ) : (
          <Ic name="event" className="tr" />
        )}
      </div>
      {error && (
        <div className="sup" id={`${id}-err`}>
          {error}
        </div>
      )}
    </div>
  );
}

function Bidding({
  form,
  errors,
  rangeErrors,
  preview,
  disabled,
  onField,
  onRange,
  onMode,
  onAdd,
  onRemove,
}: {
  form: SettingsForm;
  errors: Map<AuctionField, string>;
  rangeErrors: Map<number, { field: "upTo" | "step"; message: string; suggestions: number[] }>;
  preview: PreviewLine[] | null;
  disabled: boolean;
  onField: (f: AuctionField, v: string) => void;
  onRange: (i: number, k: "upTo" | "step", v: string) => void;
  onMode: (m: BidMode) => void;
  onAdd: () => void;
  onRemove: (i: number) => void;
}) {
  const ranges = form.bidMode === "ranges";
  const startText = (i: number) => {
    const s = rangeStart(form, i);
    return s === null ? "—" : `₹${groupedRupees(s)}`;
  };
  const above = startText(form.ranges.length);
  const incErr = errors.get("bidIncrement") ?? null;
  return (
    <>
      <h2 className="sh">Bidding</h2>
      <TextField
        label="Starting price (₹)"
        value={grouped(form.basePrice)}
        inputMode="numeric"
        maxLength={14}
        disabled={disabled}
        error={errors.get("basePrice") ?? null}
        onChange={(v) => onField("basePrice", digitsOnly(v))}
      />
      <p className="hint2">Every player’s bidding opens at this price.</p>
      <div className="sh shsub" id="bid-mode">
        How bids go up
      </div>
      <div className="seg" role="radiogroup" aria-labelledby="bid-mode">
        {(["same", "ranges"] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={form.bidMode === m}
            className={form.bidMode === m ? "on" : undefined}
            disabled={disabled}
            onClick={() => onMode(m)}
          >
            {m === "same" ? "Same amount always" : "Changes with price"}
          </button>
        ))}
      </div>

      {!ranges ? (
        <>
          <div style={{ height: 7 }} />
          <TextField
            label="Each bid adds (₹)"
            value={grouped(form.bidIncrement)}
            inputMode="numeric"
            maxLength={14}
            disabled={disabled}
            error={incErr}
            onChange={(v) => onField("bidIncrement", digitsOnly(v))}
          />
        </>
      ) : (
        <>
          <p className="ex">Bids go up by bigger amounts as the price rises. Example: +₹250 till ₹1,000, then +₹500 till ₹3,000, then +₹1,000.</p>
          {form.ranges.map((row, i) => {
            const err = rangeErrors.get(i);
            const start = startText(i);
            return (
              <div key={i}>
                <div className="range" role="group" aria-label={`Range from ${start}`}>
                  {start} to
                  <input
                    className={err?.field === "upTo" ? "in err" : "in"}
                    value={grouped(row.upTo)}
                    inputMode="numeric"
                    maxLength={14}
                    size={6}
                    disabled={disabled}
                    aria-label={`Range from ${start} ends at`}
                    aria-invalid={err?.field === "upTo" ? true : undefined}
                    onChange={(e) => onRange(i, "upTo", digitsOnly(e.target.value))}
                  />
                  add
                  <input
                    className={err?.field === "step" ? "in err" : "in"}
                    value={grouped(row.step)}
                    inputMode="numeric"
                    maxLength={14}
                    size={6}
                    disabled={disabled}
                    aria-label={`Range from ${start} adds`}
                    aria-invalid={err?.field === "step" ? true : undefined}
                    onChange={(e) => onRange(i, "step", digitsOnly(e.target.value))}
                  />
                  {!disabled && (
                    <button type="button" className="x" aria-label={`Remove range from ${start}`} onClick={() => onRemove(i)}>
                      <Ic name="close" />
                    </button>
                  )}
                </div>
                {err && (
                  <p className="errtxt aserr" role="alert">
                    {err.message}
                    {err.suggestions.length > 0 && (
                      <>
                        {" "}
                        Try{" "}
                        {err.suggestions.map((s) => (
                          <button key={s} type="button" className="trychip" onClick={() => onRange(i, "step", String(s))}>
                            ₹{groupedRupees(s)}
                          </button>
                        ))}
                      </>
                    )}
                  </p>
                )}
              </div>
            );
          })}
          <div className="range" role="group" aria-label={`Above ${above}`}>
            Above {above} add
            <input
              className={incErr ? "in err" : "in"}
              value={grouped(form.bidIncrement)}
              inputMode="numeric"
              maxLength={14}
              size={6}
              disabled={disabled}
              aria-label={`Above ${above} adds`}
              aria-invalid={incErr ? true : undefined}
              onChange={(e) => onField("bidIncrement", digitsOnly(e.target.value))}
            />
          </div>
          {incErr && (
            <p className="errtxt aserr" role="alert">
              {incErr}
            </p>
          )}
          {form.ranges.length < MAX_BID_RANGES && !disabled && (
            <button type="button" className="addr" onClick={onAdd}>
              + Add another price range
            </button>
          )}
        </>
      )}

      {preview ? (
        <div className="ladder" aria-label="Bids will be">
          <div className="l">Bids will be</div>
          {ranges ? (
            preview.map((l) => (
              <div className="row" key={l.step + l.values}>
                <span className="stp">
                  <span>{l.step}</span>
                </span>
                <FitLine options={[...l.longer, l.values]} />
              </div>
            ))
          ) : (
            <FitLine options={[...preview[0].longer, preview[0].values]} block />
          )}
        </div>
      ) : (
        <div className="ladder ph">
          <div className="l">{previewPlaceholder(form)}</div>
        </div>
      )}
    </>
  );
}

/** The longest of `options` (longest first) that fits on one line, so a trailing "…" ends the row (app). */
function FitLine({ options, block = false }: { options: string[]; block?: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [index, setIndex] = useState(options.length - 1);
  const key = options.join("|");
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // Measured on a canvas with the line's own font, so React's text node is never touched.
    const ctx = document.createElement("canvas").getContext("2d");
    const fit = () => {
      if (!ctx) return;
      const cs = getComputedStyle(el);
      ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      const room = el.clientWidth;
      const i = options.findIndex((o) => ctx.measureText(o).width <= room);
      setIndex(i < 0 ? options.length - 1 : i);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- options change only with key
  }, [key]);
  const Tag = block ? "div" : "span";
  return (
    <Tag ref={ref as never} className="v">
      {options[index] ?? options[options.length - 1]}
    </Tag>
  );
}
