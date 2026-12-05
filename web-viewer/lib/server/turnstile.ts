import { isProduction, siteOrigin, turnstileSecret } from "./config";

/**
 * Cloudflare Turnstile check before an OTP is sent from the web (docs/WEB-W1.md, D13).
 *
 * This only guards the web form: the API itself stays callable without it, as it is for the app
 * (App Check is still off). It keeps scripted floods off the one form a bot is most likely to find.
 *
 * Without TURNSTILE_SECRET_KEY the check is skipped outside production (local runs, e2e) and fails
 * closed in production.
 */
export const TURNSTILE_ACTION = "otp-send";

const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

export type TurnstileOutcome = "ok" | "failed" | "unavailable";

export async function verifyTurnstile(
  token: string | null | undefined,
  clientIp: string | null,
  fetchImpl: typeof fetch = fetch,
): Promise<TurnstileOutcome> {
  const secret = turnstileSecret();
  if (!secret) return isProduction() ? "unavailable" : "ok";
  if (!token || token.length > 2048) return "failed";

  const form = new URLSearchParams({ secret, response: token });
  if (clientIp) form.set("remoteip", clientIp);
  let data: { success?: boolean; action?: string; hostname?: string };
  try {
    const response = await fetchImpl(VERIFY_URL, { method: "POST", body: form, signal: AbortSignal.timeout(5000) });
    if (!response.ok) return "unavailable";
    data = await response.json();
  } catch {
    return "unavailable";
  }
  if (data.success !== true) return "failed";
  // Cloudflare's test keys answer without our action/hostname; real keys always carry both.
  if (isProduction()) {
    if (data.action !== TURNSTILE_ACTION) return "failed";
    if (data.hostname !== new URL(siteOrigin()).hostname) return "failed";
  }
  return "ok";
}
