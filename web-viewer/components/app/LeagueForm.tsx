"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { appApi, type DistrictOption, type Ground, type StateOption } from "@/lib/client/app-api";
import type { Result } from "@/lib/client/web-api";
import { decodePhoto, encodeBanner, encodeCrop, pickProblem, uploadToS3, type CropRect, type CropSquare } from "@/lib/client/photo";
import {
  amountInput,
  attentionLine,
  awardOps,
  awardRequest,
  digitsInput,
  DISCARD_TITLE,
  discardBody,
  emptyForm,
  FORMAT_OPTIONS,
  fromLeague,
  isDirty,
  leagueInitials,
  LIMITS,
  missingFields,
  newAward,
  OTHER_FORMAT,
  previewLine,
  SAVE_FAILED_BODY,
  SAVE_FAILED_TITLE,
  savedPath,
  startsOnLabel,
  toSaveRequest,
  type AwardDraft,
  type LeagueField,
  type LeagueForm as Form,
} from "@/lib/league-form";
import { Dialog } from "./Dialog";
import { FlowFailed } from "./FlowPage";
import { GroundPicker } from "./GroundPicker";
import { GroundRegister } from "./GroundRegister";
import { Ic } from "./Ic";
import { PhotoCrop } from "./PhotoCrop";
import { Select } from "./Select";
import { ShellNav } from "./ShellNav";
import { useMapsAvailable, useMyLocation } from "./useMyLocation";

const BAD_PICK = "Choose a JPEG, PNG or WebP photo up to 5 MB.";
type Target = "logo" | "banner";
type Uploading = { target: Target; progress: number } | null;
type Section = "basics" | "location" | "ground" | "schedule" | "fees";
/** Each required field scrolls to its section's heading, as in the app (I7/I9). */
const SECTION_OF: Record<LeagueField, Section> = {
  name: "basics",
  state: "location",
  district: "location",
  ground: "ground",
  startsOn: "schedule",
  upiId: "fees",
};

export type EditTarget = { id: string; league: Parameters<typeof fromLeague>[0] };

function must<T>(r: Result<T>): T {
  if (!r.ok) throw new Error(r.error.code);
  return r.data;
}

/**
 * Create / edit league (W4 boards Main, create-phone-lower, create-tablet, create-desktop,
 * create-states, ground-*, crop-desktop; app LeagueCreationScreen.kt + LeagueCreationViewModel.kt).
 * One form: Save is enabled once something changed, a Save tap with gaps shows them, the league is
 * saved first and the cropped logo/banner upload after (they need its id), then a PUT with their URLs.
 */
export function LeagueForm({ edit }: { edit: EditTarget | null }) {
  const router = useRouter();
  const uid = useId();
  const [baseline] = useState<Form>(() => (edit ? fromLeague(edit.league) : emptyForm()));
  const [form, setForm] = useState<Form>(baseline);
  const [states, setStates] = useState<StateOption[]>([]);
  const [districts, setDistricts] = useState<DistrictOption[]>([]);
  const [showErrors, setShowErrors] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState<Uploading>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [registering, setRegistering] = useState(false);
  const [picked, setPicked] = useState<{ image: ImageBitmap; target: Target } | null>(null);
  const [pickErr, setPickErr] = useState<string | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [bannerPreview, setBannerPreview] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const fileTarget = useRef<Target>("logo");
  const logoBlob = useRef<Blob | null>(null);
  const bannerBlob = useRef<Blob | null>(null);
  const createdId = useRef<string | null>(null);
  /** The awards as the server has them now (edit), so a retry never repeats a step that went through. */
  const serverAwards = useRef<AwardDraft[]>(baseline.awards);
  const leaving = useRef(false);
  const abort = useRef<AbortController | null>(null);
  const formEl = useRef<HTMLFormElement>(null);
  const mapsOn = useMapsAvailable();
  const location = useMyLocation(states);

  const dirty = useMemo(() => isDirty(form, baseline), [form, baseline]);
  const errors = useMemo(() => new Map(showErrors ? missingFields(form) : []), [form, showErrors]);
  const busy = saving || uploading !== null;
  const canSave = dirty && !busy;
  const backHref = edit ? savedPath(edit.id) : "/leagues";

  const loadDistricts = useCallback((code: string) => {
    appApi.districts(code).then((r) => setDistricts(r.ok ? r.data : []));
  }, []);

  useEffect(() => {
    appApi.states().then((r) => {
      const list = r.ok ? r.data : [];
      setStates(list);
      const saved = baseline.state?.toLowerCase();
      const match = saved ? list.find((s) => s.name.toLowerCase() === saved) : undefined;
      if (match) loadDistricts(match.code);
    });
  }, [baseline.state, loadDistricts]);

  // Leaving with unsaved edits asks first (the app's discard dialog covers its own back button).
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      if (leaving.current) return;
      e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  useEffect(
    () => () => {
      abort.current?.abort();
    },
    [],
  );
  useEffect(() => () => void (logoPreview && URL.revokeObjectURL(logoPreview)), [logoPreview]);
  useEffect(() => () => void (bannerPreview && URL.revokeObjectURL(bannerPreview)), [bannerPreview]);

  // A Save tap with gaps brings the first one's section under the banner and focuses the field.
  useEffect(() => {
    if (attempt === 0) return;
    const first = missingFields(form)[0]?.[0];
    if (!first) return;
    const root = formEl.current;
    root?.querySelector(`[data-section="${SECTION_OF[first]}"]`)?.scrollIntoView({ block: "start", behavior: "smooth" });
    root?.querySelector<HTMLElement>(`[data-field="${first}"]`)?.focus({ preventScroll: true });
    // Only on a new attempt, not on every edit after it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt]);

  const set = useCallback((patch: Partial<Form>) => {
    setForm((f) => ({ ...f, ...patch }));
    setSaveFailed(false);
  }, []);

  function close() {
    if (dirty && !busy) setConfirmDiscard(true);
    else if (!busy) router.push(backHref);
  }

  function choose(target: Target) {
    if (busy) return;
    fileTarget.current = target;
    fileInput.current?.click();
  }

  async function onFile(file: File | undefined, target: Target) {
    if (!file) return;
    setPickErr(null);
    if (pickProblem(file)) {
      setPickErr(BAD_PICK);
      return;
    }
    try {
      setPicked({ image: await decodePhoto(file), target });
    } catch {
      setPickErr(BAD_PICK);
    }
  }

  async function useCrop(square: CropSquare, rect: CropRect) {
    if (!picked) return;
    const { image, target } = picked;
    setPicked(null);
    const blob = target === "logo" ? await encodeCrop(image, square) : await encodeBanner(image, rect);
    image.close();
    const url = URL.createObjectURL(blob);
    if (target === "logo") {
      logoBlob.current = blob;
      setLogoPreview(url);
      set({ pendingLogo: true });
    } else {
      bannerBlob.current = blob;
      setBannerPreview(url);
      set({ pendingBanner: true });
    }
  }

  function removeImage(target: Target) {
    if (target === "logo") {
      logoBlob.current = null;
      setLogoPreview(null);
      set({ pendingLogo: false, logoUrl: null });
    } else {
      bannerBlob.current = null;
      setBannerPreview(null);
      set({ pendingBanner: false, bannerUrl: null });
    }
  }

  function pickState(name: string) {
    const next = states.find((s) => s.name === name);
    if (name === form.state) return;
    set({ state: name, district: null });
    setDistricts([]);
    if (next) loadDistricts(next.code);
  }

  async function useLocation() {
    const found = await location.locate();
    if (!found) return;
    set({ state: found.state.name, district: found.district?.name ?? null });
    setDistricts(found.districts);
  }

  function pickGround(g: Ground) {
    set({ groundId: g.id ?? null, groundName: g.name ?? null, groundDistrict: g.district ?? null });
  }

  async function reconcileAwards(id: string, current: AwardDraft[]) {
    for (const op of awardOps(serverAwards.current, current)) {
      if (op.op === "delete") {
        must(await appApi.deleteAward(id, op.id));
        serverAwards.current = serverAwards.current.filter((a) => a.id !== op.id);
      } else if (op.op === "update") {
        must(await appApi.updateAward(id, op.id, op.body));
        const draft = current.find((a) => a.id === op.id);
        if (draft) serverAwards.current = serverAwards.current.map((a) => (a.id === op.id ? { ...draft } : a));
      } else {
        const draft = current.find((a) => a.id == null && a.name.trim() && sameBody(awardRequest(a), op.body));
        const saved = must(await appApi.addAward(id, op.body));
        if (draft && saved.id) {
          const withId = { ...draft, id: saved.id };
          serverAwards.current = [...serverAwards.current, withId];
          // The draft is now a saved award: a retry updates it instead of adding it again.
          setForm((f) => ({ ...f, awards: f.awards.map((a) => (a.key === draft.key ? { ...a, id: saved.id as string } : a)) }));
          current = current.map((a) => (a.key === draft.key ? withId : a));
        }
      }
    }
  }

  async function upload(id: string, target: Target, blob: Blob, signal: AbortSignal): Promise<string> {
    setUploading({ target, progress: 0 });
    const info = must(await (target === "logo" ? appApi.leagueLogoUploadUrl(id) : appApi.leagueBannerUploadUrl(id)));
    const url = await uploadToS3(info, blob, (progress) => setUploading({ target, progress }), signal, `${target}.jpg`);
    return url;
  }

  async function save() {
    if (!canSave) return;
    if (missingFields(form).length > 0) {
      setShowErrors(true);
      setAttempt((a) => a + 1);
      return;
    }
    setSaving(true);
    setSaveFailed(false);
    const controller = new AbortController();
    abort.current = controller;
    let current = form;
    try {
      let id: string;
      if (edit) {
        must(await appApi.updateLeague(edit.id, toSaveRequest(current, false)));
        await reconcileAwards(edit.id, current.awards);
        id = edit.id;
      } else if (createdId.current) {
        // A retry after the league was created but an upload failed: update it, don't create a second.
        must(await appApi.updateLeague(createdId.current, toSaveRequest(current, false)));
        id = createdId.current;
      } else {
        const created = must(await appApi.createLeague(toSaveRequest(current, true)));
        if (!created.id) throw new Error("no id");
        createdId.current = created.id;
        id = created.id;
      }
      let uploaded = false;
      if (logoBlob.current) {
        const logoUrl = await upload(id, "logo", logoBlob.current, controller.signal);
        logoBlob.current = null;
        current = { ...current, logoUrl, pendingLogo: false };
        setForm((f) => ({ ...f, logoUrl, pendingLogo: false }));
        uploaded = true;
      }
      if (bannerBlob.current) {
        const bannerUrl = await upload(id, "banner", bannerBlob.current, controller.signal);
        bannerBlob.current = null;
        current = { ...current, bannerUrl, pendingBanner: false };
        setForm((f) => ({ ...f, bannerUrl, pendingBanner: false }));
        uploaded = true;
      }
      setUploading(null);
      if (uploaded) must(await appApi.updateLeague(id, toSaveRequest(current, false)));
      leaving.current = true;
      router.replace(savedPath(id));
    } catch {
      if (controller.signal.aborted) return;
      setUploading(null);
      setSaving(false);
      setSaveFailed(true);
    }
  }

  const title = edit ? "Edit league" : "Create a league";
  const saveLabel = uploading ? `Uploading ${Math.round(uploading.progress * 100)}%` : saving ? "Saving…" : "Save";
  const errCount = errors.size;
  const formatValue = form.formatOther ? OTHER_FORMAT : (FORMAT_OPTIONS as readonly string[]).includes(form.format) ? form.format : null;
  const hasLogo = logoPreview !== null || form.logoUrl !== null;
  const hasBanner = bannerPreview !== null || form.bannerUrl !== null;
  const empty = !form.name.trim() && !hasLogo && !hasBanner;
  const line = previewLine(form);

  return (
    <div className="shell" style={{ flex: 1 }}>
      <ShellNav pushed />
      <main className="content lfmain" id="main">
        <form
          ref={formEl}
          className="lfform"
          aria-labelledby={`${uid}-title`}
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <div className="cbar lfbar">
            <button type="button" className="backbtn" aria-label="Close" onClick={close}>
              <Ic name="close" />
            </button>
            <h1 id={`${uid}-title`}>{title}</h1>
            <button type="submit" className={busy ? "savep busy" : canSave ? "savep" : "savep dis"} disabled={!canSave} aria-busy={busy}>
              {busy && <span className="spin" aria-hidden="true" />}
              {saveLabel}
            </button>
          </div>

          <div className="wrap lf">
            <div className="lfact">
              <Link
                className="txtact"
                href={backHref}
                onClick={(e) => {
                  if (dirty || busy) {
                    e.preventDefault();
                    close();
                  }
                }}
              >
                <Ic name="arrow_back" />
                {edit ? (baseline.name || "League") : "Leagues"}
              </Link>
              <span className="gap" />
              <button type="button" className="btn out lfcancel" onClick={close} disabled={busy}>
                Cancel
              </button>
              <button type="submit" className={canSave || busy ? "btn pri lfsave" : "btn pri dis lfsave"} disabled={!canSave} aria-busy={busy}>
                {saveLabel}
              </button>
            </div>
            <h1 className="h-screen lfh">{title}</h1>

            {errCount > 0 && (
              <div className="notice err lfatt" role="alert">
                <Ic name="error" />
                <div className="nt">{attentionLine(errCount)}</div>
              </div>
            )}

            <div className="cols lfcols">
              <aside className="lfaside" aria-label="How it will look">
                <div className={empty ? "eyeb" : "eyeb lfeyeset"}>HOW IT WILL LOOK</div>
                <div className="prevcard">
                  {hasBanner ? (
                    <button type="button" className="bn set lfbn" aria-label="League banner" onClick={() => choose("banner")} disabled={busy}>
                      {/* eslint-disable-next-line @next/next/no-img-element -- blob: preview or the league's S3 URL */}
                      <img src={bannerPreview ?? form.bannerUrl ?? ""} alt="" />
                      {uploading?.target === "banner" && <span className="upov">{Math.round(uploading.progress * 100)}%</span>}
                    </button>
                  ) : (
                    <button type="button" className="bn" style={{ width: "100%" }} onClick={() => choose("banner")} disabled={busy}>
                      <Ic name="wallpaper" />
                      Add banner
                    </button>
                  )}
                  <div className="row">
                    {hasLogo ? (
                      <button type="button" className="lg set lflg" aria-label="League logo" onClick={() => choose("logo")} disabled={busy}>
                        {leagueInitials(form.name)}
                        {/* eslint-disable-next-line @next/next/no-img-element -- blob: preview or the league's S3 URL */}
                        <img src={logoPreview ?? form.logoUrl ?? ""} alt="" />
                        {uploading?.target === "logo" && <span className="upov">{Math.round(uploading.progress * 100)}%</span>}
                      </button>
                    ) : (
                      <button type="button" className="lg" aria-label="Add logo" onClick={() => choose("logo")} disabled={busy}>
                        <Ic name="add_a_photo" className="lgic" />
                      </button>
                    )}
                    <div style={{ minWidth: 0 }}>
                      <div className={form.name.trim() ? "nm" : "nm ph"}>{form.name.trim() || "League name"}</div>
                      <div className="sb">{line.text}</div>
                    </div>
                  </div>
                </div>
                {(hasLogo || hasBanner) && (
                  <div className="imgacts">
                    {hasLogo && (
                      <>
                        <button type="button" onClick={() => choose("logo")} disabled={busy}>
                          Change logo
                        </button>
                        <button type="button" className="rm" onClick={() => removeImage("logo")} disabled={busy}>
                          Remove logo
                        </button>
                      </>
                    )}
                    {hasBanner && (
                      <>
                        <button type="button" onClick={() => choose("banner")} disabled={busy}>
                          Change banner
                        </button>
                        <button type="button" className="rm" onClick={() => removeImage("banner")} disabled={busy}>
                          Remove banner
                        </button>
                      </>
                    )}
                  </div>
                )}
                {pickErr && (
                  <p className="shint lfpickerr" role="alert">
                    {pickErr}
                  </p>
                )}
                <p className="shint lfprevhint">This is the card players see on the dashboard and at the top of the league page.</p>
                <input
                  ref={fileInput}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  hidden
                  onChange={(e) => {
                    onFile(e.target.files?.[0], fileTarget.current);
                    e.target.value = "";
                  }}
                />
              </aside>

              <div className="lfbody">
                <h2 className="sh" data-section="basics">
                  Basics
                </h2>
                <TextField
                  label="League name"
                  value={form.name}
                  maxLength={LIMITS.name}
                  error={errors.get("name") ?? null}
                  field="name"
                  onChange={(name) => set({ name })}
                />
                <div style={{ height: 7 }} />
                <TextField
                  label={form.description ? "Description" : "Description (optional)"}
                  ariaLabel="Description (optional)"
                  value={form.description}
                  maxLength={LIMITS.description}
                  area
                  onChange={(description) => set({ description })}
                />

                <h2 className="sh" data-section="location">
                  Location
                </h2>
                <p className="shint">Players near this place see the league first.</p>
                {location.available && (
                  <button type="button" className="locpill lfloc" onClick={useLocation} disabled={location.locating} aria-busy={location.locating}>
                    {location.locating ? <span className="spin g" style={{ width: 18, height: 18 }} aria-hidden="true" /> : <Ic name="my_location" />}
                    Use my location
                  </button>
                )}
                <div className="two">
                  <Select
                    form
                    idPrefix={uid}
                    label="State"
                    value={form.state}
                    options={states.map((s) => ({ value: s.name, label: s.name }))}
                    error={errors.get("state") ?? null}
                    field="state"
                    onChange={pickState}
                  />
                  <Select
                    form
                    idPrefix={uid}
                    label="District"
                    value={form.district}
                    disabled={form.state === null}
                    options={districts.map((d) => ({ value: d.name, label: d.name }))}
                    error={errors.get("district") ?? null}
                    field="district"
                    onChange={(district) => set({ district })}
                  />
                </div>

                <h2 className="sh" data-section="ground">
                  Ground
                </h2>
                <GroundPicker
                  // A new pick (search or the map) ends "Change": the picker starts over.
                  key={form.groundId ?? "none"}
                  edit={edit !== null}
                  groundName={form.groundName}
                  groundDistrict={form.groundDistrict}
                  selected={form.groundId !== null}
                  error={errors.get("ground") ?? null}
                  canRegister={mapsOn}
                  field="ground"
                  onPick={pickGround}
                  onClear={() => set({ groundId: null, groundName: null, groundDistrict: null })}
                  onRegister={() => setRegistering(true)}
                />

                <h2 className="sh" data-section="schedule">
                  Schedule &amp; format
                </h2>
                <div className="two">
                  <DateField
                    label="Starts on"
                    value={form.startsOn}
                    error={errors.get("startsOn") ?? null}
                    field="startsOn"
                    onChange={(startsOn) => set({ startsOn })}
                  />
                  <Select
                    form
                    idPrefix={uid}
                    label="Format"
                    value={formatValue}
                    options={[...FORMAT_OPTIONS, OTHER_FORMAT].map((o) => ({ value: o, label: o }))}
                    onChange={(o) =>
                      setForm((f) => {
                        setSaveFailed(false);
                        if (o === OTHER_FORMAT) return { ...f, formatOther: true, format: f.formatOther ? f.format : "" };
                        return { ...f, formatOther: false, format: o };
                      })
                    }
                  />
                </div>
                {form.formatOther && (
                  <>
                    <div style={{ height: 5 }} />
                    <TextField
                      label="Format name"
                      placeholder="e.g. 8 overs"
                      value={form.format}
                      maxLength={LIMITS.format}
                      onChange={(format) => set({ format })}
                    />
                  </>
                )}

                <h2 className="sh">Capacity</h2>
                <div className="two">
                  <TextField label="Franchises" value={form.franchises} inputMode="numeric" maxLength={6} onChange={(v) => set({ franchises: digitsInput(v) })} />
                  <TextField label="Players" value={form.players} inputMode="numeric" maxLength={6} onChange={(v) => set({ players: digitsInput(v) })} />
                </div>

                <h2 className="sh" data-section="fees">
                  Fees
                </h2>
                <div className="two">
                  <TextField
                    label="Franchise fee ₹"
                    value={form.franchiseFee}
                    inputMode="decimal"
                    maxLength={12}
                    onChange={(v) => set({ franchiseFee: amountInput(v) })}
                  />
                  <TextField label="Player fee ₹" value={form.playerFee} inputMode="decimal" maxLength={12} onChange={(v) => set({ playerFee: amountInput(v) })} />
                </div>
                <div style={{ height: 7 }} />
                <TextField
                  label="UPI ID for payments"
                  placeholder="name@bank"
                  value={form.upiId}
                  inputMode="email"
                  maxLength={LIMITS.upiId}
                  error={errors.get("upiId") ?? null}
                  field="upiId"
                  onChange={(v) => set({ upiId: v.trim() })}
                />

                <h2 className="sh">Awards</h2>
                <p className="shint">Shown on the league page. Leave the name blank to drop an award.</p>
                <div className="lfawards">
                  {form.awards.map((a, i) => (
                    <AwardCard
                      key={a.key}
                      award={a}
                      index={i}
                      onChange={(patch) => set({ awards: form.awards.map((x) => (x.key === a.key ? { ...x, ...patch } : x)) })}
                      onRemove={() => set({ awards: form.awards.filter((x) => x.key !== a.key) })}
                    />
                  ))}
                </div>
                <button type="button" className="addaw" onClick={() => set({ awards: [...form.awards, newAward()] })}>
                  <Ic name="add" className="addic" />
                  Add another award
                </button>

                {saveFailed && (
                  <div className="notice err lffail" role="alert">
                    <Ic name="cloud_off" />
                    <div>
                      <div className="nt">{SAVE_FAILED_TITLE}</div>
                      <div className="nb">{SAVE_FAILED_BODY}</div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </form>
      </main>

      {registering && (
        <GroundRegister
          state={form.state}
          district={form.district}
          onClose={() => setRegistering(false)}
          onRegistered={(g) => {
            setRegistering(false);
            pickGround(g);
          }}
        />
      )}

      {picked && (
        <PhotoCrop
          variant={picked.target === "logo" ? "leagueLogo" : "banner"}
          image={picked.image}
          onBack={() => {
            picked.image.close();
            setPicked(null);
          }}
          onChooseAnother={() => {
            const target = picked.target;
            picked.image.close();
            setPicked(null);
            choose(target);
          }}
          onDropFile={(file) => {
            const target = picked.target;
            picked.image.close();
            setPicked(null);
            onFile(file, target);
          }}
          onUse={useCrop}
        />
      )}

      {confirmDiscard && (
        <Dialog
          title={DISCARD_TITLE}
          onClose={() => setConfirmDiscard(false)}
          actions={
            <>
              <button
                type="button"
                className="danger"
                onClick={() => {
                  leaving.current = true;
                  setConfirmDiscard(false);
                  router.push(backHref);
                }}
              >
                Discard
              </button>
              <button type="button" onClick={() => setConfirmDiscard(false)}>
                Keep editing
              </button>
            </>
          }
        >
          <p>{discardBody(edit !== null)}</p>
        </Dialog>
      )}
    </div>
  );
}

/** Edit, when the league couldn't be loaded (app LoadError: the message and Retry). */
export function LeagueFormFailed() {
  const router = useRouter();
  return (
    <div className="shell" style={{ flex: 1 }}>
      <ShellNav pushed />
      <main className="content" id="main">
        <FlowFailed onRetry={() => router.refresh()} />
      </main>
    </div>
  );
}

function sameBody(a: { name: string; cashAmount?: number | null; hasTrophy?: boolean }, b: { name: string; cashAmount?: number | null; hasTrophy?: boolean }) {
  return a.name === b.name && (a.cashAmount ?? null) === (b.cashAmount ?? null) && (a.hasTrophy ?? false) === (b.hasTrophy ?? false);
}

/** The board's white form field (`.fld.form`): the label sits inside until focus or a value floats it. */
function TextField({
  label,
  ariaLabel,
  value,
  onChange,
  placeholder,
  error = null,
  area = false,
  inputMode,
  maxLength,
  field,
}: {
  label: string;
  ariaLabel?: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  error?: string | null;
  area?: boolean;
  inputMode?: "numeric" | "decimal" | "email";
  maxLength?: number;
  /** Which required field this is, for "scroll to the first gap". */
  field?: LeagueField;
}) {
  const id = useId();
  const [focus, setFocus] = useState(false);
  // An error floats the label (boards I11/I15), so the field still says what it wants.
  const float = focus || value !== "" || Boolean(error);
  const cls = ["fld", "form", area && "area", error ? "err" : focus && "act"].filter(Boolean).join(" ");
  const common = {
    id,
    className: "v",
    value,
    "aria-label": ariaLabel ?? label,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error ? `${id}-err` : undefined,
    placeholder: float ? placeholder : label,
    maxLength,
    "data-field": field,
    onFocus: () => setFocus(true),
    onBlur: () => setFocus(false),
  } as const;
  return (
    <div className={cls}>
      {float && (
        <label className="lb" htmlFor={id}>
          {label}
        </label>
      )}
      <div className="box">
        {area ? (
          <textarea {...common} rows={3} onChange={(e) => onChange(e.target.value)} />
        ) : (
          <input
            {...common}
            inputMode={inputMode}
            type={inputMode === "email" ? "email" : "text"}
            autoComplete="off"
            onChange={(e) => onChange(e.target.value)}
          />
        )}
        {error && <Ic name="error" className="errc" />}
      </div>
      {error && (
        <div className="sup" id={`${id}-err`}>
          {error}
        </div>
      )}
    </div>
  );
}

/** "Starts on": the board's field with a native date input over it (the browser's own picker). */
function DateField({
  label,
  value,
  error,
  onChange,
  field,
}: {
  label: string;
  value: string | null;
  error: string | null;
  onChange: (v: string) => void;
  field: LeagueField;
}) {
  const id = useId();
  const cls = ["fld", "form", "datef", error && "err"].filter(Boolean).join(" ");
  return (
    <div className={cls}>
      {value && (
        <label className="lb" htmlFor={id}>
          {label}
        </label>
      )}
      <div className="box">
        <span className={value ? "v" : "ph"} aria-hidden="true">
          {startsOnLabel(value) ?? label}
        </span>
        {error ? <Ic name="error" className="errc" /> : <Ic name="event" className="tr" />}
        <input
          id={id}
          data-field={field}
          type="date"
          className="datein"
          value={value ?? ""}
          aria-label={label}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-err` : undefined}
          onClick={(e) => {
            try {
              e.currentTarget.showPicker?.();
            } catch {
              /* not allowed outside a gesture in some browsers; the native control still opens */
            }
          }}
          onChange={(e) => e.target.value && onChange(e.target.value)}
        />
      </div>
      {error && (
        <div className="sup" id={`${id}-err`}>
          {error}
        </div>
      )}
    </div>
  );
}

function AwardCard({
  award,
  index,
  onChange,
  onRemove,
}: {
  award: AwardDraft;
  index: number;
  onChange: (patch: Partial<AwardDraft>) => void;
  onRemove: () => void;
}): ReactNode {
  const name = award.name.trim() || `Award ${index + 1}`;
  return (
    <div className="award2" role="group" aria-label={name}>
      <TextField label="Award name" value={award.name} maxLength={LIMITS.awardName} onChange={(v) => onChange({ name: v })} />
      <div style={{ height: 7 }} />
      <TextField label="Cash (optional)" value={award.cash} inputMode="decimal" maxLength={12} onChange={(v) => onChange({ cash: amountInput(v) })} />
      <div className="tg">
        <button type="button" role="switch" aria-checked={award.trophy} className="tgsw" onClick={() => onChange({ trophy: !award.trophy })}>
          <span className={award.trophy ? "swl on" : "swl"} aria-hidden="true" />
          Trophy
        </button>
        <button type="button" className="rm" onClick={onRemove} aria-label={`Remove ${name}`}>
          Remove
        </button>
      </div>
    </div>
  );
}
