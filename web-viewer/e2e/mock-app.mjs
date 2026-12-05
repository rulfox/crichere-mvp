/**
 * Mock backend for the signed-in web app's W2 screens (docs/WEB-W2.md): profile, photo upload to a
 * fake S3, reference states/districts, the leagues list and My leagues. Plain JS for the same
 * reason as fixtures.mjs.
 *
 * Users are keyed by phone (the auth mock's userId is `user-+91<phone>`):
 *   +9190000000xx  new accounts with an empty profile (W1 uses 02; +919000000001 is suspended)
 *   +919876500001  My leagues is empty
 *   +919876500002  My leagues fails (500)
 *   +919000000013  new account whose photo upload URL is unavailable (503)
 * Everyone else starts with a complete profile and every My leagues section filled.
 */

const STATES = [
  { code: "KL", name: "Kerala" },
  { code: "KA", name: "Karnataka" },
  { code: "TN", name: "Tamil Nadu" },
];
const DISTRICTS = {
  KL: ["Alappuzha", "Ernakulam", "Idukki", "Kannur", "Kottayam", "Kozhikode", "Thrissur", "Wayanad"],
  KA: ["Bengaluru Urban", "Mysuru"],
  TN: ["Chennai", "Coimbatore"],
};

const player = (i) => ({ id: `p-${i}`, name: `Player ${i}` });
const players = (n) => Array.from({ length: n }, (_, i) => player(i + 1));

function card(id, name, ground, district, startsOn, extra = {}) {
  return {
    id,
    organizerUserId: "org-1",
    name,
    description: null,
    logoUrl: null,
    bannerUrl: null,
    logoRemoved: false,
    bannerRemoved: false,
    country: "India",
    state: "Kerala",
    district,
    groundId: `g-${id}`,
    groundName: ground,
    startsOn,
    format: "T20",
    franchisesRequired: 6,
    playersRequired: 40,
    franchiseFee: 5000,
    playerFee: 500,
    organizerUpiId: null,
    status: "ANNOUNCED",
    awards: [],
    players: players(18),
    franchises: [],
    auctionBasePrice: null,
    auctionPurse: null,
    auctionSquadMin: null,
    auctionSquadMax: null,
    auctionBidIncrement: null,
    auctionBidRanges: [],
    auctionSquadMaxWarning: false,
    coOrganizers: [],
    auctionScheduledAt: null,
    auctionStatus: "NOT_STARTED",
    organizerHandoverAt: null,
    showHandoverNotice: false,
    organizerName: "Organizer",
    organizerDeleted: false,
    following: false,
    ...extra,
  };
}

export const DASHBOARD = [
  card("league-live", "Kochi Premier League", "Kakkanad Turf", "Ernakulam", "2027-01-12"),
  card("w2-mcl", "Malabar Cricket League", "Calicut Beach Ground", "Kozhikode", "2027-02-03", {
    format: "Tennis ball",
    playerFee: 0,
    playersRequired: 32,
    players: players(9),
  }),
  card("w2-tct", "Thrissur Champions Trophy", "Thekkinkadu Maidan", "Thrissur", "2027-01-20", {
    format: null,
    playerFee: 300,
    playersRequired: 30,
    players: players(27),
  }),
  card("w2-kss", "Kottayam Super Sixes", "Nehru Stadium", "Kottayam", "2027-02-08", {
    format: "Sixes",
    playerFee: 200,
    playersRequired: null,
    players: players(5),
    logoRemoved: true,
  }),
];
/** Nearest-first order for the "near me" list (distinct from the default order, so tests can tell). */
const NEAREST = ["w2-tct", "league-live", "w2-mcl", "w2-kss"];

const summary = (c) => ({
  id: c.id,
  name: c.name,
  logoUrl: c.logoUrl,
  district: c.district,
  state: c.state,
  groundName: c.groundName,
  startsOn: c.startsOn,
  status: c.status,
  logoRemoved: c.logoRemoved,
});

const MY_LEAGUES = {
  organizing: [summary(DASHBOARD[0])],
  playing: [
    summary(DASHBOARD[2]),
    summary({
      ...DASHBOARD[1],
      id: "w2-long",
      name: "Kottayam Super Sixes Corporate Cricket League 2027",
      groundName: "Nehru Municipal Stadium Indoor Nets",
    }),
  ],
  franchiseOwner: [summary(DASHBOARD[3])],
  following: [summary(DASHBOARD[1])],
};
const EMPTY_MY = { organizing: [], playing: [], franchiseOwner: [], following: [] };

const profiles = new Map(); // userId -> profile
const files = new Map(); // S3 key -> Buffer
let s3Fails = false;
/** Key prefixes whose uploads fail, so specs running in parallel don't flip each other's switch. */
const s3FailPrefixes = new Set();

function completeProfile(userId) {
  return {
    userId,
    name: "Arjun Menon",
    photoUrl: "http://localhost:4310/mock-assets/logo.png",
    photoRemoved: false,
    country: "India",
    state: "Kerala",
    district: "Ernakulam",
    playingRole: "ALL_ROUNDER",
    battingStyle: "RIGHT_HAND",
    bowlingStyle: "RIGHT_ARM_MEDIUM",
  };
}

function emptyProfile(userId) {
  return {
    userId,
    name: null,
    photoUrl: null,
    photoRemoved: false,
    country: null,
    state: null,
    district: null,
    playingRole: null,
    battingStyle: null,
    bowlingStyle: null,
  };
}

/** The backend's ProfileCompletionService rule. */
function isComplete(p) {
  const bowls = p.playingRole === "BOWLER" || p.playingRole === "ALL_ROUNDER";
  return Boolean(
    p.name && p.photoUrl && p.state && p.district && p.playingRole && p.battingStyle && (!bowls || p.bowlingStyle),
  );
}

export function profileOf(userId) {
  if (!profiles.has(userId)) {
    profiles.set(userId, userId.startsWith("user-+9190000000") ? emptyProfile(userId) : completeProfile(userId));
  }
  return profiles.get(userId);
}

export function profileCompleteOf(userId) {
  return isComplete(profileOf(userId));
}

const withComplete = (p) => ({ ...p, profileComplete: isComplete(p) });

function readRaw(req) {
  return new Promise((resolve) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => resolve(Buffer.concat(chunks)));
  });
}

/** The file part of a multipart body (enough for the fake S3; field order is checked too). */
function multipartFile(body, contentType) {
  const boundary = /boundary=(.+)$/.exec(contentType ?? "")?.[1];
  if (!boundary) return null;
  const parts = body.toString("latin1").split(`--${boundary}`);
  const names = [];
  let file = null;
  for (const part of parts) {
    const name = /name="([^"]+)"/.exec(part)?.[1];
    if (!name) continue;
    names.push(name);
    if (name === "file") {
      const start = part.indexOf("\r\n\r\n") + 4;
      file = Buffer.from(part.slice(start, part.lastIndexOf("\r\n")), "latin1");
    }
  }
  return { names, file };
}

/**
 * Handles the app routes; returns false when the path isn't one of them.
 * `userOf(req)` returns the caller's userId, or null for a missing/expired token.
 */
export function handleApp(req, res, url, send, userOf, mockOrigin) {
  const path = url.pathname;
  const cors = { "Access-Control-Allow-Origin": "*" };

  // ---- Fake S3 (presigned POST) ----
  if (path === "/__s3/" && req.method === "OPTIONS") {
    res.writeHead(204, { ...cors, "Access-Control-Allow-Methods": "POST", "Access-Control-Allow-Headers": "*" }).end();
    return true;
  }
  if (path === "/__s3/" && req.method === "POST") {
    readRaw(req).then((body) => {
      const parsed = multipartFile(body, req.headers["content-type"]);
      const ok = parsed && parsed.file && parsed.names.at(-1) === "file" && parsed.names.includes("key") && parsed.names.includes("Content-Type");
      const key = /name="key"\r\n\r\n([^\r]+)/.exec(body.toString("latin1"))?.[1] ?? "";
      if (s3Fails || !ok || [...s3FailPrefixes].some((p) => key.startsWith(p))) {
        res.writeHead(403, cors).end();
        return;
      }
      files.set(key, parsed.file);
      res.writeHead(204, cors).end();
    });
    return true;
  }
  if (path.startsWith("/__s3/") && req.method === "GET") {
    const file = files.get(decodeURIComponent(path.slice("/__s3/".length)));
    if (!file) return send(res, 404, {}), true;
    res.writeHead(200, { "content-type": "image/jpeg", ...cors }).end(file);
    return true;
  }
  if (path === "/__mock/s3-fail") {
    const prefix = url.searchParams.get("prefix");
    const on = url.searchParams.get("on") === "1";
    if (prefix) {
      if (on) s3FailPrefixes.add(prefix);
      else s3FailPrefixes.delete(prefix);
      return send(res, 200, {}), true;
    }
    s3Fails = on;
    return send(res, 200, {}), true;
  }
  if (path === "/__mock/reset-profile") {
    profiles.delete(url.searchParams.get("user"));
    return send(res, 200, {}), true;
  }

  // ---- Reference data (public) ----
  if (path === "/api/v1/reference/states") return send(res, 200, STATES), true;
  const districts = /^\/api\/v1\/reference\/states\/([^/]+)\/districts$/.exec(path);
  if (districts) {
    const names = DISTRICTS[decodeURIComponent(districts[1])] ?? [];
    return send(res, 200, names.map((name, i) => ({ id: `${districts[1]}-${i}`, name }))), true;
  }

  // ---- Leagues list (public) ----
  if (path === "/api/v1/leagues" && req.method === "GET") {
    const q = url.searchParams;
    if (q.get("nearLat") && q.get("nearLng")) {
      return send(res, 200, NEAREST.map((id) => DASHBOARD.find((c) => c.id === id))), true;
    }
    const state = q.get("state");
    const district = q.get("district");
    const list = DASHBOARD.filter((c) => (!state || c.state === state) && (!district || c.district === district));
    return send(res, 200, list), true;
  }

  // ---- Signed-in ----
  const signedIn = ["/api/v1/profiles/me", "/api/v1/profiles/me/photo-upload-url", "/api/v1/me/leagues"];
  if (!signedIn.includes(path)) return false;
  const userId = userOf(req);
  if (!userId) return send(res, 401, { code: "INVALID_CREDENTIALS" }), true;

  if (path === "/api/v1/profiles/me" && req.method === "GET") return send(res, 200, withComplete(profileOf(userId))), true;
  if (path === "/api/v1/profiles/me" && req.method === "PUT") {
    readRaw(req).then((raw) => {
      let body = {};
      try {
        body = JSON.parse(raw.toString("utf8") || "{}");
      } catch {
        // Treated as an empty update.
      }
      const next = { ...profileOf(userId) };
      for (const k of ["name", "photoUrl", "state", "district", "playingRole", "battingStyle", "bowlingStyle"]) {
        if (k in body) next[k] = body[k];
      }
      profiles.set(userId, next);
      send(res, 200, withComplete(next));
    });
    return true;
  }
  if (path === "/api/v1/profiles/me/photo-upload-url" && req.method === "POST") {
    if (userId === "user-+919000000013") return send(res, 503, { code: "PHOTO_UPLOAD_UNAVAILABLE" }), true;
    const key = `users/${userId}/profile-${crypto.randomUUID()}.jpg`;
    return (
      send(res, 200, {
        uploadUrl: `${mockOrigin}/__s3/`,
        fields: { key, policy: "mock-policy", "x-amz-signature": "mock" },
        key,
        expiresAt: new Date(Date.now() + 600_000).toISOString(),
      }),
      true
    );
  }
  if (path === "/api/v1/me/leagues") {
    if (userId === "user-+919876500001") return send(res, 200, EMPTY_MY), true;
    if (userId === "user-+919876500002") return send(res, 500, { code: "INTERNAL" }), true;
    return send(res, 200, MY_LEAGUES), true;
  }
  return false;
}
