import { describe, expect, it } from "vitest";
import { safeNext } from "./next-path";

describe("safeNext", () => {
  it("keeps a path on this site", () => {
    expect(safeNext("/leagues")).toBe("/leagues");
    expect(safeNext("/my-leagues?tab=2#x")).toBe("/my-leagues?tab=2#x");
  });
  it.each([
    "https://evil.example",
    "//evil.example/x",
    "/\\evil.example",
    "javascript:alert(1)",
    "/sign-in?next=/x",
    "/api/v1/me",
    "/a\u0000b",
    "",
    null,
    "leagues",
  ])("refuses %s", (value) => {
    expect(safeNext(value as string | null)).toBeNull();
  });
});
