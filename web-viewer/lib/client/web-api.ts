import createClient, { type Middleware } from "openapi-fetch";
import type { paths } from "@/lib/api-types";

/**
 * The browser's side of the web app's API (docs/WEB-W1.md). Everything goes to this site: the
 * OTP routes under /api/auth and the backend under /api/v1 through the session proxy. Types come
 * from the backend's OpenAPI spec (D14, `npm run api:types`).
 */

/** Fired on `window` when the server says the session is gone; AppChrome shows the dialog. */
export const SESSION_ENDED_EVENT = "crichere:session-ended";
/** Fired when the account turns out to be suspended mid-session. */
export const SUSPENDED_EVENT = "crichere:suspended";

export type ApiError = {
  status: number;
  code: string;
  detail?: string;
  attemptsRemaining?: number;
  retryAfterSeconds?: number;
};

async function errorOf(response: Response): Promise<ApiError> {
  let body: Record<string, unknown> = {};
  try {
    body = await response.json();
  } catch {
    // Not JSON: fall back to the status.
  }
  return {
    status: response.status,
    code: typeof body.code === "string" ? body.code : response.status >= 500 ? "UNAVAILABLE" : "UNKNOWN",
    detail: typeof body.detail === "string" ? body.detail : undefined,
    attemptsRemaining: typeof body.attemptsRemaining === "number" ? body.attemptsRemaining : undefined,
    retryAfterSeconds: typeof body.retryAfterSeconds === "number" ? body.retryAfterSeconds : undefined,
  };
}

export const NETWORK_ERROR: ApiError = { status: 0, code: "NETWORK" };

function announce(code: string) {
  if (typeof window === "undefined") return;
  if (code === "SESSION_ENDED") window.dispatchEvent(new Event(SESSION_ENDED_EVENT));
  if (code === "ACCOUNT_SUSPENDED") window.dispatchEvent(new Event(SUSPENDED_EVENT));
}

export type Result<T> = { ok: true; data: T } | { ok: false; error: ApiError };

async function post<T>(path: string, body: unknown): Promise<Result<T>> {
  let response: Response;
  try {
    response = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      credentials: "same-origin",
    });
  } catch {
    return { ok: false, error: NETWORK_ERROR };
  }
  if (!response.ok) return { ok: false, error: await errorOf(response) };
  return { ok: true, data: response.status === 204 ? (undefined as T) : await response.json() };
}

export type OtpChallenge = { challengeId: string; expiresAt: string; resendAvailableAt: string };

export const authApi = {
  sendOtp: (phoneNumber: string, turnstileToken: string | null) =>
    post<OtpChallenge>("/api/auth/otp/send", { phoneNumber, turnstileToken }),
  resendOtp: (challengeId: string) => post<OtpChallenge>("/api/auth/otp/resend", { challengeId }),
  verifyOtp: (challengeId: string, code: string, termsAccepted: boolean) =>
    post<{ profileComplete: boolean; accountRestored: boolean }>("/api/auth/otp/verify", { challengeId, code, termsAccepted }),
  signOut: () => post<void>("/api/auth/logout", {}),
};

/** Turns SESSION_ENDED / ACCOUNT_SUSPENDED answers from the proxy into window events. */
const sessionWatch: Middleware = {
  async onResponse({ response }) {
    if (response.status === 401 || response.status === 403) {
      try {
        const body = await response.clone().json();
        if (typeof body?.code === "string") announce(body.code);
      } catch {
        // Not ours.
      }
    }
    return response;
  },
};

/** Typed client for `/api/v1/...` (the session proxy). */
export const api = createClient<paths>({ baseUrl: typeof window === "undefined" ? "http://localhost" : window.location.origin });
api.use(sessionWatch);
