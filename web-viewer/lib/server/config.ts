/**
 * Server-only settings for the signed-in web app (docs/WEB-W1.md). Read lazily so tests can set
 * `process.env` per case, and so a missing secret fails the request that needs it instead of the
 * whole build.
 */

/** The web app's routes exist only when this is "true" (merging to master deploys to production). */
export function webAppEnabled(): boolean {
  return process.env.WEB_APP_ENABLED === "true";
}

export function isProduction(): boolean {
  return process.env.NODE_ENV === "production";
}

/** Encrypts the session cookie. At least 32 characters of random text. */
export function sessionSecret(): string {
  const secret = process.env.SESSION_SECRET ?? "";
  if (secret.length >= 32) return secret;
  if (!isProduction()) return "local-dev-session-secret-not-for-deployment!";
  throw new Error("SESSION_SECRET must be set (at least 32 characters).");
}

/** Shared with the backend (WEB_BFF_SECRET there) so it trusts the forwarded client IP. */
export function bffSecret(): string {
  return process.env.WEB_BFF_SECRET ?? (isProduction() ? "" : "local-dev-web-bff-secret");
}

/** Cloudflare Turnstile secret. Unset outside production means the bot check is off (tests, local). */
export function turnstileSecret(): string | null {
  return process.env.TURNSTILE_SECRET_KEY || null;
}

export function siteOrigin(): string {
  return new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://crichere.com").origin;
}
