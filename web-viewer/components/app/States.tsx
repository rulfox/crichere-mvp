"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Ic } from "./Ic";
import { SUSPENDED_PHONE_KEY } from "./SignInFlow";

/** Full-page states (boards W1 "other", W8). Copy from the boards. */

function Wordmark() {
  return (
    <div style={{ padding: "16px 20px", flex: "none" }}>
      <p className="wordmark">Crichere</p>
    </div>
  );
}

/** W1 "Starting · couldn't connect": the backend didn't answer. */
export function CouldNotConnect({ appOnly = false }: { appOnly?: boolean }) {
  const router = useRouter();
  return (
    <main
      id="main"
      style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", padding: "0 40px" }}
    >
      <span style={{ fontSize: 40, color: "var(--muted)" }}><Ic name="cloud_off" /></span>
      <h1 style={{ margin: "14px 0 0", font: "600 17px/22px var(--font-body), sans-serif" }}>
        {appOnly ? "Sign in from the app for now" : "Couldn't connect"}
      </h1>
      <p className="lead" style={{ marginTop: 6, fontSize: 13, lineHeight: "18px" }}>
        {appOnly
          ? "Signing in on the web is paused for a moment. The Crichere app works as usual."
          : "Check your internet connection and try again."}
      </p>
      <button className="btn out" style={{ marginTop: 20, width: "auto", padding: "0 24px" }} type="button" onClick={() => router.refresh()}>
        Try again
      </button>
    </main>
  );
}

/** W1 "Suspended · after a correct code". */
export function Suspended() {
  const [phone, setPhone] = useState<string | null>(null);
  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- sessionStorage only exists in the browser
      setPhone(sessionStorage.getItem(SUSPENDED_PHONE_KEY));
    } catch {
      // Leave the number out.
    }
  }, []);
  return (
    <main id="main" style={{ flex: 1, display: "flex", flexDirection: "column", padding: 24, maxWidth: 480, width: "100%", margin: "0 auto" }}>
      <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", gap: 14 }}>
        <div style={{ width: 56, height: 56, borderRadius: "50%", background: "var(--sv)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--muted)", fontSize: 28 }}>
          <Ic name="lock" />
        </div>
        <h1 style={{ margin: 0, font: "700 26px/31px var(--font-body), sans-serif" }}>Your account is suspended</h1>
        <p style={{ margin: 0, font: "400 16px/25px var(--font-body), sans-serif" }}>Contact hello@crichere.com.</p>
        {phone && <p style={{ margin: 0, font: "400 13px/1.4 var(--font-body), sans-serif", color: "var(--muted)" }}>{phone}</p>}
      </div>
      <Link className="btn out ink" href="/sign-in">Back to sign in</Link>
    </main>
  );
}

/** W8 "404 · page or league gone". */
export function NotFoundState({ appLive = true }: { appLive?: boolean }) {
  return (
    <>
      <Wordmark />
      <main id="main" className="empty2">
        <div className="big">404</div>
        <h1>This page isn&apos;t here</h1>
        <p>The link may be old, or the league was removed. Leagues you joined are still in My leagues.</p>
        <Link className="pill42 f" href={appLive ? "/leagues" : "/"} style={{ marginTop: 18 }}>Go to Leagues</Link>
      </main>
    </>
  );
}

/** W8 "Server error". */
export function ServerErrorState({ onRetry, status = 503 }: { onRetry: () => void; status?: number }) {
  return (
    <>
      <Wordmark />
      <main id="main" className="empty2">
        <span style={{ fontSize: 44, color: "var(--outline)" }}><Ic name="cloud_off" /></span>
        <h1>Something went wrong on our side</h1>
        <p>Nothing you did. Your leagues and bids are safe. Try again in a moment.</p>
        <button className="pill42 o" type="button" style={{ marginTop: 18 }} onClick={onRetry}>Try again</button>
        <div className="code">Error {status}</div>
      </main>
    </>
  );
}

/** W8 "Unsupported browser". */
export function UnsupportedState({ appUrl }: { appUrl: string }) {
  return (
    <>
      <Wordmark />
      <main id="main" className="empty2">
        <span style={{ fontSize: 44, color: "var(--outline)" }}><Ic name="browser_updated" /></span>
        <h1>Update your browser to use Crichere</h1>
        <p>This browser is too old for the live auction and sign-in. Update it, or use the Crichere app.</p>
        <a className="pill42 f" href={appUrl} style={{ marginTop: 18 }}>Get the app</a>
      </main>
    </>
  );
}
