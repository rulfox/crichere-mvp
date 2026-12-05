import type { components } from "@/lib/api-types";
import { api, NETWORK_ERROR, type ApiError, type Result } from "./web-api";

/**
 * Signed-in screens' calls (docs/WEB-W2.md), all through the `/api/v1` session proxy. Each returns
 * a `Result` so screens show their own error state instead of throwing.
 */
type Schemas = components["schemas"];

/**
 * The spec has no `required` lists, so every generated field is optional. The backend always
 * sends every field (Kotlin data classes, nulls included), so responses are typed with every key
 * present; nullable fields stay `| null`.
 */
type Present<T> = { [K in keyof T]-?: Exclude<T[K], undefined> };

export type Profile = Present<Schemas["ProfileResponse"]>;
export type ProfileUpdate = Schemas["ProfileUpdateRequest"];
export type PhotoUploadInfo = Present<Schemas["PhotoUploadUrlResponse"]> & { fields: Record<string, string> };
export type StateOption = Present<Schemas["StateResponse"]>;
export type DistrictOption = Present<Schemas["DistrictResponse"]>;
export type LeagueCardData = Present<Schemas["LeagueResponse"]>;
export type LeagueSummary = Present<Schemas["LeagueSummaryResponse"]>;
export type MyLeagues = { organizing: LeagueSummary[]; playing: LeagueSummary[]; franchiseOwner: LeagueSummary[]; following: LeagueSummary[] };

type Call<T> = Promise<{ data?: T; error?: unknown; response: Response }>;

async function run<T>(call: () => Call<T>): Promise<Result<T>> {
  let out: Awaited<Call<T>>;
  try {
    out = await call();
  } catch {
    return { ok: false, error: NETWORK_ERROR };
  }
  if (out.response.ok && out.data !== undefined) return { ok: true, data: out.data };
  const body = (out.error ?? {}) as Record<string, unknown>;
  const error: ApiError = {
    status: out.response.status,
    code: typeof body.code === "string" ? body.code : out.response.status >= 500 ? "UNAVAILABLE" : "UNKNOWN",
    detail: typeof body.detail === "string" ? body.detail : undefined,
  };
  return { ok: false, error };
}

export type LeagueQuery = { state?: string | null; district?: string | null } | { nearLat: number; nearLng: number };

/** Narrows a generated response type to the present-keys shape above. */
const as = <T>(r: Promise<Result<unknown>>) => r as Promise<Result<T>>;

export const appApi = {
  profile: () => as<Profile>(run(() => api.GET("/api/v1/profiles/me"))),
  saveProfile: (body: ProfileUpdate) => as<Profile>(run(() => api.PUT("/api/v1/profiles/me", { body }))),
  photoUploadUrl: () => as<PhotoUploadInfo>(run(() => api.POST("/api/v1/profiles/me/photo-upload-url"))),
  states: () => as<StateOption[]>(run(() => api.GET("/api/v1/reference/states"))),
  districts: (stateCode: string) =>
    as<DistrictOption[]>(
      run(() => api.GET("/api/v1/reference/states/{state}/districts", { params: { path: { state: stateCode } } })),
    ),
  leagues: (query: LeagueQuery) => {
    const params =
      "nearLat" in query
        ? { nearLat: query.nearLat, nearLng: query.nearLng }
        : { state: query.state ?? undefined, district: query.district ?? undefined };
    return as<LeagueCardData[]>(run(() => api.GET("/api/v1/leagues", { params: { query: params } })));
  },
  myLeagues: () => as<MyLeagues>(run(() => api.GET("/api/v1/me/leagues"))),
};
