/**
 * Mock backend for W5 (docs/WEB-W5.md): auction settings and co-organizers. Leagues have ids starting
 * `w5-`; `/__mock/w5-reset` puts them back; `/__mock/w5-league?id=` returns one as stored.
 *
 * Users: +919876500050 organizer of every w5- league; +919876500051 Anil Kumar, co-organizer of w5-set.
 * Lookups: +919847012345 Meera Joseph; +919847000000 rate limited; +919847099999 fails (503);
 * anything else: no account (404). A grant to Meera fails when `w5-grant-fail` was posted.
 */
import { league } from "./mock-w4.mjs";

const ORG = "user-+919876500050";
const CO = "user-+919876500051";
const MEERA = { userId: "user-+919847012345", name: "Meera Joseph" };

function fresh() {
  const settings = {
    organizerUserId: ORG,
    franchisesRequired: 8,
    playersRequired: 96,
    auctionBasePrice: 1000,
    auctionPurse: 100000,
    auctionSquadMin: 11,
    auctionSquadMax: 14,
    auctionBidIncrement: 2500,
    auctionBidRanges: [{ upTo: 10000, step: 500 }, { upTo: 25000, step: 1000 }],
    auctionScheduledAt: "2027-01-09T12:30:00Z",
  };
  return {
    "w5-set": league("w5-set", "Kochi Premier League", {
      ...settings,
      coOrganizers: [{ id: "r-anil", userId: CO, name: "Anil Kumar", grantedAt: "2026-11-01T10:00:00Z", deleted: false, photoUrl: null, photoRemoved: false }],
    }),
    "w5-blank": league("w5-blank", "Aluva Super League", {
      organizerUserId: ORG,
      auctionBasePrice: null,
      auctionPurse: null,
      auctionSquadMin: null,
      auctionSquadMax: null,
      auctionBidIncrement: null,
      auctionScheduledAt: null,
    }),
    "w5-started": league("w5-started", "Kochi Premier League", { ...settings, auctionStatus: "IN_PROGRESS" }),
  };
}

let leagues = fresh();
let grantFails = false;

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

/** Returns true when it handled the request. */
export function handleW5(req, res, url, send, userOf) {
  const path = url.pathname;
  if (path === "/__mock/w5-reset") {
    leagues = fresh();
    grantFails = false;
    return send(res, 200, {}), true;
  }
  if (path === "/__mock/w5-grant-fail") {
    grantFails = true;
    return send(res, 200, {}), true;
  }
  if (path === "/__mock/w5-league") return send(res, 200, leagues[url.searchParams.get("id")] ?? null), true;

  const m = /^\/api\/v1\/leagues\/(w5-[^/]+)(\/.*)?$/.exec(path);
  if (!m) return false;
  const target = leagues[m[1]];
  const rest = m[2] ?? "";
  if (!target) return send(res, 404, { code: "NOT_FOUND" }), true;
  const userId = userOf(req);
  if (rest === "" && req.method === "GET") return send(res, 200, target), true;
  if (!userId) return send(res, 401, { code: "INVALID_CREDENTIALS" }), true;
  const isOrg = userId === target.organizerUserId || target.coOrganizers.some((c) => c.userId === userId);
  if (!isOrg) return send(res, 403, { code: "ACCESS_DENIED" }), true;

  if (rest === "/auction-settings" && req.method === "PUT") {
    readJson(req).then((body) => {
      if (target.auctionStatus !== "NOT_STARTED") return send(res, 409, { code: "AUCTION_ALREADY_STARTED" });
      if (body.purse === 999) return send(res, 503, { code: "UNAVAILABLE" });
      Object.assign(target, {
        auctionBasePrice: body.basePrice,
        auctionPurse: body.purse,
        auctionSquadMin: body.squadMin,
        auctionSquadMax: body.squadMax,
        auctionBidIncrement: body.bidIncrement,
        auctionBidRanges: body.bidRanges ?? [],
        auctionScheduledAt: body.scheduledAt ?? null,
      });
      send(res, 200, target);
    });
    return true;
  }
  if (rest === "/roles/lookup" && req.method === "POST") {
    readJson(req).then((body) => {
      if (body.phoneNumber === "+919847012345") return send(res, 200, MEERA);
      if (body.phoneNumber === "+919847000000") return send(res, 429, { code: "RATE_LIMIT_EXCEEDED" });
      if (body.phoneNumber === "+919847099999") return send(res, 503, { code: "UNAVAILABLE" });
      send(res, 404, { code: "NOT_FOUND" });
    });
    return true;
  }
  if (rest === "/roles" && req.method === "POST") {
    readJson(req).then((body) => {
      if (grantFails) return send(res, 503, { code: "UNAVAILABLE" });
      if (target.coOrganizers.some((c) => c.userId === body.userId)) return send(res, 409, { code: "ROLE_ALREADY_GRANTED" });
      target.coOrganizers.push({ id: `r-${crypto.randomUUID()}`, userId: body.userId, name: MEERA.name, grantedAt: new Date().toISOString(), deleted: false, photoUrl: null, photoRemoved: false });
      send(res, 200, target);
    });
    return true;
  }
  const role = /^\/roles\/([^/]+)$/.exec(rest);
  if (role && req.method === "DELETE") {
    const i = target.coOrganizers.findIndex((c) => c.id === role[1]);
    if (i < 0) return send(res, 404, { code: "NOT_FOUND" }), true;
    target.coOrganizers.splice(i, 1);
    return send(res, 200, target), true;
  }
  return res.writeHead(204).end(), true;
}
