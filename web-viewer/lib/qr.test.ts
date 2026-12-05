import { describe, expect, it } from "vitest";
import { qrPath } from "./qr";

/** Reads the dark modules back out of the path. */
function modules(d: string): Set<string> {
  return new Set([...d.matchAll(/M(\d+) (\d+)h1v1h-1z/g)].map((m) => `${m[1]},${m[2]}`));
}

describe("qrPath (WEB-W3 D21)", () => {
  const link = "upi://pay?pa=kplkochi%40okaxis&pn=Kochi%20Premier%20League&am=500&tn=Player%20fee%20for%20Kochi%20Premier%20League&cu=INR";

  it("is a square of 4n+17 modules with the three finder patterns", () => {
    const { size, d } = qrPath(link);
    expect((size - 17) % 4).toBe(0);
    const dark = modules(d);
    for (const [r, c] of [
      [0, 0],
      [0, size - 7],
      [size - 7, 0],
    ]) {
      // Finder: dark 7x7 ring, light ring inside, dark 3x3 centre.
      expect(dark.has(`${c},${r}`)).toBe(true);
      expect(dark.has(`${c + 6},${r + 6}`)).toBe(true);
      expect(dark.has(`${c + 1},${r + 1}`)).toBe(false);
      expect(dark.has(`${c + 3},${r + 3}`)).toBe(true);
    }
  });

  it("is stable for the same text and changes with it", () => {
    expect(qrPath(link).d).toBe(qrPath(link).d);
    expect(qrPath(link).d).not.toBe(qrPath(link.replace("500", "501")).d);
  });
});
