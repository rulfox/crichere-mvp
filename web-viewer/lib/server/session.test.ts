// @vitest-environment node
import { afterEach, describe, expect, it } from "vitest";
import { needsRefresh, openSession, sealSession, sessionFromAuth, type Session } from "./session";

const session: Session = { uid: "u-1", at: "access.jwt", atExp: Date.now() + 15 * 60_000, rt: "refresh-token", pc: true };

describe("session cookie", () => {
  afterEach(() => {
    delete process.env.SESSION_SECRET;
  });

  it("round-trips and hides the tokens", async () => {
    const sealed = await sealSession(session);
    expect(sealed).not.toContain("access.jwt");
    expect(sealed).not.toContain("refresh-token");
    expect(await openSession(sealed)).toEqual(session);
  });

  it("rejects a tampered cookie", async () => {
    const sealed = await sealSession(session);
    const parts = sealed.split(".");
    parts[3] = parts[3].slice(0, -2) + (parts[3].endsWith("AA") ? "BB" : "AA");
    expect(await openSession(parts.join("."))).toBeNull();
  });

  it("rejects a cookie sealed with another secret", async () => {
    process.env.SESSION_SECRET = "a".repeat(40);
    const sealed = await sealSession(session);
    process.env.SESSION_SECRET = "b".repeat(40);
    expect(await openSession(sealed)).toBeNull();
  });

  it("treats junk and missing values as signed out", async () => {
    expect(await openSession(undefined)).toBeNull();
    expect(await openSession("not-a-jwe")).toBeNull();
  });

  it("refreshes within a minute of expiry", () => {
    const now = 1_000_000;
    expect(needsRefresh({ ...session, atExp: now + 30_000 }, now)).toBe(true);
    expect(needsRefresh({ ...session, atExp: now + 5 * 60_000 }, now)).toBe(false);
  });

  it("builds a session from the backend AuthResponse", () => {
    expect(
      sessionFromAuth({
        userId: "u",
        accessToken: "a",
        accessTokenExpiresAt: "2026-12-05T10:00:00Z",
        refreshToken: "r",
        profileComplete: false,
      }),
    ).toEqual({ uid: "u", at: "a", atExp: Date.parse("2026-12-05T10:00:00Z"), rt: "r", pc: false });
    expect(sessionFromAuth({ userId: "u", accessToken: "a" })).toBeNull();
  });
});
