"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { hardNavigate } from "@/lib/client/navigate";
import { deletionNotice, RESTORED_KEY } from "@/lib/account";
import { authApi, type ApiError } from "@/lib/client/web-api";
import { groupPhone, maskPhone, sanitizePhone, toE164 } from "@/lib/phone";
import { useOnline } from "./AppChrome";
import { Ic } from "./Ic";
import { Turnstile } from "./Turnstile";

type FormEvent = { preventDefault: () => void };

/**
 * Sign in and Verify code (boards W1 signin-*, otp-*; copy and rules from the app's
 * PhoneEntryViewModel / OtpVerifyViewModel / BackendOtpClient). MSG91 path only (D13).
 */

export const SUSPENDED_PHONE_KEY = "crichere.suspendedPhone";

const MAX_RESENDS = 3;
const NETWORK_MESSAGE = "Couldn't reach the server. Check your connection and try again.";
const UNAVAILABLE_MESSAGE = "We couldn't send a code right now. Please try again later.";

/** The app's messages for each backend answer (BackendOtpClient.failureFor). */
export function messageFor(error: ApiError): string {
  switch (error.code) {
    case "NETWORK":
    case "BACKEND_UNREACHABLE":
      return NETWORK_MESSAGE;
    case "INVALID_PHONE_NUMBER":
      return "Enter a valid Indian mobile number.";
    case "OTP_RESEND_LIMIT":
      return "No more resends available. Please request a new code.";
    case "OTP_EXPIRED":
      return "This code has expired. Please request a new one.";
    case "RATE_LIMIT_EXCEEDED":
      return error.retryAfterSeconds && error.retryAfterSeconds > 0
        ? `Too many attempts. Please try again in ${error.retryAfterSeconds} seconds.`
        : "Too many attempts. Please try again later.";
    case "OTP_UNAVAILABLE":
    case "BOT_CHECK_UNAVAILABLE":
      return UNAVAILABLE_MESSAGE;
    case "BOT_CHECK_FAILED":
      return "The security check didn't pass. Please try again.";
    case "OTP_PROVIDER_APP_ONLY":
      return "Sign in from the Crichere app for now.";
    case "TERMS_NOT_ACCEPTED":
      return "Accept the Terms and Privacy Policy to create an account.";
    default:
      return error.status >= 500 ? UNAVAILABLE_MESSAGE : "Couldn't complete that. Please try again.";
  }
}

export function wrongCodeMessage(attemptsRemaining: number): string {
  return `Incorrect code. ${attemptsRemaining} ${attemptsRemaining === 1 ? "attempt" : "attempts"} remaining.`;
}

function mmss(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

function useNow(active: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [active]);
  return now;
}

function Hero() {
  return (
    <div className="side">
      <div className="hero">
        <div className="hero-in">
          <h1>Crichere</h1>
          <p>Local leagues, franchise auctions and your cricket profile.</p>
        </div>
      </div>
    </div>
  );
}

type Challenge = { id: string; resendAvailableAt: number };

export function SignInFlow({ next, deletedOn = null }: { next: string | null; deletedOn?: string | null }) {
  const [deletionNote, setDeletionNote] = useState(deletedOn);
  const online = useOnline();
  const [step, setStep] = useState<"phone" | "code">("phone");

  // Sign in
  const [phone, setPhone] = useState("");
  const [terms, setTerms] = useState(false);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [lockout, setLockout] = useState(false);
  const [botToken, setBotToken] = useState<string | null>(null);
  const [botReset, setBotReset] = useState(0);

  // Verify
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendsUsed, setResendsUsed] = useState(0);
  const [snack, setSnack] = useState<string | null>(null);
  const codeInput = useRef<HTMLInputElement>(null);
  const phoneInput = useRef<HTMLInputElement>(null);

  const now = useNow(step === "code");
  const cooldown = challenge ? Math.max(0, Math.ceil((challenge.resendAvailableAt - now) / 1000)) : 0;
  const exhausted = resendsUsed >= MAX_RESENDS;
  const needsBotToken = Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY);
  const canSend = terms && !sending && online && (!needsBotToken || botToken !== null);

  useEffect(() => {
    if (!snack) return;
    const timer = window.setTimeout(() => setSnack(null), 4000);
    return () => window.clearTimeout(timer);
  }, [snack]);

  // Focus follows the step change, but not on first load: the first Tab on a page must reach
  // "Skip to content" (W8 keyboard rules). Compares with the previous step rather than a one-shot
  // flag, so Strict Mode's double-run of effects on mount can't steal focus.
  const prevStep = useRef(step);
  useEffect(() => {
    if (prevStep.current === step) return;
    prevStep.current = step;
    if (step === "code") codeInput.current?.focus();
    else phoneInput.current?.focus();
  }, [step]);

  const onBotToken = useCallback((token: string | null) => setBotToken(token), []);

  async function send(event: FormEvent) {
    event.preventDefault();
    if (!canSend) return;
    const e164 = toE164(phone);
    if (!e164) {
      setPhoneError("Enter a valid 10-digit mobile number.");
      return;
    }
    setSending(true);
    setPhoneError(null);
    const result = await authApi.sendOtp(e164, botToken);
    setSending(false);
    if (!result.ok) {
      setPhoneError(messageFor(result.error));
      setBotReset((n) => n + 1);
      return;
    }
    setLockout(false);
    setChallenge({ id: result.data.challengeId, resendAvailableAt: Date.parse(result.data.resendAvailableAt) });
    setCode("");
    setCodeError(null);
    setResendsUsed(0);
    setStep("code");
  }

  function backToPhone(options: { lockout?: boolean; error?: string | null } = {}) {
    setStep("phone");
    setChallenge(null);
    setCode("");
    setCodeError(null);
    setLockout(options.lockout ?? false);
    setPhoneError(options.error ?? null);
    setBotToken(null);
  }

  async function verify(event: FormEvent) {
    event.preventDefault();
    if (!challenge || verifying || !online) return;
    if (code.length !== 6) {
      setCodeError("Enter the 6-digit code.");
      return;
    }
    setVerifying(true);
    setCodeError(null);
    const result = await authApi.verifyOtp(challenge.id, code, terms);
    if (result.ok) {
      if (result.data.accountRestored) {
        try {
          sessionStorage.setItem(RESTORED_KEY, "1");
        } catch {
          /* storage blocked: skip the note */
        }
      }
      const target = result.data.profileComplete ? (next ?? "/leagues") : "/profile/setup";
      hardNavigate(target);
      return;
    }
    setVerifying(false);
    const error = result.error;
    if (error.code === "ACCOUNT_SUSPENDED") {
      try {
        sessionStorage.setItem(SUSPENDED_PHONE_KEY, maskPhone(phone));
      } catch {
        // The screen just leaves the number out.
      }
      hardNavigate("/suspended");
      return;
    }
    if (error.code === "INVALID_OTP") {
      const left = Math.max(0, error.attemptsRemaining ?? 0);
      if (left <= 0) {
        backToPhone({ lockout: true });
        return;
      }
      setCodeError(wrongCodeMessage(left));
      return;
    }
    if (error.code === "OTP_EXPIRED") {
      backToPhone({ error: messageFor(error) });
      return;
    }
    setCodeError(error.code === "NETWORK" ? messageFor(error) : error.status >= 500 ? "Couldn't verify the code right now. Please try again." : messageFor(error));
  }

  async function resend() {
    if (!challenge || resending || verifying || exhausted || cooldown > 0 || !online) return;
    setResending(true);
    setCodeError(null);
    const result = await authApi.resendOtp(challenge.id);
    setResending(false);
    if (!result.ok) {
      setCodeError(messageFor(result.error));
      if (result.error.code === "OTP_RESEND_LIMIT") setResendsUsed(MAX_RESENDS);
      return;
    }
    setChallenge({ id: result.data.challengeId, resendAvailableAt: Date.parse(result.data.resendAvailableAt) });
    setResendsUsed((n) => n + 1);
    setCode("");
    setSnack(`New code sent to ${groupPhone(phone)}`);
  }

  if (step === "phone") {
    return (
      <div className="split">
        <Hero />
        <main className="main" id="main">
          <form className="formcol" aria-labelledby="si" onSubmit={send} noValidate>
            {deletionNote && !lockout && (
              <div className="notice warn" style={{ marginBottom: 14 }} role="status">
                <Ic name="schedule" />
                <div className="nb" style={{ margin: 0 }}>
                  {deletionNotice(deletionNote)}
                </div>
                <button type="button" className="x" aria-label="Dismiss" onClick={() => setDeletionNote(null)}>
                  <Ic name="close" />
                </button>
              </div>
            )}
            {lockout && (
              <div className="notice warn" style={{ marginBottom: 14 }} role="alert">
                <Ic name="lock_clock" />
                <div>
                  <div className="nt">Too many incorrect attempts</div>
                  <div className="nb">For your security, request a new code to continue.</div>
                </div>
              </div>
            )}
            <h2 className="h-signin" id="si">Sign in</h2>
            <p className="lead" style={{ marginTop: 14 }}>Enter your phone number to receive a verification code.</p>
            <label className={`phonef${phoneError ? " err" : ""}${sending ? " off" : ""}`} style={{ marginTop: 14 }}>
              <span className="sr">Mobile number</span>
              <input
                ref={phoneInput}
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                placeholder="10-digit mobile number"
                value={groupPhone(phone)}
                disabled={sending}
                aria-invalid={phoneError ? true : undefined}
                aria-describedby={phoneError ? "phone-error" : undefined}
                onChange={(e) => {
                  setPhone(sanitizePhone(e.target.value));
                  setPhoneError(null);
                }}
              />
              {phoneError && <Ic name="error" className="" />}
            </label>
            {phoneError && (
              <p className="errtxt" id="phone-error" role="alert">{phoneError}</p>
            )}
            <div className="grow" />
            <div style={{ marginTop: 28 }}>
              <Turnstile onToken={onBotToken} resetSignal={botReset} />
            </div>
            <div className="terms">
              <button
                type="button"
                className={`cb${terms ? " on" : ""}`}
                role="checkbox"
                aria-checked={terms}
                aria-labelledby="terms-text"
                onClick={() => setTerms((t) => !t)}
              >
                {terms && <Ic name="check" />}
              </button>
              <span id="terms-text">
                I agree to the <a href="/terms" target="_blank" rel="noopener">Terms</a> and{" "}
                <a href="/privacy" target="_blank" rel="noopener">Privacy Policy</a>, and I am 18 or older.
              </span>
            </div>
            <button className={`btn pri${sending ? " busy" : ""}`} style={{ marginTop: 14 }} type="submit" disabled={!canSend}>
              {sending ? (
                <>
                  <span className="spin" />
                  Sending code…
                </>
              ) : (
                "Send code"
              )}
            </button>
          </form>
        </main>
      </div>
    );
  }

  const wrong = codeError !== null;
  return (
    <div className="split nohero">
      <Hero />
      <main className="main" id="main">
        <form className="formcol" aria-labelledby="vc" onSubmit={verify} noValidate>
          <button
            type="button"
            className="backbtn"
            style={{ margin: "0 0 8px -12px" }}
            aria-label="Back to sign in"
            disabled={verifying}
            onClick={() => backToPhone()}
          >
            <Ic name="arrow_back" className="" />
          </button>
          <h2 className="h-screen" id="vc">Enter verification code</h2>
          <p className="lead" style={{ marginTop: 10 }}>
            We sent a 6-digit code by SMS to <span className="mono">{groupPhone(phone)}</span>.
            {!verifying && (
              <>
                {" "}
                <a href="#" onClick={(e) => { e.preventDefault(); backToPhone(); }}>Edit</a>
              </>
            )}
          </p>
          <div className={`codew${wrong ? " err" : ""}${verifying ? " off" : ""}`} style={{ marginTop: 18 }}>
            <label className="lb" htmlFor="otp">6-digit code</label>
            <div className="codef">
              <input
                id="otp"
                ref={codeInput}
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={code}
                disabled={verifying}
                aria-invalid={wrong || undefined}
                aria-describedby={wrong ? "otp-error" : undefined}
                onChange={(e) => {
                  setCode(e.target.value.replace(/\D/g, "").slice(0, 6));
                  setCodeError(null);
                }}
              />
              <span className="cnt" aria-hidden="true">{code.length}/6</span>
            </div>
          </div>
          {codeError && (
            <div className="errrow" id="otp-error" role="alert">
              <Ic name="error" />
              <span>{codeError}</span>
            </div>
          )}
          {exhausted ? (
            <div className="notice err" style={{ marginTop: 20 }}>
              <Ic name="block" />
              <div>
                <div className="nt">No more codes available for this number.</div>
                <div className="nb">You can still enter the last code sent, or start over.</div>
              </div>
            </div>
          ) : cooldown > 0 || verifying ? (
            <p className="resend" style={{ marginBottom: 0 }}>
              Resend in <span className="mono">{mmss(cooldown)}</span>
              {resendsUsed > 0 && !verifying ? ` · ${resendsUsed}/${MAX_RESENDS} used` : ""}
            </p>
          ) : (
            <p className="resend" style={{ marginBottom: 0 }}>
              <button type="button" onClick={resend} disabled={resending || !online}>
                Resend code ({resendsUsed}/{MAX_RESENDS} used)
              </button>
            </p>
          )}
          <div className="grow" />
          {snack && (
            <div className="snack" role="status" style={{ marginTop: 22 }}>{snack}</div>
          )}
          {exhausted && (
            <button type="button" className="btn out" style={{ marginTop: 20 }} onClick={() => backToPhone()}>
              Request a new code
            </button>
          )}
          <button
            className={`btn pri${verifying ? " busy" : ""}`}
            style={{ marginTop: exhausted ? 20 : 32 }}
            type="submit"
            disabled={verifying || code.length !== 6 || !online}
          >
            {verifying ? (
              <>
                <span className="spin" />
                Verifying…
              </>
            ) : (
              "Verify"
            )}
          </button>
        </form>
      </main>
    </div>
  );
}
