// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { authBody, json, request, session, sessionSetCookie } from "@/test/server-helpers";
import { isAllowedPath, proxyToBackend } from "./api-proxy";
import { resetRefreshCache } from "./refresh";
import { openSession } from "./session";

describe("/api/v1 session proxy", () => {
  let fetchMock: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    process.env.WEB_APP_ENABLED = "true";
    resetRefreshCache();
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env.WEB_APP_ENABLED;
  });

  it("only forwards app paths", () => {
    expect(isAllowedPath(["leagues", "abc"])).toBe(true);
    expect(isAllowedPath(["admin", "users"])).toBe(false);
    expect(isAllowedPath(["Auth", "refresh"])).toBe(false);
    expect(isAllowedPath(["leagues", ".."])).toBe(false);
    expect(isAllowedPath([])).toBe(false);
  });

  it("is 404 while the web app is off", async () => {
    delete process.env.WEB_APP_ENABLED;
    const res = await proxyToBackend(await request("/api/v1/me"), ["me"]);
    expect(res.status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("refuses admin and auth paths", async () => {
    for (const segments of [["admin", "session"], ["auth", "refresh"]]) {
      const res = await proxyToBackend(await request(`/api/v1/${segments.join("/")}`, { session: session() }), segments);
      expect(res.status).toBe(404);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("refuses a cross-site POST and a POST without Origin", async () => {
    const evil = await proxyToBackend(await request("/api/v1/me", { method: "POST", origin: "https://evil.example", session: session() }), ["me"]);
    expect(evil.status).toBe(403);
    const none = await proxyToBackend(await request("/api/v1/me", { method: "POST", origin: null, session: session() }), ["me"]);
    expect(none.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("adds the Bearer token and drops the browser's cookies and auth header", async () => {
    fetchMock.mockResolvedValue(json(200, { ok: true }));
    const req = await request("/api/v1/me?x=1", { session: session(), headers: { authorization: "Bearer forged", "x-real-ip": "49.1.2.3" } });
    const res = await proxyToBackend(req, ["me"]);
    expect(res.status).toBe(200);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("http://localhost:8080/api/v1/me?x=1");
    const headers = init.headers as Headers;
    expect(headers.get("authorization")).toBe("Bearer access-1");
    expect(headers.get("cookie")).toBeNull();
    expect(headers.get("x-crichere-client-ip")).toBe("49.1.2.3");
  });

  it("on 401 refreshes once, retries and sets the new cookie", async () => {
    fetchMock
      .mockResolvedValueOnce(json(401, { code: "INVALID_CREDENTIALS" }))
      .mockResolvedValueOnce(json(200, authBody))
      .mockResolvedValueOnce(json(200, { ok: true }));
    const res = await proxyToBackend(await request("/api/v1/me", { session: session() }), ["me"]);
    expect(res.status).toBe(200);
    expect((fetchMock.mock.calls[2][1].headers as Headers).get("authorization")).toBe("Bearer access-2");
    expect(sessionSetCookie(res)).toMatch(/HttpOnly/i);
  });

  it("answers SESSION_ENDED and clears the cookie when the refresh token is dead", async () => {
    fetchMock.mockResolvedValueOnce(json(401, {})).mockResolvedValueOnce(json(401, {}));
    const res = await proxyToBackend(await request("/api/v1/me", { session: session() }), ["me"]);
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ code: "SESSION_ENDED" });
    expect(sessionSetCookie(res)).toMatch(/Max-Age=0/i);
  });

  it("answers ACCOUNT_SUSPENDED and clears the cookie", async () => {
    fetchMock.mockResolvedValueOnce(json(403, { code: "ACCOUNT_SUSPENDED" }));
    const res = await proxyToBackend(await request("/api/v1/me", { session: session() }), ["me"]);
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ code: "ACCOUNT_SUSPENDED" });
    expect(sessionSetCookie(res)).toMatch(/Max-Age=0/i);
  });

  it("forwards anonymous calls without a token", async () => {
    fetchMock.mockResolvedValue(json(200, []));
    await proxyToBackend(await request("/api/v1/leagues"), ["leagues"]);
    expect((fetchMock.mock.calls[0][1].headers as Headers).get("authorization")).toBeNull();
  });

  it("rejects bodies over 1 MB", async () => {
    const req = await request("/api/v1/me", { method: "POST", session: session(), body: { a: "x".repeat(1_100_000) } });
    expect((await proxyToBackend(req, ["me"])).status).toBe(413);
  });

  it("a profile save that completes the profile updates the session cookie", async () => {
    fetchMock.mockResolvedValue(json(200, { userId: "u-1", name: "Arjun", profileComplete: true }));
    const req = await request("/api/v1/profiles/me", { method: "PUT", session: session({ pc: false }), body: { name: "Arjun" } });
    const res = await proxyToBackend(req, ["profiles", "me"]);
    expect(res.status).toBe(200);
    expect((await res.json()).name).toBe("Arjun");
    const cookie = sessionSetCookie(res);
    expect(cookie).toBeDefined();
    const sealed = decodeURIComponent(cookie!.split(";")[0].split("=").slice(1).join("="));
    expect((await openSession(sealed))?.pc).toBe(true);
  });

  it("leaves the cookie alone when completeness didn't change", async () => {
    fetchMock.mockResolvedValue(json(200, { userId: "u-1", profileComplete: true }));
    const req = await request("/api/v1/profiles/me", { method: "PUT", session: session({ pc: true }), body: {} });
    expect(sessionSetCookie(await proxyToBackend(req, ["profiles", "me"]))).toBeUndefined();
  });
});
