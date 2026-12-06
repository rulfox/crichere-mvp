/**
 * Mock backend for W7 (docs/WEB-W6.md): account deletion. Users:
 *   +919876500070  can delete; organizes Kochi Premier League, which passes to Anil Kumar
 *   +919876500071  blocked: a live auction and a league without a co-organizer
 *   +919876500072  the check fails (503)
 * `/__mock/w7-reset` forgets requests; `/__mock/w7-requested` lists who asked.
 */
const CAN = "user-+919876500070";
const BLOCKED = "user-+919876500071";
const FAILS = "user-+919876500072";
const ERASES = "2026-12-19T10:00:00Z";
let requested = [];

/** Returns true when it handled the request. */
export function handleW7(req, res, url, send, userOf) {
  const path = url.pathname;
  if (path === "/__mock/w7-reset") {
    requested = [];
    return send(res, 200, {}), true;
  }
  if (path === "/__mock/w7-requested") return send(res, 200, requested), true;
  if (path !== "/api/v1/me/deletion") return false;
  const userId = userOf(req);
  if (!userId) return send(res, 401, { code: "INVALID_CREDENTIALS" }), true;
  const blockers =
    userId === BLOCKED
      ? [
          { leagueId: "w7-kpl", leagueName: "Kochi Premier League", reason: "AUCTION_LIVE", leagueLogoUrl: null },
          { leagueId: "w7-tct", leagueName: "Thrissur Champions Trophy", reason: "NO_CO_ORGANIZER", leagueLogoUrl: null },
        ]
      : [];
  if (req.method === "GET") {
    if (userId === FAILS) return send(res, 503, { code: "UNAVAILABLE" }), true;
    const handovers = userId === CAN ? [{ leagueId: "w7-kpl", leagueName: "Kochi Premier League", leagueLogoUrl: null, newOrganizerUserId: "u-anil", newOrganizerName: "Anil Kumar" }] : [];
    return send(res, 200, { blockers, gracePeriodDays: 14, erasesOn: ERASES, handovers }), true;
  }
  if (req.method === "POST") {
    if (blockers.length) return send(res, 409, { code: "ACCOUNT_DELETION_BLOCKED", blockers }), true;
    requested.push(userId);
    return send(res, 202, { purgeAfter: ERASES }), true;
  }
  return false;
}
