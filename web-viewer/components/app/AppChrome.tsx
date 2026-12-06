"use client";

import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { SESSION_ENDED_EVENT, SUSPENDED_EVENT } from "@/lib/client/web-api";
import { Dialog } from "./Dialog";
import { Ic } from "./Ic";
import { useSnack } from "./Snack";
import { RESTORED_KEY, WELCOME_BACK } from "@/lib/account";

/**
 * Web-only states around every web-app page (boards W1 "other", W8):
 * - offline bar: "You're offline. ..." and `useOnline()` so screens pause their actions;
 * - "A new version of Crichere is ready." banner (replaces the app's Update screen);
 * - "You've been signed out" dialog when the session ends mid-page; Sign in comes back here;
 * - suspended mid-session goes to the Suspended screen.
 */

const OnlineContext = createContext(true);
export const useOnline = () => useContext(OnlineContext);

function subscribeOnline(callback: () => void) {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

const BUILD_ID = process.env.NEXT_PUBLIC_BUILD_ID ?? "dev";
const VERSION_CHECK_MS = 10 * 60 * 1000;

function useNewVersion(): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (BUILD_ID === "dev") return;
    let stopped = false;
    async function check() {
      if (stopped || document.visibilityState !== "visible") return;
      try {
        const response = await fetch("/api/version", { cache: "no-store" });
        const { buildId } = await response.json();
        if (!stopped && typeof buildId === "string" && buildId !== BUILD_ID) setReady(true);
      } catch {
        // Offline or deploying: try on the next tick.
      }
    }
    const timer = window.setInterval(check, VERSION_CHECK_MS);
    document.addEventListener("visibilitychange", check);
    return () => {
      stopped = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, []);
  return ready;
}

export function AppChrome({ children }: { children: ReactNode }) {
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
  const newVersion = useNewVersion();
  const [ended, setEnded] = useState(false);
  const router = useRouter();
  const pathname = usePathname();
  const { snack, show } = useSnack();

  // A sign-in that cancelled a pending account deletion: the app's one-time snackbar on the first screen.
  useEffect(() => {
    try {
      if (sessionStorage.getItem(RESTORED_KEY)) {
        sessionStorage.removeItem(RESTORED_KEY);
        show(WELCOME_BACK);
      }
    } catch {
      /* storage blocked: skip the note */
    }
  }, [show]);

  useEffect(() => {
    const onEnded = () => setEnded(true);
    const onSuspended = () => router.replace("/suspended");
    window.addEventListener(SESSION_ENDED_EVENT, onEnded);
    window.addEventListener(SUSPENDED_EVENT, onSuspended);
    return () => {
      window.removeEventListener(SESSION_ENDED_EVENT, onEnded);
      window.removeEventListener(SUSPENDED_EVENT, onSuspended);
    };
  }, [router]);

  const closeEnded = useCallback(() => setEnded(false), []);
  const signInAgain = () => {
    const here = pathname + window.location.search;
    router.push(`/sign-in?next=${encodeURIComponent(here)}`);
  };

  return (
    <OnlineContext.Provider value={online}>
      <a className="skip" href="#main">Skip to content</a>
      {newVersion && (
        <div className="banner" role="status">
          <Ic name="refresh" />
          <span>A new version of Crichere is ready.</span>
          <button type="button" onClick={() => window.location.reload()}>Reload</button>
        </div>
      )}
      {!online && (
        <div className="offbar" role="status">
          <Ic name="cloud_off" />
          <span>You&apos;re offline. Showing what was loaded last; changes are paused.</span>
        </div>
      )}
      {children}
      {snack}
      {ended && (
        <Dialog
          title="You've been signed out"
          onClose={closeEnded}
          actions={
            <>
              <button type="button" style={{ color: "var(--muted)" }} onClick={closeEnded}>Not now</button>
              <button type="button" onClick={signInAgain}>Sign in</button>
            </>
          }
        >
          <p>Your session ended. Sign in again with a code and you&apos;ll come back to this page.</p>
        </Dialog>
      )}
    </OnlineContext.Provider>
  );
}
