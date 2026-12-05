import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";
const apiOrigin = new URL(process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8080").origin;
const TURNSTILE = "https://challenges.cloudflare.com";

/**
 * Content-Security-Policy (docs/WEB-W1.md finding 6). Scripts may be inline because the landing
 * page is statically regenerated (no per-request nonce); session tokens never reach page scripts,
 * so this guards against framing, form hijacking and data going to other hosts. The browser talks
 * to this site, the API (public league data, the auction stream) and Cloudflare Turnstile.
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""} ${TURNSTILE}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self'",
  `connect-src 'self' ${apiOrigin} ${TURNSTILE}${isDev ? " ws:" : ""}`,
  `frame-src ${TURNSTILE}`,
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), payment=()" },
  ...(isDev ? [] : [{ key: "Strict-Transport-Security", value: "max-age=31536000" }]),
];

const nextConfig: NextConfig = {
  // The dev-only "Compiling..." badge is a role=status element that e2e role queries trip over.
  devIndicators: false,
  env: {
    // Open tabs compare this with /api/version to offer "A new version of Crichere is ready."
    NEXT_PUBLIC_BUILD_ID: process.env.RAILWAY_GIT_COMMIT_SHA ?? (isDev ? "dev" : `build-${Date.now()}`),
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
