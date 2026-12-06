"use client";

import { useRef, useState } from "react";
import { dismissAsk, enablePush } from "@/lib/client/push";
import { ASK_BODY, ASK_TITLE, IOS_SHEET_TITLE, myLeaguesCard } from "@/lib/push";
import { Ic } from "./Ic";
import { useModalFocus } from "./useModalFocus";
import { usePush } from "./usePush";

/** Blocked by the browser (W2 push-states "Blocked in the browser"; also the Notifications page, D37). */
export function PushBlocked({ style }: { style?: React.CSSProperties }) {
  return (
    <div className="notice warn pushblocked" role="status" style={style}>
      <Ic name="notifications_off" />
      <div>
        <div className="nt">Notifications are blocked</div>
        <div className="nb">
          To turn them on, allow notifications for crichere.com in your browser&apos;s site settings, then reload.
        </div>
      </div>
    </div>
  );
}

/**
 * The notifications ask on My leagues (boards W2 push-states / push-desktop; docs/WEB-PUSH.md D36–D37).
 * Turn on opens the browser prompt; Block answers with the blocked card; Not now hides it on this browser.
 */
export function PushCard({ hasLeagues }: { hasLeagues: boolean }) {
  const push = usePush();
  const [justBlocked, setJustBlocked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [howTo, setHowTo] = useState(false);
  const card = myLeaguesCard(push, hasLeagues, justBlocked);
  if (card === null) return null;
  if (card === "blocked") return <PushBlocked style={{ margin: "12px 0 4px" }} />;

  async function turnOn() {
    if (push.installForPush) return setHowTo(true);
    if (busy) return;
    setBusy(true);
    const r = await enablePush();
    setBusy(false);
    if (r.permission === "denied") setJustBlocked(true);
  }

  return (
    <div className="pushcard mylpush" role="region" aria-label={ASK_TITLE}>
      <Ic name="notifications_active" />
      <div style={{ flex: 1 }}>
        <div className="t">{ASK_TITLE}</div>
        <div className="b">{ASK_BODY}</div>
        <div className="a">
          <button type="button" className="y" onClick={turnOn} disabled={busy}>
            Turn on
          </button>
          <button type="button" className="n" onClick={dismissAsk}>
            Not now
          </button>
        </div>
      </div>
      {howTo && <IosHowTo onClose={() => setHowTo(false)} />}
    </div>
  );
}

/** iPhone: push needs the Home Screen app first (W2 push-states "iPhone · needs Add to Home Screen first", D39). */
function IosHowTo({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLElement>(null);
  useModalFocus(ref, onClose);
  return (
    <>
      <div className="scrimd fixed pushscrim" onClick={onClose} />
      <section ref={ref} className="sheetb pushhow" role="dialog" aria-modal="true" aria-labelledby="push-how" tabIndex={-1}>
        <div className="handle" />
        <h2 id="push-how">{IOS_SHEET_TITLE}</h2>
        <ol>
          <li>
            Tap <b>Share</b> in Safari&apos;s toolbar.
          </li>
          <li>
            Choose <b>Add to Home Screen</b>.
          </li>
          <li>
            Open Crichere from your Home Screen and tap <b>Turn on</b>.
          </li>
        </ol>
        <div className="pushhowact">
          <button type="button" className="btn out" onClick={onClose}>
            Got it
          </button>
        </div>
      </section>
    </>
  );
}
