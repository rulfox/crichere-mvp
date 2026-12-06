"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { blockerLine, canConfirmDelete, eraseDate, showDeleteMismatch } from "@/lib/account";
import { appApi, type DeletionStatus } from "@/lib/client/app-api";
import { hardNavigate } from "@/lib/client/navigate";
import { authApi } from "@/lib/client/web-api";
import { shortCode, tileColor } from "@/lib/league-ui";
import { Dialog } from "./Dialog";
import { Ic } from "./Ic";
import { ShellNav } from "./ShellNav";

type Screen = { kind: "loading" } | { kind: "can"; status: DeletionStatus } | { kind: "blocked"; status: DeletionStatus } | { kind: "error" };

/**
 * Delete account (W7 delete-phone, delete-desktop, delete-states; app DeleteAccountScreen.kt +
 * DeleteAccountViewModel.kt): the eligibility check on every visit, what is erased and kept, leagues
 * that pass to a co-organizer, the leagues that block it, and the typed-DELETE confirmation. On success
 * this browser's session ends and Sign in shows when the account will be erased.
 */
export function DeleteAccount() {
  const [screen, setScreen] = useState<Screen>({ kind: "loading" });
  const [dialog, setDialog] = useState<{ input: string; submitting: boolean; failed: boolean } | null>(null);

  const fetchStatus = useCallback(
    () =>
      appApi.deletionStatus().then((r) => {
        if (!r.ok) return setScreen({ kind: "error" });
        setScreen(r.data.blockers?.length ? { kind: "blocked", status: r.data } : { kind: "can", status: r.data });
      }),
    [],
  );
  // The eligibility check on every visit (app check() on entry).
  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);
  const check = useCallback(() => {
    setScreen({ kind: "loading" });
    fetchStatus();
  }, [fetchStatus]);

  async function confirm() {
    if (!dialog || !canConfirmDelete(dialog.input, dialog.submitting)) return;
    setDialog({ ...dialog, submitting: true, failed: false });
    const r = await appApi.requestDeletion();
    if (r.ok) {
      const on = r.data.purgeAfter ?? (screen.kind === "can" ? screen.status.erasesOn : undefined);
      await authApi.signOut();
      hardNavigate(on ? `/sign-in?deleted=${encodeURIComponent(on)}` : "/sign-in");
      return;
    }
    if (r.error.status === 409) {
      // Something now blocks it: the check shows which leagues.
      setDialog(null);
      check();
      return;
    }
    setDialog((d) => (d ? { ...d, submitting: false, failed: true } : d));
  }

  const erases = screen.kind === "can" && screen.status.erasesOn ? eraseDate(screen.status.erasesOn) : "";
  const action =
    screen.kind === "loading" ? (
      <button type="button" className="btn pri dis" disabled>
        Delete account
      </button>
    ) : screen.kind === "can" ? (
      <button type="button" className="btn pri dadel" onClick={() => setDialog({ input: "", submitting: false, failed: false })}>
        Delete account
      </button>
    ) : (
      <button type="button" className="btn out" onClick={check}>
        <Ic name="refresh" />
        {screen.kind === "blocked" ? "Check again" : "Retry"}
      </button>
    );

  return (
    <div className="shell" style={{ flex: 1 }}>
      <ShellNav pushed />
      <main className="content w7 asmain damain" id="main">
        <div className="flowbar asbar">
          <Link className="backbtn" href="/profile" aria-label="Back">
            <Ic name="arrow_back" />
          </Link>
          <h1>Delete account</h1>
        </div>
        <div className="wrap asw daw">
          <div className="lfact">
            <Link className="txtact" href="/profile">
              <Ic name="arrow_back" />
              My profile
            </Link>
          </div>
          <div className="dabody">
            {screen.kind === "loading" && (
              <div className="dacenter" role="status">
                <span className="spin g" style={{ width: 34, height: 34, borderWidth: 3 }} aria-hidden="true" />
                <p className="lead">Checking your leagues…</p>
              </div>
            )}
            {screen.kind === "error" && (
              <div className="dacenter" role="alert">
                <Ic name="cloud_off" className="big" />
                <h2>Couldn&apos;t check your account</h2>
                <p className="lead">Check your connection and try again. Nothing has been deleted.</p>
              </div>
            )}
            {screen.kind === "blocked" && (
              <>
                <h2 className="h-screen">You can&apos;t delete your account yet</h2>
                <p className="lead dalead">These leagues need you first. Sort them out, then come back and try again.</p>
                <div className="card dacard">
                  {(screen.status.blockers ?? []).map((b) => (
                    <div className="blocker" key={b.leagueId}>
                      <span className="llogo s40" style={{ background: tileColor(b.leagueId ?? "") }}>
                        {shortCode(b.leagueName ?? "")}
                      </span>
                      <div>
                        <div className="t">{b.leagueName}</div>
                        <div className="s">{blockerLine(b.reason ?? "")}</div>
                      </div>
                    </div>
                  ))}
                </div>
                <p className="disc danote">Nothing has changed on your account.</p>
              </>
            )}
            {screen.kind === "can" && (
              <>
                <h2 className="h-screen">Delete your account</h2>
                <p className="lead dalead">You&apos;ll be signed out on all your devices straight away.</p>
                <div className="notice warn danotice">
                  <Ic name="schedule" />
                  <div className="nb">Nothing is erased until {erases}. Sign in again before then and the deletion is cancelled.</div>
                </div>
                <div className="delsec">
                  <h3>Erased after {screen.status.gracePeriodDays ?? 14} days</h3>
                  <ul>
                    <li>Your phone number</li>
                    <li>Your profile and photo</li>
                    <li>Payment screenshots you uploaded</li>
                    <li>Leagues you follow</li>
                  </ul>
                </div>
                <div className="delsec">
                  <h3>Kept</h3>
                  <p className="lead">Auction results and rosters of leagues that already ran. Your name shows as:</p>
                  <span className="delname">
                    <span className="nav44 dasm">
                      <Ic name="person" />
                    </span>
                    Deleted user
                  </span>
                </div>
                {(screen.status.handovers ?? []).length > 0 && (
                  <div className="delsec">
                    <h3>Leagues you organize</h3>
                    <p className="lead dahand">When your account is erased, the earliest co-organizer becomes the organizer.</p>
                    <div className="card">
                      {(screen.status.handovers ?? []).map((h) => (
                        <div className="brow2" key={h.leagueId}>
                          <span className="llogo s40" style={{ background: tileColor(h.leagueId ?? "") }}>
                            {shortCode(h.leagueName ?? "")}
                          </span>
                          <div>
                            <div className="t">{h.leagueName}</div>
                            <div className="s">Passes to {h.newOrganizerName ?? "a co-organizer"}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
            <div className="daacts">
              {screen.kind === "can" && (
                <Link className="btn out dacancel" href="/profile">
                  Cancel
                </Link>
              )}
              {action}
            </div>
          </div>
        </div>
      </main>

      {dialog && (
        <Dialog
          title="Delete your account?"
          onClose={() => !dialog.submitting && setDialog(null)}
          actions={
            <>
              <button type="button" disabled={dialog.submitting} onClick={() => setDialog(null)}>
                Cancel
              </button>
              <button type="button" className="danger" disabled={!canConfirmDelete(dialog.input, dialog.submitting)} onClick={confirm}>
                {dialog.submitting ? "Deleting…" : "Delete account"}
              </button>
            </>
          }
        >
          <p>You&apos;ll be signed out on all your devices. Your account is erased on {erases} unless you sign in before then.</p>
          <div className={showDeleteMismatch(dialog.input) ? "fld err dafld" : "fld dafld"}>
            <label className="lb" htmlFor="da-confirm">
              Type DELETE to confirm
            </label>
            <div className="box">
              <input
                id="da-confirm"
                className="v mono"
                value={dialog.input}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                disabled={dialog.submitting}
                aria-invalid={showDeleteMismatch(dialog.input) ? true : undefined}
                aria-describedby="da-help"
                onChange={(e) => setDialog({ ...dialog, input: e.target.value, failed: false })}
                onKeyDown={(e) => {
                  if (e.key === "Enter") confirm();
                }}
              />
            </div>
            <div className="sup" id="da-help">
              {showDeleteMismatch(dialog.input) ? "Type it in capital letters: DELETE" : ""}
            </div>
          </div>
          {dialog.failed && (
            <p className="errtxt" role="alert">
              Couldn&apos;t delete your account. Check your connection and try again.
            </p>
          )}
        </Dialog>
      )}
    </div>
  );
}
