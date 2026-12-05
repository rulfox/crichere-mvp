// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { clientIpFrom, isIpLiteral } from "./backend";
import { readBodyCapped } from "./http";

/** A body streamed in chunks with no Content-Length, like a chunked upload. */
function chunked(chunks: number[]): Request {
  let pulled = 0;
  const stream = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (pulled === chunks.length) return controller.close();
      controller.enqueue(new Uint8Array(chunks[pulled++]));
    },
  });
  return new Request("http://localhost/x", { method: "POST", body: stream, duplex: "half" } as RequestInit);
}

describe("readBodyCapped", () => {
  it("reads a body under the cap", async () => {
    const bytes = await readBodyCapped(new Request("http://localhost/x", { method: "POST", body: "hello" }), 10);
    expect(bytes).not.toBe("too-large");
    expect(new TextDecoder().decode(bytes as Uint8Array)).toBe("hello");
  });

  it("refuses a declared Content-Length over the cap without reading", async () => {
    const req = new Request("http://localhost/x", { method: "POST", body: "hello", headers: { "content-length": "999" } });
    expect(await readBodyCapped(req, 10)).toBe("too-large");
  });

  it("stops a chunked body without Content-Length once it passes the cap", async () => {
    const req = chunked([6, 6, 6, 6]);
    expect(await readBodyCapped(req, 10)).toBe("too-large");
  });

  it("null when there is no body", async () => {
    expect(await readBodyCapped(new Request("http://localhost/x"), 10)).toBeNull();
  });
});

describe("clientIpFrom", () => {
  afterEach(() => vi.unstubAllEnvs());
  const h = (init: Record<string, string>) => new Headers(init);

  it("takes X-Real-IP", () => {
    expect(clientIpFrom(h({ "x-real-ip": "49.1.2.3", "x-forwarded-for": "1.1.1.1" }))).toBe("49.1.2.3");
  });

  it("drops a value that is not an IP literal", () => {
    expect(clientIpFrom(h({ "x-real-ip": "evil.example" }))).toBeNull();
    expect(clientIpFrom(h({ "x-forwarded-for": "not-an-ip, 10.0.0.1" }))).toBeNull();
  });

  it("ignores X-Forwarded-For in production (the client writes the left-most hop)", () => {
    vi.stubEnv("NODE_ENV", "production");
    expect(clientIpFrom(h({ "x-forwarded-for": "1.2.3.4" }))).toBeNull();
  });

  it("uses X-Forwarded-For outside production, where there is no edge", () => {
    expect(clientIpFrom(h({ "x-forwarded-for": "::1, 10.0.0.1" }))).toBe("::1");
  });

  it("isIpLiteral accepts v4 and v6, rejects names", () => {
    expect(isIpLiteral("203.0.113.9")).toBe(true);
    expect(isIpLiteral("2001:db8::1")).toBe(true);
    expect(isIpLiteral("256.1.1.1")).toBe(false);
    expect(isIpLiteral("localhost")).toBe(false);
  });
});
