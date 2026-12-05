/**
 * Where to go after signing in (`/sign-in?next=...`). Only a path on this site is accepted, so the
 * parameter can't send someone to another site (open redirect): it must start with one "/", never
 * "//" or "/\" (both mean another host to a browser), contain no control characters or scheme, and
 * not point back at sign-in.
 */
export function safeNext(value: string | null | undefined): string | null {
  if (!value || value.length > 512) return null;
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return null;
  if (/[\u0000-\u001f\u007f\\]/.test(value)) return null;
  let parsed: URL;
  try {
    parsed = new URL(value, "https://crichere.invalid");
  } catch {
    return null;
  }
  if (parsed.origin !== "https://crichere.invalid") return null;
  if (parsed.pathname === "/sign-in" || parsed.pathname.startsWith("/api/")) return null;
  return parsed.pathname + parsed.search + parsed.hash;
}
