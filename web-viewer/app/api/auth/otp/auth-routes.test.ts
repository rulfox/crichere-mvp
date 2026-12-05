// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { authBody, json, request, session, sessionSetCookie } from "@/test/server-helpers";
import { openSession, SESSION_COOKIE } from "@/lib/server/session";
import { POST as send } from "./send/route";
import { POST as verify } from "./verify/route";
import { POST as logout } from "../logout/route";

const CHALLENGE = "0b7f6d0e-8f7e-4f61-9a43-3c1d2c7b5a10";

describe("web OTP routes", () => {
  let fetchMock: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    process.env.WEB_APP_ENABLED = "true";
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env.WEB_APP_ENABLED;
    delete process.env.TURNSTILE_SECRET_KEY;
  });

  it("send: rejects a bad number before calling anyone", async () => {
    const res = await send(await request("/api/auth/otp/send", { method: "POST", body: { phoneNumber: "+91123" } }));
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ code: "INVALID_PHONE_NUMBER" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("send: refuses another site's form", async () => {
    const res = await send(
      await request("/api/auth/otp/send", { method: "POST", origin: "https://evil.example", body: { phoneNumber: "+919876543210" } }),
    );
    expect(res.status).toBe(403);
  });

  it("send: a failed bot check never reaches the backend", async () => {
    process.env.TURNSTILE_SECRET_KEY = "secret";
    fetchMock.mockResolvedValueOnce(json(200, { success: false }));
    const res = await send(
      await request("/api/auth/otp/send", { method: "POST", body: { phoneNumber: "+919876543210", turnstileToken: "t" } }),
    );
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ code: "BOT_CHECK_FAILED" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0][0])).toContain("challenges.cloudflare.com");
  });

  it("send: forwards the challenge and the client IP", async () => {
    fetchMock.mockResolvedValueOnce(json(200, { challengeId: CHALLENGE, expiresAt: "x", resendAvailableAt: "y" }));
    const res = await send(
      await request("/api/auth/otp/send", { method: "POST", body: { phoneNumber: "+919876543210" }, headers: { "x-real-ip": "49.2.3.4" } }),
    );
    expect(res.status).toBe(200);
    expect((await res.json()).challengeId).toBe(CHALLENGE);
    expect((fetchMock.mock.calls[0][1].headers as Headers).get("x-crichere-client-ip")).toBe("49.2.3.4");
  });

  it("send: passes backend problems through (rate limit)", async () => {
    fetchMock.mockResolvedValueOnce(json(429, { code: "RATE_LIMIT_EXCEEDED", retryAfterSeconds: 30 }));
    const res = await send(await request("/api/auth/otp/send", { method: "POST", body: { phoneNumber: "+919876543210" } }));
    expect(res.status).toBe(429);
    expect(await res.json()).toMatchObject({ code: "RATE_LIMIT_EXCEEDED", retryAfterSeconds: 30 });
  });

  it("send: backend on the Firebase provider (404) becomes OTP_PROVIDER_APP_ONLY", async () => {
    fetchMock.mockResolvedValueOnce(json(404, { code: "NOT_FOUND" }));
    const res = await send(await request("/api/auth/otp/send", { method: "POST", body: { phoneNumber: "+919876543210" } }));
    expect(await res.json()).toEqual({ code: "OTP_PROVIDER_APP_ONLY" });
  });

  it("verify: sets the encrypted cookie and never returns tokens", async () => {
    fetchMock.mockResolvedValueOnce(json(200, authBody));
    const res = await verify(
      await request("/api/auth/otp/verify", { method: "POST", body: { challengeId: CHALLENGE, code: "123456", termsAccepted: true } }),
    );
    expect(res.status).toBe(200);
    const text = await res.text();
    expect(text).toBe(JSON.stringify({ profileComplete: true, accountRestored: false }));
    expect(text).not.toContain("access-2");
    const cookie = sessionSetCookie(res)!;
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/Secure/i);
    expect(cookie).toMatch(/SameSite=lax/i);
    const value = cookie.slice(`${SESSION_COOKIE}=`.length).split(";")[0];
    expect(await openSession(value)).toMatchObject({ at: "access-2", rt: "refresh-2" });
  });

  it("verify: wrong code passes attemptsRemaining through, no cookie", async () => {
    fetchMock.mockResolvedValueOnce(json(400, { code: "INVALID_OTP", attemptsRemaining: 2 }));
    const res = await verify(
      await request("/api/auth/otp/verify", { method: "POST", body: { challengeId: CHALLENGE, code: "000000", termsAccepted: true } }),
    );
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ code: "INVALID_OTP", attemptsRemaining: 2 });
    expect(sessionSetCookie(res)).toBeUndefined();
  });

  it("verify: malformed input is refused locally", async () => {
    const res = await verify(await request("/api/auth/otp/verify", { method: "POST", body: { challengeId: "x", code: "12" } }));
    expect(res.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("logout: revokes the refresh token and clears the cookie", async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
    const res = await logout(await request("/api/auth/logout", { method: "POST", session: session() }));
    expect(res.status).toBe(204);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ refreshToken: "refresh-1" });
    expect(sessionSetCookie(res)).toMatch(/Max-Age=0/i);
  });

  it("all routes are 404 while the web app is off", async () => {
    delete process.env.WEB_APP_ENABLED;
    const res = await send(await request("/api/auth/otp/send", { method: "POST", body: { phoneNumber: "+919876543210" } }));
    expect(res.status).toBe(404);
  });
});
