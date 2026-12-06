/**
 * Mock backend for Web Push (docs/WEB-PUSH.md): `POST /me/device-tokens` and `/unregister` keep
 * token -> { userId, platform } like the backend (upsert by token; unregister only the caller's own).
 * `/__mock/push-tokens` lists them; `/__mock/push-reset` forgets them.
 */
const tokens = new Map();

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
export function handlePush(req, res, url, send, userOf) {
  const path = url.pathname;
  if (path === "/__mock/push-reset") {
    tokens.clear();
    return send(res, 200, {}), true;
  }
  if (path === "/__mock/push-tokens") return send(res, 200, Object.fromEntries(tokens)), true;
  if (path !== "/api/v1/me/device-tokens" && path !== "/api/v1/me/device-tokens/unregister") return false;
  const userId = userOf(req);
  if (!userId) return send(res, 401, { code: "INVALID_CREDENTIALS" }), true;
  readJson(req).then((body) => {
    if (typeof body.token !== "string" || body.token === "") return send(res, 400, { code: "VALIDATION_FAILED" });
    if (path.endsWith("/unregister")) {
      if (tokens.get(body.token)?.userId === userId) tokens.delete(body.token);
    } else {
      tokens.set(body.token, { userId, platform: body.platform });
    }
    res.writeHead(204, { "access-control-allow-origin": "*" });
    res.end();
  });
  return true;
}
