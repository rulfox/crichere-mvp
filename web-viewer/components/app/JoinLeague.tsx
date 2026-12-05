"use client";
/* eslint-disable @next/next/no-img-element -- the person's own photo on our S3 host */

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { appApi, type Profile } from "@/lib/client/app-api";
import {
  JOIN_NEEDS_PROOF,
  joiningAsLine,
  joinProblem,
  leaguePath,
  PAYMENT_DISCLAIMER,
  summaryLine,
  toDetailLeague,
  viewerOf,
  type DetailLeague,
  type Problem,
} from "@/lib/league-detail";
import { rupees } from "@/lib/league-ui";
import { useOnline } from "./AppChrome";
import { FlowFailed, FlowLoading, FlowPage } from "./FlowPage";
import { Ic } from "./Ic";
import { LeagueLogo } from "./LeagueCard";
import { initials } from "./LeagueDetail";
import { PayTo, ProofCard, ProofCheck, useFilePicker, useProofUpload } from "./PaymentParts";
import { useSnack } from "./Snack";

/** "Joining as" card (join boards; app shows name and role). */
export function JoiningAs({ profile }: { profile: Profile | null }) {
  if (!profile) return null;
  return (
    <div className="fcard jnas">
      <div className="jnasl">Joining as</div>
      <div className="jnasrow">
        <span className="rav">
          {initials(profile.name)}
          {profile.photoUrl && !profile.photoRemoved && <img src={profile.photoUrl} alt="" />}
        </span>
        <div>
          <div className="jnasn">{profile.name ?? "You"}</div>
          <div className="disc" style={{ marginTop: 2 }}>
            {joiningAsLine(profile.playingRole ?? null, profile.battingStyle ?? null, profile.bowlingStyle ?? null)}
          </div>
        </div>
      </div>
    </div>
  );
}

export function ProblemBanner({ problem }: { problem: Problem | string | null }) {
  if (!problem) return null;
  const p = typeof problem === "string" ? { title: problem, detail: "" } : problem;
  return (
    <div className="notice err" role="alert">
      <Ic name="error" />
      <div>
        <div className="nt">{p.title}</div>
        {p.detail && <div className="nb">{p.detail}</div>}
      </div>
    </div>
  );
}

/**
 * Join as player (docs/WEB-W3.md; app JoinLeagueScreen.kt + PaymentProof.kt). Paid: pay the
 * organizer by UPI (QR on desktop, D21), attach the screenshot, Join. Free: Join straight away.
 * Success goes back to league detail, which shows "You're registered".
 */
export function JoinLeague({ id, me }: { id: string; me: string }) {
  const router = useRouter();
  const online = useOnline();
  const [league, setLeague] = useState<DetailLeague | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [state, setState] = useState<"loading" | "failed" | "ready">("loading");
  const [submitting, setSubmitting] = useState(false);
  const [problem, setProblem] = useState<Problem | string | null>(null);
  const { snack, show } = useSnack();
  const upload = useProofUpload(useCallback(() => appApi.screenshotUploadUrl(id), [id]));
  const again = useFilePicker(upload.pick);

  const load = useCallback(async () => {
    setState("loading");
    const [l, p] = await Promise.all([appApi.league(id), appApi.profile()]);
    if (p.ok) setProfile(p.data);
    if (!l.ok) {
      setState("failed");
      return;
    }
    const data = toDetailLeague(l.data);
    // Already on the list (or organizing): nothing to join here.
    const viewer = viewerOf(data, me);
    if (viewer.myPlayer || viewer.isOrganizer) {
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

  const fee = league?.playerFee && league.playerFee > 0 ? league.playerFee : null;
  const canJoin = !submitting && online && (fee === null || upload.url !== null);

  async function join() {
    if (!league) return;
    if (fee !== null && !upload.url) {
      setProblem(JOIN_NEEDS_PROOF);
      return;
    }
    setProblem(null);
    setSubmitting(true);
    const r = await appApi.join(league.id, fee !== null ? upload.url : null);
    if (r.ok) {
      router.replace(leaguePath(league.id));
      return;
    }
    setSubmitting(false);
    setProblem(joinProblem(r.error.code));
  }

  return (
    <FlowPage leagueId={id} leagueName={league?.name.trim() ?? null} title="Join as player">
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
            {fee !== null ? (
              <div className="fcard o2">
                <div className="h">Player fee: {rupees(fee)}</div>
                <PayTo
                  upiId={league.organizerUpiId}
                  fee={fee}
                  leagueName={league.name}
                  kind="Player"
                  onCopied={(ok) => show(ok ? "UPI ID copied" : "Couldn't copy the UPI ID.", { ms: 3000 })}
                />
              </div>
            ) : (
              <div className="regcard o2">
                <Ic name="celebration" />
                <div>
                  <div className="t">No entry fee</div>
                  <div className="s">You&apos;ll be added straight to the player pool.</div>
                </div>
              </div>
            )}
            {fee !== null && (
              <p className="disc o4" style={{ margin: 0 }}>
                {PAYMENT_DISCLAIMER}
              </p>
            )}
          </div>
          <div className="jnright">
            {fee !== null && (
              <div className="o3">
                <ProofCard upload={upload} disabled={submitting} />
              </div>
            )}
            <div className="o5">
              <JoiningAs profile={profile} />
            </div>
            <div className="jnend o6">
              <ProblemBanner problem={problem} />
              <button type="button" className={submitting ? "btn pri busy" : canJoin ? "btn pri" : "btn pri dis"} disabled={!canJoin} onClick={() => void join()}>
                {submitting && <span className="spin" aria-hidden="true" />}
                {submitting ? "Joining…" : "Join"}
              </button>
            </div>
          </div>
        </div>
      )}
      {upload.checking && (
        <ProofCheck
          preview={upload.checking.preview}
          fee={fee}
          upiId={league?.organizerUpiId ?? null}
          onBack={upload.cancelCheck}
          onChooseAnother={() => {
            upload.cancelCheck();
            again.open();
          }}
          onUse={() => void upload.use()}
        />
      )}
      {again.input}
      {snack}
    </FlowPage>
  );
}
