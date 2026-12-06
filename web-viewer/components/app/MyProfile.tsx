"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { PHOTO_CHANGE_FAILED, PHOTO_UNAVAILABLE } from "@/lib/account";
import { appApi, type Profile } from "@/lib/client/app-api";
import { hardNavigate } from "@/lib/client/navigate";
import { decodePhoto, encodeCrop, pickProblem, uploadToS3, type CropSquare } from "@/lib/client/photo";
import { forgetPushForSignOut } from "@/lib/client/push";
import { authApi } from "@/lib/client/web-api";
import { profileRowValue } from "@/lib/push";
import { BATTING_LABELS, BOWLING_LABELS, initials, ROLE_LABELS } from "@/lib/profile-form";
import { Dialog } from "./Dialog";
import { Ic } from "./Ic";
import { PhotoCrop } from "./PhotoCrop";
import { ScreenshotLightbox } from "./ScreenshotLightbox";
import { useModalFocus } from "./useModalFocus";
import { useSnack } from "./Snack";
import { usePush } from "./usePush";

const BAD_PICK = "Choose a JPEG, PNG or WebP photo up to 5 MB.";

/**
 * My profile (W7 boards Main, profile-desktop, profile-states; app OwnProfileScreen.kt +
 * OwnProfileViewModel.kt): photo (options sheet, or straight to the picker with none), the profile's
 * details, Blocked people, Edit profile, Log out after a confirmation, Delete account, legal links.
 * Notifications (this browser's push, docs/WEB-PUSH.md) shows On/Off and is hidden without push support.
 */
export function MyProfile() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [failed, setFailed] = useState(false);
  const [blockedCount, setBlockedCount] = useState<number | null>(null);
  const pushRow = profileRowValue(usePush());
  const [sheet, setSheet] = useState(false);
  const [viewing, setViewing] = useState(false);
  const [logout, setLogout] = useState(false);
  const [picked, setPicked] = useState<ImageBitmap | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [localPhoto, setLocalPhoto] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const { snack, show } = useSnack();

  const fetchAll = () => {
    appApi.profile().then((r) => {
      if (r.ok) setProfile(r.data);
      else setFailed(true);
    });
    appApi.blocks().then((r) => setBlockedCount(r.ok ? r.data.length : null));
  };
  useEffect(() => {
    fetchAll();
  }, []);
  function load() {
    setFailed(false);
    fetchAll();
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    if (pickProblem(file)) return show(BAD_PICK);
    try {
      setPicked(await decodePhoto(file));
    } catch {
      show(BAD_PICK);
    }
  }

  /** Upload, then the profile save that points at it (app changePhoto). */
  async function usePhoto(square: CropSquare) {
    if (!picked || !profile) return;
    const image = picked;
    setPicked(null);
    const blob = await encodeCrop(image, square);
    image.close();
    const preview = URL.createObjectURL(blob);
    setLocalPhoto(preview);
    setProgress(0);
    const target = await appApi.photoUploadUrl();
    if (!target.ok) {
      setProgress(null);
      setLocalPhoto(null);
      return show(target.error.code === "PHOTO_UPLOAD_UNAVAILABLE" ? PHOTO_UNAVAILABLE : PHOTO_CHANGE_FAILED);
    }
    try {
      const url = await uploadToS3(target.data, blob, setProgress, new AbortController().signal);
      const saved = await appApi.saveProfile({
        name: profile.name ?? "",
        photoUrl: url,
        state: profile.state ?? null,
        district: profile.district ?? null,
        playingRole: profile.playingRole ?? null,
        battingStyle: profile.battingStyle ?? null,
        bowlingStyle: profile.bowlingStyle ?? null,
      } as Parameters<typeof appApi.saveProfile>[0]);
      if (!saved.ok) throw new Error(saved.error.code);
      setProfile(saved.data);
    } catch {
      show(PHOTO_CHANGE_FAILED);
    } finally {
      setProgress(null);
      setLocalPhoto(null);
      URL.revokeObjectURL(preview);
    }
  }

  if (failed && !profile) {
    return (
      <div className="wrap w7 pfwrap">
        <div className="pfbar">
          <h1 className="h-page">My profile</h1>
        </div>
        <div className="pffail" role="alert">
          <Ic name="cloud_off" className="big" />
          <h2>Couldn&apos;t load your profile</h2>
          <p className="lead">Check your connection and try again.</p>
          <button type="button" className="pill42 o" onClick={load}>
            Retry
          </button>
        </div>
      </div>
    );
  }
  if (!profile) {
    return (
      <div className="wrap w7 pfwrap">
        <div className="pfbar">
          <h1 className="h-page">My profile</h1>
        </div>
        <div className="pswait" role="status" aria-label="Loading your profile">
          <span className="spin g" style={{ width: 34, height: 34, borderWidth: 3 }} aria-hidden="true" />
        </div>
      </div>
    );
  }

  const name = profile.name ?? "";
  const photo = localPhoto ?? (!profile.photoRemoved ? profile.photoUrl : null);
  const hasPhoto = !!photo;
  const details: [string, string | null | undefined][] = [
    ["State", profile.state],
    ["District", profile.district],
    ["Playing role", profile.playingRole ? ROLE_LABELS[profile.playingRole] : null],
    ["Batting style", profile.battingStyle ? BATTING_LABELS[profile.battingStyle] : null],
    ["Bowling style", profile.bowlingStyle ? BOWLING_LABELS[profile.bowlingStyle] : null],
  ];

  const head = (
    <div className="phead">
      <button
        type="button"
        className={hasPhoto ? "pav" : "pav none"}
        aria-label={hasPhoto ? "Profile photo options" : "Add a photo"}
        disabled={progress !== null}
        onClick={() => (hasPhoto ? setSheet(true) : fileInput.current?.click())}
      >
        {initials(name)}
        {/* eslint-disable-next-line @next/next/no-img-element -- the person's own photo or the upload preview */}
        {photo && <img src={photo} alt="" />}
        {progress !== null && <span className="pfscrim">{Math.round(progress * 100)}%</span>}
        <span className="cam">
          <Ic name={hasPhoto ? "photo_camera" : "add_a_photo"} />
        </span>
      </button>
      <h2 className="pname2">{name}</h2>
      {!hasPhoto && <p className="disc pfnophoto">Add a photo so organizers recognise you</p>}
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
  );

  return (
    <div className="wrap w7 pfwrap">
      <div className="pfbar">
        <h1 className="h-page">My profile</h1>
      </div>
      <div className="pfcols">
        <div className="card pfhead">{head}</div>
        <div className="pfbody">
          <div className="card">
            {details
              .filter(([, v]) => v)
              .map(([k, v]) => (
                <div className="kv" key={k}>
                  <span className="k">{k}</span>
                  <span className="v">{v}</span>
                </div>
              ))}
          </div>
          <div className="card pfgap">
            <Link className="lrow" href="/profile/blocked">
              <Ic name="block" />
              Blocked people
              {blockedCount !== null && blockedCount > 0 && <span className="cnt">{blockedCount}</span>}
              <Ic name="chevron_right" className={blockedCount ? "cv cvn" : "cv"} />
            </Link>
          </div>
          {pushRow !== null && (
            <div className="card pfgap">
              <Link className="lrow" href="/profile/notifications">
                <Ic name="notifications" />
                Notifications
                <span className="cnt">{pushRow}</span>
                <Ic name="chevron_right" className="cv" />
              </Link>
            </div>
          )}
          <div className="card pfgap">
            <Link className="lrow" href="/profile/edit">
              <Ic name="edit" />
              Edit profile
              <Ic name="chevron_right" className="cv" />
            </Link>
            <button type="button" className="lrow" onClick={() => setLogout(true)}>
              <Ic name="logout" />
              Log out
            </button>
            <Link className="lrow danger" href="/profile/delete">
              <Ic name="delete" />
              Delete account
            </Link>
          </div>
          <div className="legal">
            <Link href="/terms">Terms</Link>
            <Link href="/privacy">Privacy Policy</Link>
          </div>
        </div>
      </div>

      {sheet && <PhotoSheet onClose={() => setSheet(false)} onView={() => { setSheet(false); setViewing(true); }} onChoose={() => { setSheet(false); fileInput.current?.click(); }} />}
      {viewing && photo && <ScreenshotLightbox title={name || "Profile photo"} url={photo} onClose={() => setViewing(false)} onRefresh={async () => photo} />}
      {picked && (
        <PhotoCrop
          image={picked}
          onBack={() => {
            picked.close();
            setPicked(null);
          }}
          onChooseAnother={() => {
            picked.close();
            setPicked(null);
            fileInput.current?.click();
          }}
          onDropFile={(file) => {
            picked.close();
            setPicked(null);
            onFile(file);
          }}
          onUse={usePhoto}
        />
      )}
      {logout && (
        <Dialog
          title="Log out of Crichere?"
          onClose={() => setLogout(false)}
          actions={
            <>
              <button type="button" onClick={() => setLogout(false)}>
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  await forgetPushForSignOut();
                  await authApi.signOut();
                  hardNavigate("/sign-in");
                }}
              >
                Log out
              </button>
            </>
          }
        >
          <p>You&apos;ll need an SMS code to sign back in.</p>
        </Dialog>
      )}
      {snack}
    </div>
  );
}

/** Photo options (board N2): a bottom sheet on a phone, a small dialog from 600px. */
function PhotoSheet({ onClose, onView, onChoose }: { onClose: () => void; onView: () => void; onChoose: () => void }) {
  const ref = useRef<HTMLElement>(null);
  useModalFocus(ref, onClose);
  return (
    <>
      <div className="scrimd fixed pfscrimd" onClick={onClose} />
      <section ref={ref} className="sheetb pfsheet" role="dialog" aria-modal="true" aria-labelledby="pf-po" tabIndex={-1}>
        <div className="handle" />
        <h2 id="pf-po">Profile photo</h2>
        <p className="pfsub">Visible to organizers and franchises</p>
        <button type="button" className="lrow" onClick={onView}>
          <Ic name="visibility" />
          View photo
        </button>
        <button type="button" className="lrow" onClick={onChoose}>
          <Ic name="photo_library" />
          Choose new photo
        </button>
        <p className="disc pfreq">A photo is required for a complete profile, so it can be replaced but not removed.</p>
      </section>
    </>
  );
}
