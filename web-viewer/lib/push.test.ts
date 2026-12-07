import { describe, expect, it } from "vitest";
import { firebaseConfig, isAppleMobile, myLeaguesCard, notificationLink, profileRowValue, settingsView, shouldRefresh, type PushState } from "./push";

const base: PushState = { supported: true, permission: "default", dismissed: false, off: false, installForPush: false };
const st = (o: Partial<PushState>): PushState => ({ ...base, ...o });

describe("myLeaguesCard (D37)", () => {
  it("asks once the person has a league and the browser hasn't been asked", () => {
    expect(myLeaguesCard(base, true, false)).toBe("ask");
  });
  it("no ask without leagues, after Not now, when off, or once answered", () => {
    expect(myLeaguesCard(base, false, false)).toBeNull();
    expect(myLeaguesCard(st({ dismissed: true }), true, false)).toBeNull();
    expect(myLeaguesCard(st({ off: true }), true, false)).toBeNull();
    expect(myLeaguesCard(st({ permission: "granted" }), true, false)).toBeNull();
    expect(myLeaguesCard(st({ permission: "denied" }), true, false)).toBeNull();
  });
  it("blocked card only right after Turn on was answered with Block", () => {
    expect(myLeaguesCard(st({ permission: "denied" }), true, true)).toBe("blocked");
    expect(myLeaguesCard(st({ permission: "granted" }), true, true)).toBeNull();
  });
  it("nothing at all without push support", () => {
    expect(myLeaguesCard(st({ supported: false }), true, true)).toBeNull();
  });
  it("iPhone Safari tab: the ask shows (Turn on explains Add to Home Screen, D39)", () => {
    const ios = st({ supported: false, installForPush: true });
    expect(myLeaguesCard(ios, true, false)).toBe("ask");
    expect(myLeaguesCard(ios, false, false)).toBeNull();
    expect(myLeaguesCard({ ...ios, dismissed: true }, true, false)).toBeNull();
    expect(settingsView(ios)).toBe("hidden");
  });
});

describe("settings and the profile row", () => {
  it("hidden without support", () => {
    expect(settingsView(st({ supported: false }))).toBe("hidden");
    expect(profileRowValue(st({ supported: false }))).toBeNull();
  });
  it("blocked when the browser denies", () => {
    expect(settingsView(st({ permission: "denied" }))).toBe("blocked");
    expect(profileRowValue(st({ permission: "denied" }))).toBe("Off");
  });
  it("on only when granted and not turned off here", () => {
    expect(settingsView(st({ permission: "granted" }))).toBe("on");
    expect(profileRowValue(st({ permission: "granted" }))).toBe("On");
    expect(settingsView(st({ permission: "granted", off: true }))).toBe("off");
    expect(settingsView(base)).toBe("off");
  });
  it("refreshes the token only when on", () => {
    expect(shouldRefresh(st({ permission: "granted" }))).toBe(true);
    expect(shouldRefresh(st({ permission: "granted", off: true }))).toBe(false);
    expect(shouldRefresh(base)).toBe(false);
    expect(shouldRefresh(st({ supported: false, permission: "granted" }))).toBe(false);
  });
});

describe("isAppleMobile", () => {
  it("iPhone, iPad and iPadOS desktop-mode Safari", () => {
    expect(isAppleMobile("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)", "iPhone", 5)).toBe(true);
    expect(isAppleMobile("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", "MacIntel", 5)).toBe(true);
    expect(isAppleMobile("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", "MacIntel", 0)).toBe(false);
    expect(isAppleMobile("Mozilla/5.0 (Linux; Android 15)", "Linux armv8l", 5)).toBe(false);
  });
});

describe("notificationLink", () => {
  it("opens the league for a plain id", () => {
    expect(notificationLink({ leagueId: "6f1c2d9e-0b7a-4a51-9c11-1d2e3f4a5b6c" })).toBe("/leagues/6f1c2d9e-0b7a-4a51-9c11-1d2e3f4a5b6c");
  });
  it("falls back to / for anything else", () => {
    expect(notificationLink({ leagueId: "../admin" })).toBe("/");
    expect(notificationLink({ leagueId: "//evil.example" })).toBe("/");
    expect(notificationLink({ leagueId: 5 })).toBe("/");
    expect(notificationLink({})).toBe("/");
    expect(notificationLink(null)).toBe("/");
  });
});

describe("firebaseConfig", () => {
  const env = {
    NEXT_PUBLIC_FIREBASE_API_KEY: "k",
    NEXT_PUBLIC_FIREBASE_PROJECT_ID: "p",
    NEXT_PUBLIC_FIREBASE_SENDER_ID: "1",
    NEXT_PUBLIC_FIREBASE_APP_ID: "a",
    NEXT_PUBLIC_FIREBASE_VAPID_KEY: "v",
  };
  it("needs the four app parts; the Web Push key is optional (D38)", () => {
    expect(firebaseConfig(env)).toEqual({ apiKey: "k", projectId: "p", messagingSenderId: "1", appId: "a", vapidKey: "v" });
    expect(firebaseConfig({ ...env, NEXT_PUBLIC_FIREBASE_VAPID_KEY: " " })).toEqual({ apiKey: "k", projectId: "p", messagingSenderId: "1", appId: "a" });
    expect(firebaseConfig({ ...env, NEXT_PUBLIC_FIREBASE_APP_ID: "" })).toBeNull();
    expect(firebaseConfig({})).toBeNull();
  });
});
