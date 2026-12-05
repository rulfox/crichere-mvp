/**
 * Mock backend for W4 (docs/WEB-W4.md): ground search and registration, create / update league,
 * awards, league logo and banner upload URLs. Leagues have ids starting `w4-`; state is in memory and
 * `/__mock/w4-reset` puts it back. `/__mock/w4-league?id=` returns a league as stored (for asserts),
 * `/__mock/w4-log` the write calls made since the reset.
 *
 * Users (the auth mock's userId is `user-+91<phone>`):
 *   +919876500040  organizer of w4-edit and w4-done
 *   anyone else    a visitor (may create leagues)
 * Failures on demand: a league named "FAIL SAVE" or "FAIL CREATE", a ground named "FAIL", an award
 * named "FAIL AWARD" answer 503.
 */

const ORG = "user-+919876500040";

const GROUNDS = [
  { id: "g-kakkanad", name: "Kakkanad Turf", state: "Kerala", district: "Ernakulam", latitude: 10.0159, longitude: 76.3419 },
  { id: "g-infopark", name: "Infopark Cricket Ground", state: "Kerala", district: "Ernakulam", latitude: 10.0098, longitude: 76.3628 },
  { id: "g-thekkinkadu", name: "Thekkinkadu Maidan", state: "Kerala", district: "Thrissur", latitude: 10.5276, longitude: 76.2144 },
];

export function league(id, name, extra = {}) {
  return {
    id,
    organizerUserId: ORG,
    name,
    description: null,
    logoUrl: null,
    bannerUrl: null,
    logoRemoved: false,
    bannerRemoved: false,
    country: "India",
    state: "Kerala",
    district: "Ernakulam",
    groundId: "g-kakkanad",
    groundName: "Kakkanad Turf",
    startsOn: "2027-01-12",
    format: "T20",
    franchisesRequired: 8,
    playersRequired: 96,
    franchiseFee: 5000,
    playerFee: 500,
    organizerUpiId: "kplkochi@okaxis",
    status: "ANNOUNCED",
    awards: [],
    players: [],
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
    organizerName: "Vivek Nair",
    organizerDeleted: false,
    following: false,
    ...extra,
  };
}

function fresh() {
  const awards = [
    { id: "a1", name: "Winner", cashAmount: 25000, hasTrophy: true, displayOrder: 0 },
    { id: "a2", name: "Runner-up", cashAmount: 10000, hasTrophy: true, displayOrder: 1 },
    { id: "a3", name: "Man of the Series", cashAmount: 2500, hasTrophy: false, displayOrder: 2 },
  ];
  return {
    "w4-edit": league("w4-edit", "Kochi Premier League", {
      description: "Corporate and club teams from across Ernakulam.",
      format: "8 overs",
      awards,
    }),
    "w4-done": league("w4-done", "Kochi Premier League", { status: "COMPLETED", awards }),
  };
}

let leagues = fresh();
let grounds = [...GROUNDS];
let seq = 0;
let log = [];

function readJson(req) {
  return new Promise((resolve) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}"));
      } catch {
        resolve({});
      }
    });
  });
}

const FIELDS = [
  "name", "description", "logoUrl", "bannerUrl", "state", "district", "groundId", "startsOn", "format",
  "franchisesRequired", "playersRequired", "franchiseFee", "playerFee", "organizerUpiId",
];

/** The backend's LeagueSaveRequest checks that matter here. */
function invalid(body) {
  if (typeof body.name !== "string" || !body.name.trim()) return true;
  if (!body.state || !body.district || !body.groundId || !body.startsOn) return true;
  const fee = (body.franchiseFee ?? 0) > 0 || (body.playerFee ?? 0) > 0;
  return fee && !body.organizerUpiId;
}

function apply(target, body) {
  for (const k of FIELDS) if (k in body) target[k] = body[k];
  const ground = grounds.find((g) => g.id === body.groundId);
  if (ground) target.groundName = ground.name;
}

function award(body, order) {
  return { id: `aw-${++seq}`, name: body.name, cashAmount: body.cashAmount ?? null, hasTrophy: Boolean(body.hasTrophy), displayOrder: order };
}

/** Returns true when it handled the request. */
export function handleW4(req, res, url, send, userOf, origin) {
  const path = url.pathname;
  if (path === "/__mock/w4-reset") {
    leagues = fresh();
    grounds = [...GROUNDS];
    log = [];
    return send(res, 200, {}), true;
  }
  if (path === "/__mock/w4-league") return send(res, 200, leagues[url.searchParams.get("id")] ?? null), true;
  if (path === "/__mock/w4-log") return send(res, 200, log), true;

  // ---- Grounds ----
  if (path === "/api/v1/grounds") {
    const userId = userOf(req);
    if (!userId) return send(res, 401, { code: "INVALID_CREDENTIALS" }), true;
    if (req.method === "GET") {
      const q = (url.searchParams.get("search") ?? "").trim().toLowerCase();
      return send(res, 200, grounds.filter((g) => !q || g.name.toLowerCase().includes(q)).slice(0, 20)), true;
    }
    if (req.method === "POST") {
      readJson(req).then((body) => {
        log.push(`POST /grounds ${body.name}`);
        if (body.name === "FAIL") return send(res, 503, { code: "UNAVAILABLE" });
        if (!body.name?.trim() || !body.state || !body.district || body.latitude == null || body.longitude == null) {
          return send(res, 400, { code: "VALIDATION_FAILED" });
        }
        const g = { id: `g-${++seq}`, name: body.name.trim(), state: body.state, district: body.district, latitude: body.latitude, longitude: body.longitude };
        grounds.push(g);
        send(res, 201, g);
      });
      return true;
    }
  }

  // ---- Create ----
  if (path === "/api/v1/leagues" && req.method === "POST") {
    const userId = userOf(req);
    if (!userId) return send(res, 401, { code: "INVALID_CREDENTIALS" }), true;
    readJson(req).then((body) => {
      log.push(`POST /leagues ${body.name}`);
      if (body.name === "FAIL CREATE") return send(res, 503, { code: "UNAVAILABLE" });
      if (invalid(body)) return send(res, 400, { code: "VALIDATION_FAILED" });
      const id = `w4-${++seq}`;
      const created = league(id, body.name, { organizerUserId: userId, organizerName: "Arjun Menon" });
      apply(created, body);
      created.awards = (body.awards ?? []).map((a, i) => award(a, i));
      leagues[id] = created;
      send(res, 201, created);
    });
    return true;
  }

  const m = /^\/api\/v1\/leagues\/(w4-[^/]+)(\/.*)?$/.exec(path);
  if (!m) return false;
  const target = leagues[m[1]];
  const rest = m[2] ?? "";
  if (!target) return send(res, 404, { code: "NOT_FOUND" }), true;
  const userId = userOf(req);
  if (rest === "" && req.method === "GET") return send(res, 200, { ...target, organizerName: userId ? target.organizerName : null }), true;
  if (!userId) return send(res, 401, { code: "INVALID_CREDENTIALS" }), true;
  if (userId !== target.organizerUserId) return send(res, 403, { code: "ACCESS_DENIED" }), true;

  if (rest === "" && req.method === "PUT") {
    readJson(req).then((body) => {
      log.push(`PUT /leagues/${target.id} ${body.name}`);
      if (body.name === "FAIL SAVE") return send(res, 503, { code: "UNAVAILABLE" });
      if (invalid(body)) return send(res, 400, { code: "VALIDATION_FAILED" });
      if (body.awards != null) return send(res, 400, { code: "VALIDATION_FAILED" });
      apply(target, body);
      send(res, 200, target);
    });
    return true;
  }
  const upload = /^\/(logo|banner)-upload-url$/.exec(rest);
  if (upload && req.method === "POST") {
    log.push(`POST /leagues/${target.id}/${upload[1]}-upload-url`);
    const key = `leagues/${target.id}/${upload[1]}-${crypto.randomUUID()}.jpg`;
    return (
      send(res, 200, {
        uploadUrl: `${origin}/__s3/`,
        fields: { key, policy: "mock-policy", "x-amz-signature": "mock" },
        key,
        expiresAt: new Date(Date.now() + 600_000).toISOString(),
      }),
      true
    );
  }
  if (rest === "/awards" && req.method === "POST") {
    readJson(req).then((body) => {
      log.push(`POST /awards ${body.name}`);
      if (body.name === "FAIL AWARD") return send(res, 503, { code: "UNAVAILABLE" });
      const a = award(body, target.awards.length);
      target.awards.push(a);
      send(res, 201, a);
    });
    return true;
  }
  const one = /^\/awards\/([^/]+)$/.exec(rest);
  if (one) {
    const index = target.awards.findIndex((a) => a.id === one[1]);
    if (index < 0) return send(res, 404, { code: "NOT_FOUND" }), true;
    if (req.method === "DELETE") {
      log.push(`DELETE /awards/${one[1]}`);
      target.awards.splice(index, 1);
      return res.writeHead(204).end(), true;
    }
    if (req.method === "PUT") {
      readJson(req).then((body) => {
        log.push(`PUT /awards/${one[1]} ${body.name}`);
        Object.assign(target.awards[index], { name: body.name, cashAmount: body.cashAmount ?? null, hasTrophy: Boolean(body.hasTrophy) });
        send(res, 200, target.awards[index]);
      });
      return true;
    }
  }
  // Detail-page calls the W4 leagues don't model (follow etc.) answer like an empty success.
  return res.writeHead(204).end(), true;
}
