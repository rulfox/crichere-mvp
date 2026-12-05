/**
 * Leagues dashboard state, ported from the app's LeagueDashboardViewModel (docs/WEB-W2.md):
 * area filters (State → District) and "near me" are mutually exclusive; each change reloads the
 * list, and only the newest request may write results (`seq`).
 */
export type Area = { code: string; name: string };
export type Point = { lat: number; lng: number };

export type DashboardState<L> = {
  states: Area[];
  districts: Area[];
  state: Area | null;
  district: Area | null;
  near: Point | null;
  locating: boolean;
  locationOff: boolean;
  leagues: L[];
  loading: boolean;
  error: string | null;
  /** Bumped on every reload; a response for an older value is dropped. */
  seq: number;
};

export const LOAD_FAILED = "Couldn't load leagues. Please try again.";
export const LOCATION_FAILED = "Couldn't get your location.";

export function initialDashboard<L>(): DashboardState<L> {
  return {
    states: [],
    districts: [],
    state: null,
    district: null,
    near: null,
    locating: false,
    locationOff: false,
    leagues: [],
    loading: true,
    error: null,
    seq: 0,
  };
}

export type DashboardAction<L> =
  | { type: "states"; states: Area[] }
  | { type: "districts"; stateCode: string; districts: Area[] }
  | { type: "pickState"; state: Area }
  | { type: "pickDistrict"; district: Area }
  | { type: "clearArea" }
  | { type: "nearStart" }
  | { type: "nearFound"; point: Point }
  | { type: "nearFailed"; denied: boolean }
  | { type: "nearOff" }
  | { type: "dismissLocationOff" }
  | { type: "reload" }
  | { type: "loaded"; seq: number; leagues: L[] }
  | { type: "loadFailed"; seq: number };

/** Starts a new load: the list waits for the request this returns the number of. */
function reload<L>(s: DashboardState<L>): DashboardState<L> {
  return { ...s, loading: true, error: null, seq: s.seq + 1 };
}

export function dashboardReducer<L>(s: DashboardState<L>, a: DashboardAction<L>): DashboardState<L> {
  switch (a.type) {
    case "states":
      return { ...s, states: a.states };
    case "districts":
      return s.state?.code === a.stateCode ? { ...s, districts: a.districts } : s;
    case "pickState":
      return reload({ ...s, state: a.state, district: null, districts: [], near: null });
    case "pickDistrict":
      return reload({ ...s, district: a.district, near: null });
    case "clearArea":
      return reload({ ...s, state: null, district: null, districts: [] });
    case "nearStart":
      // Locating owns the list until it answers; a load still running for the old filter is dropped.
      return { ...s, locating: true, near: null, state: null, district: null, districts: [], error: null, seq: s.seq + 1 };
    case "nearFound":
      return reload({ ...s, locating: false, near: a.point, locationOff: false });
    case "nearFailed":
      return {
        ...s,
        locating: false,
        near: null,
        locationOff: a.denied,
        error: a.denied ? null : LOCATION_FAILED,
        loading: false,
      };
    case "nearOff":
      return reload({ ...s, near: null });
    case "dismissLocationOff":
      return { ...s, locationOff: false };
    case "reload":
      return reload(s);
    case "loaded":
      return a.seq === s.seq ? { ...s, loading: false, leagues: a.leagues } : s;
    case "loadFailed":
      return a.seq === s.seq ? { ...s, loading: false, error: LOAD_FAILED } : s;
  }
}

/** The list request for the current filters. */
export function queryOf<L>(s: DashboardState<L>) {
  return s.near ? { nearLat: s.near.lat, nearLng: s.near.lng } : { state: s.state?.name ?? null, district: s.district?.name ?? null };
}

export function hasAreaFilter<L>(s: DashboardState<L>): boolean {
  return !s.near && (s.state !== null || s.district !== null);
}
