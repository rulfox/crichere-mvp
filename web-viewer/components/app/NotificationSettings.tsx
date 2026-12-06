"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { disablePush, enablePush } from "@/lib/client/push";
import { SETTINGS_LINE, SETTINGS_NOTE, SETTINGS_TITLE, settingsView } from "@/lib/push";
import { Ic } from "./Ic";
import { PushBlocked } from "./PushCard";
import { ShellNav } from "./ShellNav";
import { useSnack } from "./Snack";
import { usePush } from "./usePush";

const noop = () => () => {};

/**
 * Notifications on this browser (board W7 blocked-notif-states "Web: notification settings"; docs/WEB-PUSH.md
 * D35–D37): a switch for this browser only; the blocked card when the browser blocks them; no push support
 * goes back to My profile (the row is hidden there too).
 */
export function NotificationSettings() {
  const push = usePush();
  const router = useRouter();
  const view = settingsView(push);
  const [busy, setBusy] = useState(false);
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  const { snack, show } = useSnack();

  // The first render is the server's "not supported"; only leave once the browser has answered.
  useEffect(() => {
    if (mounted && view === "hidden") router.replace("/profile");
  }, [mounted, view, router]);

  async function toggle() {
    if (busy) return;
    setBusy(true);
    if (view === "on") {
      if (!(await disablePush())) show("Couldn't turn off notifications. Try again.");
    } else {
      const r = await enablePush();
      if (r.permission === "granted" && !r.saved) show("Couldn't turn on notifications. Try again.");
    }
    setBusy(false);
  }

  const on = view === "on";
  return (
    <div className="shell" style={{ flex: 1 }}>
      <ShellNav pushed />
      <main className="content w7 asmain" id="main">
        <div className="flowbar asbar">
          <Link className="backbtn" href="/profile" aria-label="Back">
            <Ic name="arrow_back" />
          </Link>
          <h1>Notifications</h1>
        </div>
        <div className="wrap asw bpw">
          <div className="lfact">
            <Link className="txtact" href="/profile">
              <Ic name="arrow_back" />
              My profile
            </Link>
          </div>
          <h1 className="h-screen lfh">Notifications</h1>
          {view === "hidden" ? null : (
            <div className="ntbody">
              {view === "blocked" ? (
                <PushBlocked />
              ) : (
                <div className="card">
                  <div className="brow2">
                    <Ic name="notifications_active" />
                    <div style={{ flex: 1 }}>
                      <div className="t" id="nt-title">
                        {SETTINGS_TITLE}
                      </div>
                      <div className="s">{SETTINGS_LINE}</div>
                    </div>
                    <button
                      type="button"
                      className={on ? "toggle" : "toggle off"}
                      role="switch"
                      aria-checked={on}
                      aria-labelledby="nt-title"
                      disabled={busy}
                      onClick={toggle}
                    />
                  </div>
                </div>
              )}
              <p className="disc">{SETTINGS_NOTE}</p>
            </div>
          )}
        </div>
      </main>
      {snack}
    </div>
  );
}
