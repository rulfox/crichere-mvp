"use client";
/* eslint-disable @next/next/no-img-element -- the uploaded logo on our S3 host */

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { appApi } from "@/lib/client/app-api";
import { decodePhoto, encodeCrop, pickProblem, uploadToS3, type CropSquare } from "@/lib/client/photo";
import {
  CLAIM_NEEDS_PROOF,
  claimProblem,
  FRANCHISE_NAME_MAX,
  FRANCHISE_NAME_REQUIRED,
  leaguePath,
  LOGO_UPLOAD_PROBLEM,
  PAYMENT_DISCLAIMER,
  summaryLine,
  toDetailLeague,
  viewerOf,
  type DetailLeague,
  type Problem,
} from "@/lib/league-detail";
import { rupees, shortCode, tileColor, TILE_PALETTE } from "@/lib/league-ui";
import { useOnline } from "./AppChrome";
import { FlowFailed, FlowLoading, FlowPage } from "./FlowPage";
import { Ic } from "./Ic";
import { LeagueLogo } from "./LeagueCard";
import { ProblemBanner } from "./JoinLeague";
import { PayTo, ProofCard, ProofCheck, useFilePicker, useProofUpload } from "./PaymentParts";
import { PhotoCrop } from "./PhotoCrop";
import { useSnack } from "./Snack";

const tone = (seed: string) => `c${TILE_PALETTE.indexOf(tileColor(seed) as (typeof TILE_PALETTE)[number]) + 1}`;

type Logo = { status: "none" } | { status: "uploading" } | { status: "set"; url: string };

/**
 * Claim a franchise (docs/WEB-W3.md; app ClaimFranchiseScreen.kt). Name (required, 60 characters),
 * optional square logo, and the franchise fee's UPI payment + screenshot when there is one. The form
 * locks while claiming; success goes back to league detail ("You own …").
 */
export function ClaimFranchise({ id, me }: { id: string; me: string }) {
  const router = useRouter();
  const online = useOnline();
  const [league, setLeague] = useState<DetailLeague | null>(null);
  const [state, setState] = useState<"loading" | "failed" | "ready">("loading");
  const [name, setName] = useState("");
  const [nameFocus, setNameFocus] = useState(false);
  const [nameError, setNameError] = useState(false);
  const [logo, setLogo] = useState<Logo>({ status: "none" });
  const [cropping, setCropping] = useState<ImageBitmap | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [problem, setProblem] = useState<Problem | string | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const { snack, show } = useSnack();
  const upload = useProofUpload(useCallback(() => appApi.screenshotUploadUrl(id), [id]));
  const againProof = useFilePicker(upload.pick);
  const logoPicker = useFilePicker((file) => void pickLogo(file));

  const load = useCallback(async () => {
    setState("loading");
    const r = await appApi.league(id);
    if (!r.ok) {
      setState("failed");
      return;
    }
    const data = toDetailLeague(r.data);
    const viewer = viewerOf(data, me);
    if (viewer.myFranchise || viewer.isOrganizer) {
      router.replace(leaguePath(id));
      return;
    }
    setLeague(data);
    setState("ready");
  }, [id, me, router]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- first load
    void load();
  }, [load]);

  async function pickLogo(file: File) {
    if (pickProblem(file)) {
      setProblem("Choose a JPEG, PNG or WebP image up to 5 MB.");
      return;
    }
    try {
      setCropping(await decodePhoto(file));
    } catch {
      setProblem("Choose a JPEG, PNG or WebP image up to 5 MB.");
    }
  }

  async function applyLogo(square: CropSquare) {
    const image = cropping;
    if (!image) return;
    setCropping(null);
    setLogo({ status: "uploading" });
    try {
      const blob = await encodeCrop(image, square);
      image.close();
      const target = await appApi.franchiseLogoUploadUrl(id);
      if (!target.ok) throw new Error(target.error.code);
      const url = await uploadToS3(target.data, blob, () => {}, new AbortController().signal, "franchise-logo.jpg");
      setLogo({ status: "set", url });
    } catch {
      setLogo({ status: "none" });
      setProblem(LOGO_UPLOAD_PROBLEM);
    }
  }

  const fee = league?.franchiseFee && league.franchiseFee > 0 ? league.franchiseFee : null;
  const trimmed = name.trim();
  const locked = submitting;
  const canClaim = !submitting && online && trimmed !== "" && logo.status !== "uploading" && (fee === null || upload.url !== null);
  const showLabel = nameFocus || name !== "";

  async function claim() {
    if (!league) return;
    if (!trimmed) {
      setNameError(true);
      nameRef.current?.focus();
      return;
    }
    if (fee !== null && !upload.url) {
      setProblem(CLAIM_NEEDS_PROOF);
      return;
    }
    setProblem(null);
    setSubmitting(true);
    const r = await appApi.claim(league.id, {
      name: trimmed,
      logoUrl: logo.status === "set" ? logo.url : null,
      paymentScreenshotUrl: fee !== null ? upload.url : null,
    });
    if (r.ok) {
      router.replace(leaguePath(league.id));
      return;
    }
    setSubmitting(false);
    setProblem(claimProblem(r.error.code));
  }

  return (
    <FlowPage leagueId={id} leagueName={league?.name.trim() ?? null} title="Claim a franchise">
      {state === "loading" && <FlowLoading />}
      {state === "failed" && <FlowFailed onRetry={() => void load()} />}
      {state === "ready" && league && (
        <div className="jncols">
          <div className="jnleft">
            <div className="lsum o1">
              <LeagueLogo id={league.id} name={league.name} logoUrl={league.logoUrl} logoRemoved={league.logoRemoved} size="s40" />
              <div>
                <div className="n">{league.name.trim()}</div>
                <div className="s">{summaryLine(league)}</div>
              </div>
            </div>
            <div className={`fld o2${locked ? " dis" : nameError ? " err" : nameFocus ? " act" : ""}`}>
              {showLabel && (
                <label className="lb" htmlFor="cf-name">
                  Franchise name
                </label>
              )}
              <div className="box" style={locked || nameError || nameFocus ? undefined : { background: "#ffffff" }}>
                <input
                  id="cf-name"
                  ref={nameRef}
                  className="v"
                  value={name}
                  disabled={locked}
                  placeholder={showLabel ? undefined : "Franchise name"}
                  aria-label="Franchise name"
                  aria-invalid={nameError || undefined}
                  aria-describedby={nameError ? "cf-name-err" : undefined}
                  maxLength={FRANCHISE_NAME_MAX}
                  onFocus={() => setNameFocus(true)}
                  onBlur={() => setNameFocus(false)}
                  onChange={(e) => {
                    const next = e.target.value.slice(0, FRANCHISE_NAME_MAX);
                    setNameError(name !== "" && next.trim() === "");
                    setName(next);
                    setProblem(null);
                  }}
                />
                {nameError && <Ic name="error" className="errc" />}
              </div>
              {nameError && (
                <div className="sup" id="cf-name-err">
                  {FRANCHISE_NAME_REQUIRED}
                </div>
              )}
            </div>
            {!locked && (
              <div className="fcard o3">
                <div className="h">Logo</div>
                {logoPicker.input}
                <div className="cflogo">
                  {logo.status === "set" ? (
                    <button type="button" className={`llogo cfl ${tone(trimmed || league.id)}`} aria-label="Change logo" onClick={logoPicker.open}>
                      <img src={logo.url} alt="" />
                    </button>
                  ) : logo.status === "uploading" ? (
                    <span className="drop cfdrop" role="status" aria-label="Uploading logo">
                      <span className="spin g" style={{ width: 26, height: 26 }} aria-hidden="true" />
                    </span>
                  ) : trimmed ? (
                    <button type="button" className={`llogo cfl ${tone(trimmed)}`} aria-label="Add a logo" onClick={logoPicker.open}>
                      {shortCode(trimmed)}
                    </button>
                  ) : (
                    <button type="button" className="drop cfdrop" aria-label="Add a logo" onClick={logoPicker.open}>
                      <Ic name="add_photo_alternate" />
                    </button>
                  )}
                  <div>
                    <div className="pt">{logo.status === "set" || trimmed ? "Change logo" : "Franchise logo"}</div>
                    <div className="ps">Optional · square, shown on rosters and the auction</div>
                    {logo.status === "set" && (
                      <div className="proofacts">
                        <button type="button" style={{ color: "var(--errs)" }} onClick={() => setLogo({ status: "none" })}>
                          Remove logo
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
          <div className="jnright">
            {fee !== null ? (
              <div className="fcard o4">
                <div className="h">Franchise fee: {rupees(fee)}</div>
                <PayTo
                  upiId={league.organizerUpiId}
                  fee={fee}
                  leagueName={league.name}
                  kind="Franchise"
                  onCopied={(ok) => show(ok ? "UPI ID copied" : "Couldn't copy the UPI ID.", { ms: 3000 })}
                />
              </div>
            ) : (
              <div className="regcard o4">
                <Ic name="celebration" />
                <div>
                  <div className="t">No franchise fee</div>
                  <div className="s">Your franchise is added as soon as you claim it.</div>
                </div>
              </div>
            )}
            {fee !== null && !locked && (
              <div className="o5">
                <ProofCard upload={upload} />
              </div>
            )}
            {fee !== null && upload.url && !problem && !locked && (
              <p className="disc o6" style={{ margin: 0 }}>
                {PAYMENT_DISCLAIMER}
              </p>
            )}
            <div className="jnend o7">
              <ProblemBanner problem={problem} />
              <button
                type="button"
                className={submitting ? "btn pri busy" : canClaim ? "btn pri" : "btn pri dis"}
                disabled={!canClaim}
                onClick={() => void claim()}
              >
                {submitting && <span className="spin" aria-hidden="true" />}
                {submitting ? "Claiming…" : "Claim Franchise"}
              </button>
            </div>
          </div>
        </div>
      )}
      {cropping && (
        <PhotoCrop
          variant="logo"
          image={cropping}
          onBack={() => setCropping(null)}
          onChooseAnother={() => {
            setCropping(null);
            logoPicker.open();
          }}
          onDropFile={(file) => void pickLogo(file)}
          onUse={(square) => void applyLogo(square)}
        />
      )}
      {upload.checking && (
        <ProofCheck
          preview={upload.checking.preview}
          fee={fee}
          upiId={league?.organizerUpiId ?? null}
          onBack={upload.cancelCheck}
          onChooseAnother={() => {
            upload.cancelCheck();
            againProof.open();
          }}
          onUse={() => void upload.use()}
        />
      )}
      {againProof.input}
      {snack}
    </FlowPage>
  );
}
