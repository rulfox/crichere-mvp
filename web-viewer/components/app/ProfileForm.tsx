"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { BattingStyle, BowlingStyle, PlayingRole } from "@/lib/api";
import { appApi, type DistrictOption, type StateOption } from "@/lib/client/app-api";
import { hardNavigate } from "@/lib/client/navigate";
import {
  decodePhoto,
  encodeCrop,
  pickProblem,
  uploadCaption,
  uploadToS3,
  type CropSquare,
} from "@/lib/client/photo";
import {
  BATTING_LABELS,
  BOWLING_LABELS,
  bowlingApplies,
  EMPTY_PROFILE,
  firstMissingField,
  fromProfile,
  initials,
  isSaveEnabled,
  nameError,
  ROLE_LABELS,
  SAVE_FAILED_MESSAGE,
  toUpdate,
  withRole,
  withState,
  type ProfileField,
  type ProfileValues,
} from "@/lib/profile-form";
import { Ic } from "./Ic";
import { PhotoCrop } from "./PhotoCrop";

type Upload =
  | { kind: "idle" }
  | { kind: "uploading"; progress: number; name: string | null; bytes: number }
  | { kind: "failed"; message: string };

const BAD_PICK = "Choose a JPEG, PNG or WebP photo up to 5 MB.";

/**
 * Profile setup (boards W1 profile-*; app ProfileSetupScreen.kt + ProfileSetupViewModel.kt).
 * "Use my location" is left out on the web until W4 (docs/WEB-W2.md D16). The photo is cropped
 * in the browser and posted straight to S3 (D17).
 */
export function ProfileForm() {
  const [loading, setLoading] = useState(true);
  const [values, setValues] = useState<ProfileValues>(EMPTY_PROFILE);
  const [states, setStates] = useState<StateOption[]>([]);
  const [districts, setDistricts] = useState<DistrictOption[]>([]);
  const [nameErr, setNameErr] = useState<string | null>(null);
  const [saveErr, setSaveErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [initialField, setInitialField] = useState<ProfileField>("name");
  const [picked, setPicked] = useState<{ image: ImageBitmap; name: string } | null>(null);
  const [localPhoto, setLocalPhoto] = useState<string | null>(null);
  const [upload, setUpload] = useState<Upload>({ kind: "idle" });
  const [pickErr, setPickErr] = useState<string | null>(null);
  const [nameFocus, setNameFocus] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const abort = useRef<AbortController | null>(null);
  const lastBlob = useRef<{ blob: Blob; name: string } | null>(null);
  const fields = useRef<Partial<Record<ProfileField, HTMLElement | null>>>({});

  const loadDistricts = useCallback((stateCode: string) => {
    appApi.districts(stateCode).then((r) => setDistricts(r.ok ? r.data : []));
  }, []);

  useEffect(() => {
    Promise.all([appApi.profile(), appApi.states()]).then(([p, s]) => {
      const loaded = p.ok ? fromProfile(p.data) : EMPTY_PROFILE;
      const stateList = s.ok ? s.data : [];
      setValues(loaded);
      setStates(stateList);
      setInitialField(firstMissingField(loaded) ?? "name");
      const saved = loaded.state?.toLowerCase();
      const match = saved ? stateList.find((x) => x.name.toLowerCase() === saved) : undefined;
      if (match) loadDistricts(match.code);
      setLoading(false);
    });
  }, [loadDistricts]);

  // Bring the first missing field into view on load (the app scrolls, it doesn't focus: the first
  // Tab must still reach "Skip to content").
  useEffect(() => {
    if (!loading) fields.current[initialField]?.scrollIntoView({ block: "center" });
  }, [loading, initialField]);

  useEffect(() => () => abort.current?.abort(), []);

  const stateCode = useMemo(() => states.find((s) => s.name === values.state)?.code ?? null, [states, values.state]);

  async function onFile(file: File | undefined) {
    if (!file) return;
    setPickErr(null);
    if (pickProblem(file)) {
      setPickErr(BAD_PICK);
      return;
    }
    try {
      setPicked({ image: await decodePhoto(file), name: file.name });
    } catch {
      setPickErr(BAD_PICK);
    }
  }

  const startUpload = useCallback(async (blob: Blob, name: string) => {
    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    lastBlob.current = { blob, name };
    setUpload({ kind: "uploading", progress: 0, name, bytes: blob.size });
    const target = await appApi.photoUploadUrl();
    if (controller.signal.aborted) return;
    if (!target.ok) {
      setUpload({ kind: "failed", message: target.error.code });
      return;
    }
    try {
      const url = await uploadToS3(
        target.data,
        blob,
        (progress) => setUpload((u) => (u.kind === "uploading" ? { ...u, progress } : u)),
        controller.signal,
      );
      lastBlob.current = null;
      setValues((v) => ({ ...v, photoUrl: url }));
      setUpload({ kind: "idle" });
    } catch (e) {
      if (controller.signal.aborted || (e as Error).name === "AbortError") return;
      setUpload({ kind: "failed", message: (e as Error).message });
    }
  }, []);

  async function usePhoto(square: CropSquare) {
    if (!picked) return;
    const { image, name } = picked;
    setPicked(null);
    const blob = await encodeCrop(image, square);
    image.close();
    setLocalPhoto((old) => {
      if (old) URL.revokeObjectURL(old);
      return URL.createObjectURL(blob);
    });
    startUpload(blob, name);
  }

  function cancelUpload() {
    abort.current?.abort();
    lastBlob.current = null;
    setUpload({ kind: "idle" });
    setLocalPhoto((old) => {
      if (old) URL.revokeObjectURL(old);
      return null;
    });
  }

  function choosePhoto() {
    fileInput.current?.click();
  }

  async function save(event: { preventDefault: () => void }) {
    event.preventDefault();
    if (!isSaveEnabled(values, saving) || upload.kind === "uploading") return;
    const err = nameError(values.name);
    if (err) {
      setNameErr(err);
      fields.current.name?.focus();
      return;
    }
    setSaving(true);
    setSaveErr(null);
    const r = await appApi.saveProfile(toUpdate(values));
    if (r.ok && r.data.profileComplete) {
      // Full load so proxy.ts sees the updated cookie (complete profile → the tabs).
      hardNavigate("/leagues");
      return;
    }
    setSaving(false);
    if (!r.ok) setSaveErr(SAVE_FAILED_MESSAGE);
  }

  if (loading) {
    return (
      <div className="pswait" role="status" aria-label="Loading your profile">
        <span className="spin g" style={{ width: 34, height: 34, borderWidth: 3 }} aria-hidden="true" />
      </div>
    );
  }

  const hasImage = localPhoto !== null || values.photoUrl !== null;
  const failed = upload.kind === "failed";
  const canSave = isSaveEnabled(values, saving) && upload.kind !== "uploading";
  const shownPhoto = localPhoto ?? values.photoUrl;
  const nameShowsLabel = nameFocus || values.name !== "";

  return (
    <form className="sheet psform" aria-labelledby="ps-title" onSubmit={save} noValidate>
      <h1 className="h-screen" id="ps-title">
        Set up your profile
      </h1>
      <p className="lead" style={{ marginTop: 4, fontSize: 13, lineHeight: "18.2px" }}>
        So organizers know who&apos;s joining their league.
      </p>
      <div className="psgap" />

      <div className={nameErr ? "fld err" : nameFocus ? "fld act" : "fld"}>
        {nameShowsLabel && (
          <label className="lb" htmlFor="ps-name">
            Full name
          </label>
        )}
        <div className="box">
          <input
            id="ps-name"
            ref={(el) => {
              fields.current.name = el;
            }}
            className="v"
            value={values.name}
            placeholder={nameShowsLabel ? undefined : "Full name"}
            aria-label="Full name"
            aria-invalid={nameErr ? true : undefined}
            aria-describedby={nameErr ? "ps-name-err" : undefined}
            autoComplete="name"
            maxLength={100}
            onFocus={() => setNameFocus(true)}
            onBlur={() => setNameFocus(false)}
            onChange={(e) => {
              setValues((v) => ({ ...v, name: e.target.value }));
              setNameErr(null);
              setSaveErr(null);
            }}
          />
          {nameErr && <Ic name="error" className="errc" />}
        </div>
        <div className="sup" id="ps-name-err">
          {nameErr}
        </div>
      </div>

      <div
        className="photorow psphoto"
        ref={(el) => {
          fields.current.photo = el;
        }}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          if (upload.kind !== "uploading") onFile(e.dataTransfer.files[0]);
        }}
      >
        {!hasImage && !failed ? (
          <button type="button" className="photoadd" aria-label="Add a profile photo" onClick={choosePhoto}>
            <Ic name="add_a_photo" />
          </button>
        ) : (
          <button
            type="button"
            className={failed ? "photoimg failed" : "photoimg"}
            aria-label={upload.kind === "uploading" ? "Uploading photo" : "Change profile photo"}
            disabled={upload.kind === "uploading"}
            onClick={choosePhoto}
          >
            {failed ? (
              <Ic name="error" />
            ) : (
              <>
                {initials(values.name)}
                {shownPhoto && <img src={shownPhoto} alt="" />}
              </>
            )}
            {upload.kind === "uploading" && (
              <span className="scrim">{Math.round(upload.progress * 100)}%</span>
            )}
          </button>
        )}
        <div className="grow">
          {upload.kind === "uploading" ? (
            <>
              <div className="pt ink">Uploading photo…</div>
              <div className="ps mono" style={{ fontSize: 12 }}>
                {uploadCaption(upload.name, upload.bytes)}
              </div>
              <button type="button" className="pslink" onClick={cancelUpload}>
                Cancel
              </button>
            </>
          ) : failed ? (
            <>
              <div className="pt" style={{ color: "var(--errs)" }} role="alert">
                Couldn&apos;t upload the photo
              </div>
              <div className="psacts">
                <button
                  type="button"
                  style={{ color: "var(--primary)" }}
                  onClick={() => lastBlob.current && startUpload(lastBlob.current.blob, lastBlob.current.name)}
                >
                  Retry
                </button>
                <button type="button" style={{ color: "var(--muted)" }} onClick={choosePhoto}>
                  Choose another
                </button>
              </div>
            </>
          ) : hasImage ? (
            <>
              <div className="pt ink">Profile photo</div>
              <div className="ps">
                <span className="onphone">Tap to change</span>
                <span className="onwide">Choose a photo or drop one here · JPEG, PNG or WebP, up to 5 MB</span>
              </div>
            </>
          ) : (
            <>
              <div className="pt">
                Add a profile photo<span className="req"> *</span>
              </div>
              <div className="ps">
                <span className="onphone">Required to save · shown on rosters and auctions</span>
                <span className="onwide">Choose a photo or drop one here · JPEG, PNG or WebP, up to 5 MB</span>
              </div>
            </>
          )}
          {pickErr && (
            <div className="ps" style={{ color: "var(--err)" }} role="alert">
              {pickErr}
            </div>
          )}
        </div>
        <button type="button" className="btn out pschoose" onClick={choosePhoto} disabled={upload.kind === "uploading"}>
          Choose photo
        </button>
        <input
          ref={fileInput}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          hidden
          onChange={(e) => {
            onFile(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </div>

      <div className="grid2 psgrid">
        <Select
          label="State"
          value={values.state}
          options={states.map((s) => ({ value: s.name, label: s.name }))}
          refFor={(el) => (fields.current.state = el)}
          onChange={(name) => {
            const next = states.find((s) => s.name === name);
            setValues((v) => withState(v, name));
            setDistricts([]);
            if (next) loadDistricts(next.code);
          }}
        />
        <Select
          label="District"
          value={values.district}
          disabled={stateCode === null && values.state === null}
          options={districts.map((d) => ({ value: d.name, label: d.name }))}
          refFor={(el) => (fields.current.district = el)}
          onChange={(district) => setValues((v) => ({ ...v, district }))}
        />
        <Select
          label="Playing role"
          value={values.playingRole}
          options={Object.entries(ROLE_LABELS).map(([value, label]) => ({ value, label }))}
          refFor={(el) => (fields.current.role = el)}
          onChange={(role) => setValues((v) => withRole(v, role as PlayingRole))}
        />
        <Select
          label="Batting style"
          value={values.battingStyle}
          options={Object.entries(BATTING_LABELS).map(([value, label]) => ({ value, label }))}
          refFor={(el) => (fields.current.batting = el)}
          onChange={(style) => setValues((v) => ({ ...v, battingStyle: style as BattingStyle }))}
        />
        {bowlingApplies(values.playingRole) && (
          <Select
            label="Bowling style"
            value={values.bowlingStyle}
            options={Object.entries(BOWLING_LABELS).map(([value, label]) => ({ value, label }))}
            refFor={(el) => (fields.current.bowling = el)}
            onChange={(style) => setValues((v) => ({ ...v, bowlingStyle: style as BowlingStyle }))}
          />
        )}
      </div>

      <div className="savebar pssave">
        {saveErr && (
          <div className="errrow" role="alert" style={{ margin: "0 0 10px", fontSize: 12.5 }}>
            <Ic name="error" />
            <span>{saveErr}</span>
          </div>
        )}
        <button type="submit" className={canSave ? "btn pri" : "btn pri dis"} disabled={!canSave} aria-busy={saving}>
          {saving ? "Saving…" : "Save"}
        </button>
      </div>

      {picked && (
        <PhotoCrop
          image={picked.image}
          onBack={() => {
            picked.image.close();
            setPicked(null);
          }}
          onChooseAnother={() => {
            picked.image.close();
            setPicked(null);
            choosePhoto();
          }}
          onDropFile={(file) => {
            picked.image.close();
            setPicked(null);
            onFile(file);
          }}
          onUse={usePhoto}
        />
      )}
    </form>
  );
}

/**
 * The board's outlined select field (`.fld`) over a native <select>: keyboard, screen readers and
 * the phone's own picker come for free. Label floats once a value is chosen.
 */
function Select({
  label,
  value,
  options,
  disabled = false,
  onChange,
  refFor,
}: {
  label: string;
  value: string | null;
  options: { value: string; label: string }[];
  disabled?: boolean;
  onChange: (value: string) => void;
  refFor: (el: HTMLSelectElement | null) => void;
}) {
  const id = `ps-${label.toLowerCase().replace(/\s+/g, "-")}`;
  return (
    <div className={disabled ? "fld dis sel" : "fld sel"}>
      {value && (
        <label className="lb" htmlFor={id}>
          {label}
        </label>
      )}
      <div className="box">
        <select
          id={id}
          ref={refFor}
          className={value ? "v" : "ph"}
          value={value ?? ""}
          disabled={disabled}
          aria-label={label}
          onChange={(e) => onChange(e.target.value)}
        >
          <option value="" disabled hidden>
            {label}
          </option>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <Ic name="arrow_drop_down" className="tr" />
      </div>
    </div>
  );
}
