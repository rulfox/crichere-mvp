import { describe, expect, it } from "vitest";
import {
  dashboardReducer,
  hasAreaFilter,
  initialDashboard,
  LOAD_FAILED,
  LOCATION_FAILED,
  queryOf,
  type DashboardAction,
  type DashboardState,
} from "./dashboard-state";

type S = DashboardState<string>;
const run = (actions: DashboardAction<string>[], from: S = initialDashboard<string>()) =>
  actions.reduce((s, a) => dashboardReducer(s, a), from);

const kerala = { code: "KL", name: "Kerala" };
const ekm = { code: "KL-1", name: "Ernakulam" };

describe("dashboard state (LeagueDashboardViewModel)", () => {
  it("starts loading the unfiltered list", () => {
    const s = initialDashboard<string>();
    expect(s.loading).toBe(true);
    expect(queryOf(s)).toEqual({ state: null, district: null });
  });

  it("state then district filter the list by name; picking a state clears the district", () => {
    let s = run([{ type: "pickState", state: kerala }, { type: "pickDistrict", district: ekm }]);
    expect(queryOf(s)).toEqual({ state: "Kerala", district: "Ernakulam" });
    expect(hasAreaFilter(s)).toBe(true);
    s = run([{ type: "pickState", state: { code: "KA", name: "Karnataka" } }], s);
    expect(s.district).toBeNull();
    expect(s.districts).toEqual([]);
  });

  it("districts for a state that is no longer selected are ignored", () => {
    const s = run([
      { type: "pickState", state: kerala },
      { type: "pickState", state: { code: "KA", name: "Karnataka" } },
      { type: "districts", stateCode: "KL", districts: [ekm] },
    ]);
    expect(s.districts).toEqual([]);
  });

  it("near me clears the area filters and lists by the point", () => {
    const s = run([{ type: "pickState", state: kerala }, { type: "nearStart" }, { type: "nearFound", point: { lat: 10, lng: 76 } }]);
    expect(s.state).toBeNull();
    expect(queryOf(s)).toEqual({ nearLat: 10, nearLng: 76 });
    expect(hasAreaFilter(s)).toBe(false);
  });

  it("denied location shows the location-off card; other failures show the error", () => {
    const denied = run([{ type: "nearStart" }, { type: "nearFailed", denied: true }]);
    expect(denied.locationOff).toBe(true);
    expect(denied.error).toBeNull();
    expect(denied.near).toBeNull();
    const failed = run([{ type: "nearStart" }, { type: "nearFailed", denied: false }]);
    expect(failed.error).toBe(LOCATION_FAILED);
    expect(run([{ type: "dismissLocationOff" }], denied).locationOff).toBe(false);
  });

  it("only the newest request may write the list", () => {
    let s = initialDashboard<string>();
    const first = s.seq;
    s = run([{ type: "pickState", state: kerala }], s);
    s = run([{ type: "loaded", seq: first, leagues: ["old"] }], s);
    expect(s.leagues).toEqual([]);
    expect(s.loading).toBe(true);
    s = run([{ type: "loaded", seq: s.seq, leagues: ["kerala"] }], s);
    expect(s).toMatchObject({ leagues: ["kerala"], loading: false });
    s = run([{ type: "reload" }, { type: "loadFailed", seq: s.seq + 1 }], s);
    expect(s.error).toBe(LOAD_FAILED);
  });

  it("turning near me off goes back to the unfiltered list", () => {
    const s = run([{ type: "nearStart" }, { type: "nearFound", point: { lat: 1, lng: 2 } }, { type: "nearOff" }]);
    expect(queryOf(s)).toEqual({ state: null, district: null });
  });
});
