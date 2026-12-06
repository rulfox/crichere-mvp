/**
 * Stand-in for the real Spring Boot backend, used only by the e2e suite (see playwright.config.ts).
 * Serves the three public endpoints `lib/api.ts` calls, shaped exactly like the real DTOs
 * (docs/PHASE6.md), from the fixtures in `fixtures.mjs`. This is what lets the whole suite run
 * without a live backend or Postgres -- fast and deterministic instead of depending on
 * whatever state a real auction happens to be in.
 */
import { readFileSync } from "node:fs";
import { handleApp, profileCompleteOf } from "./mock-app.mjs";
import { handleW3 } from "./mock-w3.mjs";
import { handleW4 } from "./mock-w4.mjs";
import { handleW5 } from "./mock-w5.mjs";
import { handleW6 } from "./mock-w6.mjs";
import { handleW7 } from "./mock-w7.mjs";
import { handlePush } from "./mock-push.mjs";
import { createServer } from "node:http";
import { auctionStreams, leagues, results } from "./fixtures.mjs";

const PORT = 4310;

/** When league-flaky's stream last dropped its connection -- reconnects within 6s of that are refused (see the stream handler). */
let flakyDroppedAt = 0;

function send(res, status, body) {
  res.writeHead(status, { "content-type": "application/json", "access-control-allow-origin": "*" });
  res.end(JSON.stringify(body));
}

// ---- Auth mock (docs/WEB-W1.md) ----
// +919999999999 is rate limited, +919000000001 is suspended, the code is always 123456.
const challenges = new Map();
const accessTokens = new Map(); // token -> { userId, exp }
const refreshTokens = new Map(); // token -> userId (current, unrotated tokens only)
let tokenSeq = 0;
let accessLifetimeMs = 15 * 60 * 1000;
const lastAuthHeaders = [];

function readBody(req) {
  return new Promise((resolve) => {
    let data = "";
    req.on("data", (chunk) => (data += chunk));
    req.on("end", () => {
      try {
        resolve(data ? JSON.parse(data) : {});
      } catch {
        resolve({});
      }
    });
  });
}

function issue(userId, profileComplete = profileCompleteOf(userId)) {
  tokenSeq += 1;
  const accessToken = `at-${tokenSeq}`;
  const refreshToken = `rt-${tokenSeq}`;
  const exp = Date.now() + accessLifetimeMs;
  accessTokens.set(accessToken, { userId, exp });
  refreshTokens.set(refreshToken, userId);
  return {
    userId,
    accessToken,
    tokenType: "Bearer",
    accessTokenExpiresAt: new Date(exp).toISOString(),
    refreshToken,
    profileComplete,
    accountRestored: false,
  };
}

/** The caller's userId from a live access token, or null. */
function userOf(req) {
  const token = (req.headers.authorization ?? "").replace(/^Bearer /, "");
  const entry = accessTokens.get(token);
  return entry && entry.exp >= Date.now() ? entry.userId : null;
}

function handleAuth(req, res, url, body) {
  lastAuthHeaders.push({
    path: url.pathname,
    key: req.headers["x-crichere-web-key"] ?? null,
    ip: req.headers["x-crichere-client-ip"] ?? null,
  });
  const path = url.pathname;
  if (path === "/__mock/auth-headers") return send(res, 200, lastAuthHeaders.slice(-20));
  // `?user=` limits these to one account, so specs running in parallel keep their sessions.
  const only = url.searchParams.get("user");
  if (path === "/__mock/expire-access") {
    for (const entry of accessTokens.values()) if (!only || entry.userId === only) entry.exp = 0;
    accessLifetimeMs = Number(url.searchParams.get("lifetimeMs") ?? accessLifetimeMs);
    return send(res, 200, {});
  }
  if (path === "/__mock/revoke-all") {
    for (const [token, userId] of refreshTokens) if (!only || userId === only) refreshTokens.delete(token);
    for (const entry of accessTokens.values()) if (!only || entry.userId === only) entry.exp = 0;
    return send(res, 200, {});
  }
  if (path === "/api/v1/auth/config") return send(res, 200, { otpProvider: process.env.MOCK_OTP_PROVIDER ?? "msg91" });
  if (path === "/api/v1/auth/otp/send" || path === "/api/v1/auth/otp/resend") {
    let phone = body.phoneNumber;
    if (path.endsWith("resend")) phone = challenges.get(body.challengeId)?.phone;
    if (!phone) return send(res, 410, { code: "OTP_EXPIRED" });
    if (phone === "+919999999999") return send(res, 429, { code: "RATE_LIMIT_EXCEEDED", retryAfterSeconds: 42 });
    const challengeId = crypto.randomUUID();
    challenges.set(challengeId, { phone, attempts: 5 });
    return send(res, 200, {
      challengeId,
      expiresAt: new Date(Date.now() + 300_000).toISOString(),
      resendAvailableAt: new Date(Date.now() + 60_000).toISOString(),
    });
  }
  if (path === "/api/v1/auth/otp/verify") {
    const challenge = challenges.get(body.challengeId);
    if (!challenge) return send(res, 410, { code: "OTP_EXPIRED" });
    if (body.code !== "123456") {
      challenge.attempts -= 1;
      if (challenge.attempts <= 0) challenges.delete(body.challengeId);
      return send(res, 400, { code: "INVALID_OTP", attemptsRemaining: Math.max(0, challenge.attempts) });
    }
    challenges.delete(body.challengeId);
    if (challenge.phone === "+919000000001") return send(res, 403, { code: "ACCOUNT_SUSPENDED" });
    return send(res, 200, issue(`user-${challenge.phone}`));
  }
  if (path === "/api/v1/auth/refresh") {
    const userId = refreshTokens.get(body.refreshToken);
    if (!userId) return send(res, 401, { code: "INVALID_CREDENTIALS" });
    refreshTokens.delete(body.refreshToken);
    return send(res, 200, issue(userId));
  }
  if (path === "/api/v1/auth/logout") {
    refreshTokens.delete(body.refreshToken);
    res.writeHead(204).end();
    return;
  }
  if (path === "/api/v1/me") {
    const token = (req.headers.authorization ?? "").replace(/^Bearer /, "");
    const entry = accessTokens.get(token);
    if (!entry || entry.exp < Date.now()) return send(res, 401, { code: "INVALID_CREDENTIALS" });
    return send(res, 200, { userId: entry.userId });
  }
  return send(res, 404, { code: "NOT_FOUND" });
}

const server = createServer((req, res) => {
  // The SSE stream is fetched from the browser (EventSource, cross-origin 3000 -> 4310), unlike
  // the plain JSON endpoints which Next's server components fetch from Node -- mirrors why the
  // real backend needs CORS at all (docs/PHASE6.md, WebViewerProperties/SecurityConfig).
  const url = new URL(req.url ?? "/", `http://localhost:${PORT}`);

  // GET /api/v1/auctions/live-now (docs/PHASE11.md D5) -- the live fixture, or 204 when
  // MOCK_NO_LIVE is set so the "nothing live" landing page can be exercised too.
  if (url.pathname === "/api/v1/auctions/live-now") {
    if (process.env.MOCK_NO_LIVE) {
      res.writeHead(204).end();
      return;
    }
    return send(res, 200, { leagueId: "league-live", leagueName: leagues["league-live"].name });
  }
  // League logos for the share-card fixtures: a real PNG, and an SVG the card must refuse (-> monogram).
  if (url.pathname === "/mock-assets/logo.png") {
    res.writeHead(200, { "content-type": "image/png" });
    res.end(readFileSync(new URL("../public/crichere-icon.png", import.meta.url)));
    return;
  }
  if (url.pathname === "/mock-assets/logo.svg") {
    res.writeHead(200, { "content-type": "image/svg+xml" });
    res.end('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>');
    return;
  }
  // Signed-in app screens (docs/WEB-W2.md): profile, fake S3, reference data, league lists.
  if (handleApp(req, res, url, send, userOf, `http://localhost:${PORT}`)) return;
  // League detail, join and claim (docs/WEB-W3.md): leagues with ids starting `w3-`, blocks.
  if (handleW3(req, res, url, send, userOf, `http://localhost:${PORT}`)) return;
  // Create / edit league, grounds (docs/WEB-W4.md): leagues with ids starting `w4-`.
  if (handleW4(req, res, url, send, userOf, `http://localhost:${PORT}`)) return;
  // Auction settings, co-organizers (docs/WEB-W5.md): leagues with ids starting `w5-`.
  if (handleW5(req, res, url, send, userOf)) return;
  // The live auction room (docs/WEB-W5.md D27-D29): league `w6-room` with a live stream.
  if (handleW6(req, res, url, send, userOf)) return;
  // Account deletion (docs/WEB-W6.md).
  if (handleW7(req, res, url, send, userOf)) return;
  // Web Push device tokens (docs/WEB-PUSH.md).
  if (handlePush(req, res, url, send, userOf)) return;
  // Sign-in for the web app (docs/WEB-W1.md): async because it reads a JSON body.
  if (url.pathname.startsWith("/api/v1/auth/") || url.pathname === "/api/v1/me" || url.pathname.startsWith("/__mock/")) {
    readBody(req).then((body) => handleAuth(req, res, url, body));
    return;
  }
  const match = url.pathname.match(/^\/api\/v1\/leagues\/([^/]+)(\/auction\/(results|stream))?$/);

  if (!match) {
    send(res, 404, { message: "not found" });
    return;
  }

  const [, id, , suffix] = match;

  if (suffix === "results") {
    const fixture = results[id];
    if (!fixture) return send(res, 404, { message: "not found" });
    return send(res, 200, fixture);
  }

  if (suffix === "stream") {
    const events = auctionStreams[id];
    if (!events) {
      res.writeHead(404).end();
      return;
    }
    // league-flaky: every connection drops right after its first event, and reconnects within
    // 6s of a drop are refused -- the browser's EventSource gives up (CLOSED), the page shows its
    // reconnecting state, and its own backoff retry gets through once the window has passed.
    if (id === "league-flaky" && Date.now() - flakyDroppedAt < 6000) {
      res.writeHead(503, { "access-control-allow-origin": "*" }).end();
      return;
    }
    res.writeHead(200, {
      "content-type": "text/event-stream",
      "cache-control": "no-cache",
      connection: "keep-alive",
      "access-control-allow-origin": "*",
    });
    // The scripted events in order, then the connection stays open (matching the real SSE
    // endpoint's shape) until the client disconnects -- Playwright's page teardown closes it.
    const timers = events.map(({ afterMs, state }, index) =>
      setTimeout(() => {
        // Bid times are re-stamped relative to now, so the ticker reads "just now", "7s ago"...
        const fresh = { ...state, recentBids: state.recentBids.map((bid, i) => ({ ...bid, placedAt: new Date(Date.now() - i * 7000).toISOString() })) };
        res.write(`event: auction-state
data: ${JSON.stringify(fresh)}

`);
        if (id === "league-flaky" && index === events.length - 1) {
          setTimeout(() => {
            flakyDroppedAt = Date.now();
            res.end();
          }, 300);
        }
      }, afterMs),
    );
    req.on("close", () => {
      timers.forEach(clearTimeout);
      res.end();
    });
    return;
  }

  const league = leagues[id];
  if (!league) return send(res, 404, { message: "not found" });
  return send(res, 200, league);
});

server.listen(PORT, () => {
  console.log(`mock backend listening on http://localhost:${PORT}`);
});
