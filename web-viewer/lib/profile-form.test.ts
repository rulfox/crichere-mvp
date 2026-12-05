import { describe, expect, it } from "vitest";
import {
  EMPTY_PROFILE,
  firstMissingField,
  fromProfile,
  initials,
  isDirty,
  isSaveEnabled,
  nameError,
  toUpdate,
  withRole,
  withState,
  type ProfileValues,
} from "./profile-form";

const complete: ProfileValues = {
  name: "Arjun Menon",
  photoUrl: "https://media/x.jpg",
  state: "Kerala",
  district: "Ernakulam",
  playingRole: "ALL_ROUNDER",
  battingStyle: "RIGHT_HAND",
  bowlingStyle: "RIGHT_ARM_MEDIUM",
};

describe("profile form rules (ProfileSetupViewModel)", () => {
  it("save needs every field, and bowling only for bowlers and all-rounders", () => {
    expect(isSaveEnabled(complete)).toBe(true);
    expect(isSaveEnabled(complete, true)).toBe(false);
    for (const key of ["name", "photoUrl", "state", "district", "playingRole", "battingStyle", "bowlingStyle"] as const) {
      expect(isSaveEnabled({ ...complete, [key]: key === "name" ? "  " : null })).toBe(false);
    }
    expect(isSaveEnabled({ ...complete, playingRole: "BATSMAN", bowlingStyle: null })).toBe(true);
    expect(isSaveEnabled({ ...complete, playingRole: "BATSMAN" })).toBe(false);
  });

  it("choosing a role without bowling clears the bowling style; one with bowling keeps it", () => {
    expect(withRole(complete, "WICKETKEEPER").bowlingStyle).toBeNull();
    expect(withRole(complete, "BOWLER").bowlingStyle).toBe("RIGHT_ARM_MEDIUM");
  });

  it("choosing another state clears the district; the same state keeps it", () => {
    expect(withState(complete, "Karnataka")).toMatchObject({ state: "Karnataka", district: null });
    expect(withState(complete, "Kerala").district).toBe("Ernakulam");
  });

  it("first missing field follows the app's order", () => {
    expect(firstMissingField(EMPTY_PROFILE)).toBe("name");
    expect(firstMissingField({ ...complete, photoUrl: null, state: null })).toBe("photo");
    expect(firstMissingField({ ...complete, district: null })).toBe("district");
    expect(firstMissingField({ ...complete, bowlingStyle: null })).toBe("bowling");
    expect(firstMissingField({ ...complete, playingRole: "BATSMAN", bowlingStyle: null })).toBeNull();
    expect(firstMissingField(complete)).toBeNull();
  });

  it("a name needs at least two letters", () => {
    expect(nameError("A")).toBe("Enter your full name.");
    expect(nameError(" A ")).toBe("Enter your full name.");
    expect(nameError("Al")).toBeNull();
  });

  it("dirty compares with what was loaded", () => {
    expect(isDirty(complete, null)).toBe(false);
    expect(isDirty(complete, { ...complete })).toBe(false);
    expect(isDirty({ ...complete, name: "Arjun Menon K" }, complete)).toBe(true);
  });

  it("the request drops a bowling style the role doesn't have", () => {
    expect(toUpdate({ ...complete, playingRole: "BATSMAN" }).bowlingStyle).toBeNull();
    expect(toUpdate(complete).bowlingStyle).toBe("RIGHT_ARM_MEDIUM");
  });

  it("reads the backend profile, treating unknown values as unset", () => {
    expect(fromProfile({ name: null, playingRole: "CAPTAIN", battingStyle: "LEFT_HAND" })).toEqual({
      ...EMPTY_PROFILE,
      battingStyle: "LEFT_HAND",
    });
  });

  it("initials are the first letters of the first two words", () => {
    expect(initials("Arjun Menon K")).toBe("AM");
    expect(initials("arjun")).toBe("A");
    expect(initials("  ")).toBe("");
  });
});
