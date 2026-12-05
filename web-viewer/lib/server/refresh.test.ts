// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { refreshSession, resetRefreshCache } from "./refresh";

const authBody = {
  userId: "u-1",
  accessToken: "new-access",
  accessTokenExpiresAt: "2030-01-01T00:00:00Z",
  refreshToken: "new-refresh",
  profileComplete: true,
};

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

describe("single-flight refresh", () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    resetRefreshCache();
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("makes one backend call for many concurrent requests with the same token", async () => {
    fetchMock.mockImplementation(async () => json(200, authBody));
    const results = await Promise.all(Array.from({ length: 6 }, () => refreshSession("old", { clientIp: "1.2.3.4" })));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    for (const r of results) expect(r).toEqual({ kind: "ok", session: expect.objectContaining({ rt: "new-refresh" }) });
  });

  it("answers a late request with the old token from cache for 60s, then forgets", async () => {
    let now = 0;
    fetchMock.mockImplementation(async () => json(200, authBody));
    await refreshSession("old", { clientIp: null }, () => now);
    now = 59_000;
    await refreshSession("old", { clientIp: null }, () => now);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    now = 200_000;
    await refreshSession("old", { clientIp: null }, () => now);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("remembers a rejected token so it is never sent twice (reuse = theft on the backend)", async () => {
    fetchMock.mockImplementation(async () => json(401, { code: "INVALID_CREDENTIALS" }));
    expect(await refreshSession("dead", { clientIp: null })).toEqual({ kind: "ended" });
    expect(await refreshSession("dead", { clientIp: null })).toEqual({ kind: "ended" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("reports suspension", async () => {
    fetchMock.mockImplementation(async () => json(403, { code: "ACCOUNT_SUSPENDED" }));
    expect(await refreshSession("t", { clientIp: null })).toEqual({ kind: "suspended" });
  });

  it("does not cache an outage, so the next request retries", async () => {
    fetchMock.mockRejectedValueOnce(new Error("down")).mockImplementation(async () => json(200, authBody));
    expect(await refreshSession("t", { clientIp: null })).toEqual({ kind: "unavailable" });
    expect((await refreshSession("t", { clientIp: null })).kind).toBe("ok");
  });

  it("sends the client IP with the shared key", async () => {
    fetchMock.mockImplementation(async () => json(200, authBody));
    await refreshSession("t", { clientIp: "49.37.1.2" });
    const headers = fetchMock.mock.calls[0][1].headers as Headers;
    expect(headers.get("X-Crichere-Client-Ip")).toBe("49.37.1.2");
    expect(headers.get("X-Crichere-Web-Key")).toBe("local-dev-web-bff-secret");
    expect(headers.get("Authorization")).toBeNull();
  });
});
