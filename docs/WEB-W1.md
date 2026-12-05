# Web W1: foundation and sign in

Build phase W1 of the web app (`docs/WEB-PARITY.md` sections 8 and 9). Branch `web-app`. Code: `web-viewer/`
(Next.js 16.5) plus one backend filter. Decisions continue the WEB-PARITY numbering (D11 onwards).

> Written 2026-12-05 from the code after a session reset: the code comments already pointed here. Finding numbers
> follow the references in the code (2, 3, 5, 6, 7); 1 and 4 are filled in from what the code guards against.

## 1. Scope

- App shell: bottom bar (<600), 88px rail (600-1023), sidebar (>=1024), skip link, offline bar, "new version" banner.
- Sign in (phone + OTP), verify code, profile setup redirect, suspended screen, session ended.
- States: 404 (`app/not-found.tsx`), server error (`app/error.tsx`, `app/global-error.tsx`), unsupported browser
  (`/unsupported`).
- Placeholder pages for the tabs: `/leagues`, `/my-leagues`, `/profile` (real content is W2).
- `/leagues/<id>` stays the existing public viewer for now.
- Everything is behind `WEB_APP_ENABLED=true`. Off: app pages and routes answer 404, `proxy.ts` does nothing.
  Merging to master deploys, so production stays off until this is turned on.

## 2. Decisions

| # | Decision | Why |
|---|---|---|
| D11 | **Backend-for-frontend session.** The browser never holds a token. The backend's access + refresh tokens live in one encrypted cookie `__Host-crichere_session` (JWE `dir`/A256GCM, key = SHA-256 of `SESSION_SECRET`), HttpOnly, Secure, SameSite=Lax, path `/`, 30 days. Signed-in API calls go to this site's `/api/v1/<path>` (`lib/server/api-proxy.ts`), which adds the access token. | A token in page scripts or localStorage can be stolen by any script injection; the cookie can't be read by scripts. Same origin also means no CORS for signed-in calls. |
| D12 | **Forwarded client IP with a shared key.** The web server sends `X-Crichere-Client-Ip` + `X-Crichere-Web-Key` (`WEB_BFF_SECRET`); backend `WebClientIpFilter` trusts the IP only when the key matches (constant-time) and the value is an IP literal. Blank secret: header ignored. | All web traffic arrives from one server; without this every per-IP limit (OTP send 20/hr, verify 60/hr, session 20/hr) is shared by every web user. Railway's X-Real-IP trust range doesn't cover private-network calls. |
| D13 | **Cloudflare Turnstile before OTP send on the web only** (`lib/server/turnstile.ts`, action `otp-send`, hostname checked in production). No key: skipped outside production, fails closed in production. | The web form is the place a bot finds first; the API itself stays as it is for the app (App Check still off). |
| D14 | **API types from the backend's OpenAPI spec.** `openapi/crichere.json` (springdoc `/v3/api-docs` of the backend) → `npm run api:types` → `lib/api-types.ts`; client uses `openapi-fetch`. | One source of truth for request/response shapes instead of hand-written types. |

## 3. Security analysis (findings and fixes)

| # | Finding | Fix |
|---|---|---|
| 1 | Per-IP rate limits collapse to one bucket for all web users. | D12 (`WebClientIp.kt`, `lib/server/backend.ts`). A caller without the key can't choose its own bucket. The web server reads the visitor IP only from Railway's `X-Real-IP` in production (the edge overwrites it, verified in PHASE20); the left-most `X-Forwarded-For` hop is client-written, so it is used only outside production. Non-IP values are dropped. |
| 2 | Refresh-token rotation + reuse detection: parallel requests with the same old cookie could each refresh, the browser keeps a replaced token, and the next refresh is treated as theft (every session revoked). | Single-flight refresh (`lib/server/refresh.ts`): one backend call per old token, the answer cached 60s on `globalThis`. Assumes one web replica; the backend's 60s grace covers more. |
| 3 | Server components can't set cookies, so a page render can't save a refreshed session. | `proxy.ts` refreshes 60s before expiry on every page and app route, passes the new cookie to the request and the browser. `api-proxy.ts` also retries once on a 401. |
| 4 | Open redirect through `/sign-in?next=`. | `lib/next-path.ts` `safeNext()`: one leading `/`, no `//` or `/\`, no control characters, same origin after parsing, not `/sign-in` or `/api/`, max 512 chars. Applied in the sign-in page and `proxy.ts`. |
| 5 | CSRF on the cookie session. | SameSite=Lax plus an Origin check on every POST/PUT/PATCH/DELETE (`lib/server/http.ts` `sameOrigin`); missing Origin is refused (403 `CROSS_ORIGIN`). |
| 6 | Framing, form hijacking, data sent to other hosts. | CSP + security headers in `next.config.ts`: `frame-ancestors 'none'`, `form-action 'self'`, `connect-src` only this site, the API origin and Turnstile; HSTS in production. `script-src` keeps `'unsafe-inline'` because the landing page is statically regenerated (no per-request nonce); tokens never reach page scripts. |
| 7 | The session proxy could reach backend areas the web must not. | `api-proxy.ts` refuses `admin/**` and `auth/**`, rejects `.`/`..`/slashes in segments, forwards only an allowlist of headers (incoming cookies and Authorization dropped), 1 MB body cap. |
| 8 | Body size checked only after buffering: a chunked body without `Content-Length` was read whole before the cap. | `readBodyCapped` (`lib/server/http.ts`) counts bytes while streaming and stops past the cap; used by the proxy (1 MB) and `readJson` (4 KB). Found by the push security review, 2026-12-05. |

Errors the web routes send never contain tokens (`webError`, `Cache-Control: no-store`).

## 4. Configuration

| Variable | Where | Notes |
|---|---|---|
| `WEB_APP_ENABLED` | web | `"true"` turns the app on. |
| `SESSION_SECRET` | web | >=32 chars; required in production (request fails without it), dev fallback locally. |
| `WEB_BFF_SECRET` | web + backend | Same value both sides. Backend dev profile default `local-dev-web-bff-secret` (not secret). |
| `TURNSTILE_SECRET_KEY`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | web | Unset outside production = bot check off. |
| `NEXT_PUBLIC_BUILD_ID` | web (build) | From `RAILWAY_GIT_COMMIT_SHA`; open tabs compare it with `/api/version` to show "A new version of Crichere is ready." |

### Production status (Railway, 2026-12-05)

- W1 reached `master` in PR #16. PR #15 had been merged into `web-design` seconds after #14 went to master, so
  its commits never reached master; #16 carried the same two commits.
- Set on `production` (values only in Railway): web-viewer `SESSION_SECRET`, `WEB_BFF_SECRET`; backend
  `WEB_BFF_SECRET` (same value).
- Turnstile widget for `crichere.com` created by the owner; `NEXT_PUBLIC_TURNSTILE_SITE_KEY`,
  `TURNSTILE_SECRET_KEY` and `WEB_APP_ENABLED=true` set on web-viewer the same day (owner chose to test on
  production). The site key is read at build time; Railway redeployed on the variable change.
- Checked live: `/sign-in` renders with the Turnstile widget and no CSP errors; `/leagues` signed out goes to
  `/sign-in?next=%2Fleagues`; `/api/auth/session` answers `{"signedIn":false}`. A real OTP sign-in is the
  owner's test (real SMS).
- Checked after deploy: `/` and `/privacy` load with the new CSP and no console errors; app pages and
  `/api/auth/*` answer 404 while the switch is off.

## 5. Tests

- Unit (vitest): `lib/next-path.test.ts`, `lib/phone.test.ts`, `proxy.test.ts`, `app/api/auth/otp/auth-routes.test.ts`,
  server helpers in `test/`, `components/app/AppChrome.test.tsx` and others. 161 tests pass (2026-12-05).
- Backend: `WebClientIpFilterTest`.
- e2e (Playwright, mock backend `e2e/mock-server.mjs`): `e2e/web-app.spec.ts`: sign in and back to `next`, reload
  keeps the session, silent refresh, revoked session, wrong-code lockout, rate limit and invalid number, suspended,
  profile setup, IP forwarding with the key, cross-site POST refused, 404 + offline bar + skip link, no sideways
  scroll at 390/834/1280. Full suite 40/40 (2026-12-05).

### e2e notes

- Next 16.5's dev "Compiling..." badge is a `role=status` element that role queries matched; `devIndicators: false`.
- First Tab on sign in must reach "Skip to content". Focus moves to the phone/code field only when the step
  changes, compared with the previous step (`SignInFlow.tsx`), because Strict Mode runs mount effects twice in dev
  and a one-shot "first run" flag let the second run steal focus.
- Privacy page "Last updated" is 21 November 2026 (its "What changed" note); `e2e/legal.spec.ts` expects that.
- A dev-only hydration warning about `caret-color` on the phone input appears in the log while Playwright
  screenshots run; the app never sets it. No test depends on it.

## 6. Not verified yet

- Real Turnstile keys in production (action/hostname check) and the "unavailable" fail-closed path end to end.
- Against the real backend (not the mock): IP forwarding over Railway's private network, refresh rotation with
  two browser tabs, suspended via refresh.
- More than one web replica (single-flight cache is per process).
- Unsupported-browser redirect on a real old browser.
- Phone keyboards and OTP autofill (`autocomplete="one-time-code"`) on Android Chrome and iOS Safari.
- CSP in production with Turnstile loaded (`'unsafe-eval'` and `ws:` are dev only).
