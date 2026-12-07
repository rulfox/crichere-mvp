import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";
const apiOrigin = new URL(process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8080").origin;
const TURNSTILE = "https://challenges.cloudflare.com";
// Profile photos are posted straight from the browser to the media bucket (docs/WEB-W2.md D17).
const mediaUploadOrigin = new URL(
  process.env.MEDIA_UPLOAD_ORIGIN ?? "https://crichere-media-prod.s3.ap-south-1.amazonaws.com",
).origin;

/**
 * Google Maps JavaScript + Geocoding (docs/WEB-W4.md D23): only when the browser key is set, the
 * hosts Google's Maps CSP guide lists are allowed. Without a key nothing widens.
 */
const MAPS = Boolean(process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY);
const mapsScript = MAPS ? " https://*.googleapis.com https://*.gstatic.com *.google.com https://*.ggpht.com *.googleusercontent.com blob:" : "";
const mapsImg = MAPS ? " https://*.googleapis.com https://*.gstatic.com *.google.com *.googleusercontent.com" : "";
const mapsConnect = MAPS ? " https://*.googleapis.com *.google.com https://*.gstatic.com data: blob:" : "";

/**
 * Web Push through Firebase (docs/WEB-PUSH.md D35): the SDK registers the browser with Firebase
 * Installations and FCM; only when the Firebase web config is set.
 */
const PUSH = Boolean(process.env.NEXT_PUBLIC_FIREBASE_API_KEY && process.env.NEXT_PUBLIC_FIREBASE_APP_ID);
const pushConnect = PUSH ? " https://firebaseinstallations.googleapis.com https://fcmregistrations.googleapis.com" : "";

/**
 * Content-Security-Policy (docs/WEB-W1.md finding 6). Scripts may be inline because the landing
 * page is statically regenerated (no per-request nonce); session tokens never reach page scripts,
 * so this guards against framing, form hijacking and data going to other hosts. The browser talks
 * to this site, the API (public league data, the auction stream) and Cloudflare Turnstile.
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""} ${TURNSTILE}${mapsScript}`,
  `style-src 'self' 'unsafe-inline'${MAPS ? " https://fonts.googleapis.com" : ""}`,
  `img-src 'self' data: blob: https: ${mediaUploadOrigin}${mapsImg}`,
  `font-src 'self'${MAPS ? " https://fonts.gstatic.com" : ""}`,
  `connect-src 'self' ${apiOrigin} ${mediaUploadOrigin} ${TURNSTILE}${mapsConnect}${pushConnect}${isDev ? " ws:" : ""}`,
  `frame-src ${TURNSTILE}${MAPS ? " *.google.com" : ""}`,
  ...(MAPS ? ["worker-src 'self' blob:"] : []),
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), payment=(), geolocation=(self)" },
  ...(isDev ? [] : [{ key: "Strict-Transport-Security", value: "max-age=31536000" }]),
];

const nextConfig: NextConfig = {
  // The dev-only "Compiling..." badge is a role=status element that e2e role queries trip over.
  devIndicators: false,
  env: {
    // Open tabs compare this with /api/version to offer "A new version of Crichere is ready."
    NEXT_PUBLIC_BUILD_ID: process.env.RAILWAY_GIT_COMMIT_SHA ?? (isDev ? "dev" : `build-${Date.now()}`),
  },
  // www.crichere.com → crichere.com (permanent): session cookies, CSP and the media bucket's CORS are all for the
  // apex host, so the site must only run there.
  async redirects() {
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "www.crichere.com" }],
        destination: "https://crichere.com/:path*",
        permanent: true,
      },
    ];
  },
  async headers() {
    // Signed-in pages hold one person's data: never kept by a shared cache (docs/WEB-W2.md).
    const noStore = [{ key: "Cache-Control", value: "private, no-store" }];
    return [
      { source: "/:path*", headers: securityHeaders },
      ...["/leagues", "/leagues/:id", "/leagues/:id/join", "/leagues/:id/claim", "/leagues/:id/edit", "/leagues/:id/auction-settings", "/leagues/:id/co-organizers", "/leagues/:id/auction", "/my-leagues", "/my-leagues/:path*", "/profile", "/profile/:path*", "/sign-in", "/suspended"].map(
        (source) => ({ source, headers: noStore }),
      ),
    ];
  },
};

export default nextConfig;
