import { useEffect, useRef, useState } from "react";

/**
 * Cloudflare Turnstile on Sign in (D13; board W1 "security check asks for a tap"). Runs with
 * `appearance: "interaction-only"`: most people never see it; when Cloudflare wants a tap, the
 * "Confirm you're a person" row appears with the widget in it. No site key (local, e2e) = no check.
 */

type TurnstileApi = {
  render: (el: HTMLElement, options: Record<string, unknown>) => string;
  reset: (id: string) => void;
  remove: (id: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const SCRIPT_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
let scriptPromise: Promise<void> | null = null;

function loadScript(): Promise<void> {
  if (window.turnstile) return Promise.resolve();
  scriptPromise ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT_SRC;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      scriptPromise = null;
      reject(new Error("turnstile"));
    };
    document.head.appendChild(script);
  });
  return scriptPromise;
}

export const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";

export function Turnstile({
  onToken,
  resetSignal,
}: {
  /** The current token, or null when there is none (expired, error, reset). */
  onToken: (token: string | null) => void;
  /** Change it to get a fresh token (after a failed send). */
  resetSignal: number;
}) {
  const host = useRef<HTMLDivElement>(null);
  const widget = useRef<string | null>(null);
  const tokenCallback = useRef(onToken);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    tokenCallback.current = onToken;
  }, [onToken]);

  useEffect(() => {
    if (!TURNSTILE_SITE_KEY) return;
    let cancelled = false;
    loadScript()
      .then(() => {
        if (cancelled || !host.current || !window.turnstile) return;
        widget.current = window.turnstile.render(host.current, {
          sitekey: TURNSTILE_SITE_KEY,
          action: "otp-send",
          appearance: "interaction-only",
          theme: "light",
          callback: (token: string) => tokenCallback.current(token),
          "expired-callback": () => tokenCallback.current(null),
          "error-callback": () => tokenCallback.current(null),
          "before-interactive-callback": () => setVisible(true),
          "after-interactive-callback": () => setVisible(false),
        });
      })
      .catch(() => tokenCallback.current(null));
    return () => {
      cancelled = true;
      if (widget.current && window.turnstile) window.turnstile.remove(widget.current);
      widget.current = null;
    };
  }, []);

  useEffect(() => {
    if (resetSignal > 0 && widget.current && window.turnstile) {
      tokenCallback.current(null);
      window.turnstile.reset(widget.current);
    }
  }, [resetSignal]);

  if (!TURNSTILE_SITE_KEY) return null;
  return (
    <div className="check" style={{ marginBottom: 12, flexWrap: "wrap", display: visible ? "flex" : "none" }}>
      <span>
        Confirm you&apos;re a person<small>Quick security check before we send a code.</small>
      </span>
      <div ref={host} />
    </div>
  );
}
