// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { authBody, json, request, session, sessionSetCookie } from "@/test/server-helpers";
import { resetRefreshCache } from "@/lib/server/refresh";
import { proxy } from "./proxy";

describe("proxy.ts", () => {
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

  it("does nothing while the web app is off", async () => {
    delete process.env.WEB_APP_ENABLED;
    const res = await proxy(await request("/leagues"));
    expect(res.headers.get("location")).toBeNull();
  });

  it("sends signed-out visitors of app pages to sign in, keeping where they were", async () => {
    const res = await proxy(await request("/my-leagues?x=1"));
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost:3000/sign-in?next=%2Fmy-leagues%3Fx%3D1");
  });

  it("leaves league detail and the auction public (WEB-W3 D18)", async () => {
    for (const path of ["/leagues/abc", "/leagues/abc/auction"]) {
      const res = await proxy(await request(path));
      expect(res.headers.get("location")).toBeNull();
    }
    const incomplete = await proxy(await request("/leagues/abc", { session: session({ pc: false }) }));
    expect(incomplete.headers.get("location")).toBeNull();
  });

  it("create and edit need a session and a complete profile (WEB-W4)", async () => {
    const create = await proxy(await request("/leagues/new"));
    expect(create.headers.get("location")).toBe("http://localhost:3000/sign-in?next=%2Fleagues%2Fnew");
    const edit = await proxy(await request("/leagues/abc/edit"));
    expect(edit.headers.get("location")).toBe("http://localhost:3000/sign-in?next=%2Fleagues%2Fabc%2Fedit");
    const setup = await proxy(await request("/leagues/new", { session: session({ pc: false }) }));
    expect(setup.headers.get("location")).toBe("http://localhost:3000/profile/setup");
    const ok = await proxy(await request("/leagues/abc/edit", { session: session() }));
    expect(ok.headers.get("location")).toBeNull();
  });

  it("auction settings and co-organizers need a session and a complete profile (WEB-W5)", async () => {
    for (const page of ["auction-settings", "co-organizers"]) {
      const out = await proxy(await request(`/leagues/abc/${page}`));
      expect(out.headers.get("location")).toBe(`http://localhost:3000/sign-in?next=%2Fleagues%2Fabc%2F${page}`);
      const setup = await proxy(await request(`/leagues/abc/${page}`, { session: session({ pc: false }) }));
      expect(setup.headers.get("location")).toBe("http://localhost:3000/profile/setup");
    }
  });

  it("join and claim need a session and a complete profile, and come back after sign in", async () => {
    const join = await proxy(await request("/leagues/abc/join"));
    expect(join.headers.get("location")).toBe("http://localhost:3000/sign-in?next=%2Fleagues%2Fabc%2Fjoin");
    const claim = await proxy(await request("/leagues/abc/claim"));
    expect(claim.headers.get("location")).toBe("http://localhost:3000/sign-in?next=%2Fleagues%2Fabc%2Fclaim");
    const setup = await proxy(await request("/leagues/abc/claim", { session: session({ pc: false }) }));
    expect(setup.headers.get("location")).toBe("http://localhost:3000/profile/setup");
    const ok = await proxy(await request("/leagues/abc/join", { session: session() }));
    expect(ok.headers.get("location")).toBeNull();
    const signedIn = await proxy(await request("/sign-in?next=/leagues/abc/join", { session: session() }));
    expect(signedIn.headers.get("location")).toBe("http://localhost:3000/leagues/abc/join");
  });

  it("sends signed-in visitors from / and /sign-in to the app", async () => {
    const home = await proxy(await request("/", { session: session() }));
    expect(home.headers.get("location")).toBe("http://localhost:3000/leagues");
    const signIn = await proxy(await request("/sign-in?next=/my-leagues", { session: session() }));
    expect(signIn.headers.get("location")).toBe("http://localhost:3000/my-leagues");
    const evil = await proxy(await request("/sign-in?next=//evil.example", { session: session() }));
    expect(evil.headers.get("location")).toBe("http://localhost:3000/leagues");
  });

  it("keeps the tabs for complete profiles and setup for incomplete ones", async () => {
    const tab = await proxy(await request("/my-leagues", { session: session({ pc: false }) }));
    expect(tab.headers.get("location")).toBe("http://localhost:3000/profile/setup");
    const setup = await proxy(await request("/profile/setup", { session: session({ pc: false }) }));
    expect(setup.headers.get("location")).toBeNull();
    const done = await proxy(await request("/profile/setup", { session: session({ pc: true }) }));
    expect(done.headers.get("location")).toBe("http://localhost:3000/leagues");
  });

  it("sends a signed-in person without a profile to profile setup", async () => {
    const res = await proxy(await request("/", { session: session({ pc: false }) }));
    expect(res.headers.get("location")).toBe("http://localhost:3000/profile/setup");
  });

  it("refreshes a session about to expire and passes the new cookie on", async () => {
    fetchMock.mockResolvedValueOnce(json(200, authBody));
    const res = await proxy(await request("/leagues", { session: session({ atExp: Date.now() + 10_000 }) }));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(res.headers.get("location")).toBeNull();
    expect(sessionSetCookie(res)).toMatch(/HttpOnly/i);
  });

  it("a dead refresh token signs out: cookie cleared, page goes to sign in", async () => {
    fetchMock.mockResolvedValueOnce(json(401, {}));
    const res = await proxy(await request("/leagues", { session: session({ atExp: Date.now() - 1 }) }));
    expect(res.headers.get("location")).toContain("/sign-in?next=%2Fleagues");
    expect(sessionSetCookie(res)).toMatch(/Max-Age=0/i);
  });

  it("suspended during refresh goes to the Suspended screen", async () => {
    fetchMock.mockResolvedValueOnce(json(403, { code: "ACCOUNT_SUSPENDED" }));
    const res = await proxy(await request("/leagues", { session: session({ atExp: Date.now() - 1 }) }));
    expect(res.headers.get("location")).toBe("http://localhost:3000/suspended");
  });

  it("keeps the cookie when the backend is down", async () => {
    fetchMock.mockRejectedValueOnce(new Error("down"));
    const res = await proxy(await request("/leagues", { session: session({ atExp: Date.now() - 1 }) }));
    expect(res.headers.get("location")).toBeNull();
    expect(sessionSetCookie(res)).toBeUndefined();
  });
});
