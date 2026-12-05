// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { verifyTurnstile } from "./turnstile";

const answer = (body: unknown) => vi.fn(async () => new Response(JSON.stringify(body), { status: 200 })) as unknown as typeof fetch;

describe("Turnstile check", () => {
  afterEach(() => {
    delete process.env.TURNSTILE_SECRET_KEY;
    vi.unstubAllEnvs();
  });

  it("is skipped without a secret outside production", async () => {
    expect(await verifyTurnstile(null, null)).toBe("ok");
  });

  it("fails closed without a secret in production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    expect(await verifyTurnstile("t", null)).toBe("unavailable");
  });

  it("needs a token when a secret is set", async () => {
    process.env.TURNSTILE_SECRET_KEY = "s";
    expect(await verifyTurnstile(null, null, answer({ success: true }))).toBe("failed");
  });

  it("passes a successful answer and fails an unsuccessful one", async () => {
    process.env.TURNSTILE_SECRET_KEY = "s";
    expect(await verifyTurnstile("t", "1.2.3.4", answer({ success: true }))).toBe("ok");
    expect(await verifyTurnstile("t", null, answer({ success: false }))).toBe("failed");
  });

  it("in production also checks action and hostname", async () => {
    vi.stubEnv("NODE_ENV", "production");
    process.env.TURNSTILE_SECRET_KEY = "s";
    expect(await verifyTurnstile("t", null, answer({ success: true, action: "otp-send", hostname: "crichere.com" }))).toBe("ok");
    expect(await verifyTurnstile("t", null, answer({ success: true, action: "other", hostname: "crichere.com" }))).toBe("failed");
    expect(await verifyTurnstile("t", null, answer({ success: true, action: "otp-send", hostname: "evil.example" }))).toBe("failed");
  });

  it("treats a Cloudflare outage as unavailable", async () => {
    process.env.TURNSTILE_SECRET_KEY = "s";
    const down = vi.fn(async () => { throw new Error("x"); }) as unknown as typeof fetch;
    expect(await verifyTurnstile("t", null, down)).toBe("unavailable");
  });
});
