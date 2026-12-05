import { describe, expect, it } from "vitest";
import { groupPhone, maskPhone, sanitizePhone, toE164 } from "./phone";

describe("phone input (same rules as the app)", () => {
  it("keeps digits and strips pasted prefixes", () => {
    expect(sanitizePhone("98765 43210")).toBe("9876543210");
    expect(sanitizePhone("+91 98765-43210")).toBe("9876543210");
    expect(sanitizePhone("919876543210")).toBe("9876543210");
    expect(sanitizePhone("09876543210")).toBe("9876543210");
    expect(sanitizePhone("987654321099")).toBe("9876543210");
  });
  it("accepts only 10-digit numbers starting 6-9", () => {
    expect(toE164("9876543210")).toBe("+919876543210");
    expect(toE164("5876543210")).toBeNull();
    expect(toE164("987654321")).toBeNull();
  });
  it("groups and masks", () => {
    expect(groupPhone("9876543210")).toBe("98765 43210");
    expect(groupPhone("987")).toBe("987");
    expect(maskPhone("9876543210")).toBe("+91 ••••• ••210");
  });
});
