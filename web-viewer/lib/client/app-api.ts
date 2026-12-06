import type { RoomState } from "@/lib/auction-room";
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

export type LeagueDetailData = Present<Schemas["LeagueResponse"]>;
export type LeaguePlayer = Present<Schemas["LeaguePlayerResponse"]>;
export type LeagueFranchise = Present<Schemas["LeagueFranchiseResponse"]>;
export type ReportBody = Schemas["ReportRequest"];
export type BlockedPerson = Present<Schemas["BlockedPersonResponse"]>;
export type Ground = Present<Schemas["GroundResponse"]>;
export type LeagueAward = Present<Schemas["LeagueAwardResponse"]>;
export type LeagueRole = Present<Schemas["LeagueRoleResponse"]>;
export type RoleLookup = Present<Schemas["RoleLookupResponse"]>;
export type DeletionStatus = Present<Schemas["AccountDeletionStatusResponse"]>;
type LeagueSave = Schemas["LeagueSaveRequest"];
type AwardSave = Schemas["LeagueAwardSaveRequest"];

type Call<T> = Promise<{ data?: T; error?: unknown; response: Response }>;

async function run<T>(call: () => Call<T>, empty = false): Promise<Result<T>> {
  let out: Awaited<Call<T>>;
  try {
    out = await call();
  } catch {
    return { ok: false, error: NETWORK_ERROR };
  }
  if (out.response.ok && (empty || out.data !== undefined)) return { ok: true, data: out.data as T };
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

  // League detail, join, claim (docs/WEB-W3.md). Calls answering 204 resolve with `undefined`.
  league: (id: string) => as<LeagueDetailData>(run(() => api.GET("/api/v1/leagues/{id}", { params: { path: { id } } }))),
  follow: (id: string, on: boolean) =>
    as<void>(
      run(
        () =>
          on
            ? api.POST("/api/v1/leagues/{id}/follow", { params: { path: { id } } })
            : api.DELETE("/api/v1/leagues/{id}/follow", { params: { path: { id } } }),
        true,
      ),
    ),
  complete: (id: string) => as<LeagueDetailData>(run(() => api.PATCH("/api/v1/leagues/{id}/complete", { params: { path: { id } } }))),
  screenshotUploadUrl: (id: string) =>
    as<PhotoUploadInfo>(run(() => api.POST("/api/v1/leagues/{id}/payment-screenshot-upload-url", { params: { path: { id } } }))),
  franchiseLogoUploadUrl: (id: string) =>
    as<PhotoUploadInfo>(run(() => api.POST("/api/v1/leagues/{id}/franchise-logo-upload-url", { params: { path: { id } } }))),
  join: (leagueId: string, paymentScreenshotUrl: string | null) =>
    as<LeaguePlayer>(
      run(() => api.POST("/api/v1/leagues/{leagueId}/players", { params: { path: { leagueId } }, body: { paymentScreenshotUrl } })),
    ),
  claim: (leagueId: string, body: { name: string; logoUrl: string | null; paymentScreenshotUrl: string | null }) =>
    as<LeagueFranchise>(run(() => api.POST("/api/v1/leagues/{leagueId}/franchises", { params: { path: { leagueId } }, body }))),
  /** Remove a row, request to leave, or approve/dismiss a leave request. */
  rowAction: (leagueId: string, kind: "players" | "franchises", rowId: string, action: RowAction) =>
    as<void>(run(() => rowCall(leagueId, kind, rowId, action), true)),
  report: (body: ReportBody) => as<void>(run(() => api.POST("/api/v1/reports", { body }), true)),
  block: (targetUserId: string, on: boolean) =>
    as<void>(
      run(
        () =>
          on
            ? api.PUT("/api/v1/blocks/{targetUserId}", { params: { path: { targetUserId } } })
            : api.DELETE("/api/v1/blocks/{targetUserId}", { params: { path: { targetUserId } } }),
        true,
      ),
    ),
  blocks: () => as<BlockedPerson[]>(run(() => api.GET("/api/v1/blocks"))),
  // Web Push (docs/WEB-PUSH.md D35): this browser's FCM token.
  registerDeviceToken: (token: string) =>
    as<void>(run(() => api.POST("/api/v1/me/device-tokens", { body: { token, platform: "WEB" } }), true)),
  unregisterDeviceToken: (token: string) =>
    as<void>(run(() => api.POST("/api/v1/me/device-tokens/unregister", { body: { token } }), true)),
  // Create / edit league, grounds (docs/WEB-W4.md).
  createLeague: (body: LeagueSave) => as<LeagueDetailData>(run(() => api.POST("/api/v1/leagues", { body }))),
  updateLeague: (id: string, body: LeagueSave) =>
    as<LeagueDetailData>(run(() => api.PUT("/api/v1/leagues/{id}", { params: { path: { id } }, body }))),
  leagueLogoUploadUrl: (id: string) =>
    as<PhotoUploadInfo>(run(() => api.POST("/api/v1/leagues/{id}/logo-upload-url", { params: { path: { id } } }))),
  leagueBannerUploadUrl: (id: string) =>
    as<PhotoUploadInfo>(run(() => api.POST("/api/v1/leagues/{id}/banner-upload-url", { params: { path: { id } } }))),
  addAward: (id: string, body: AwardSave) =>
    as<LeagueAward>(run(() => api.POST("/api/v1/leagues/{id}/awards", { params: { path: { id } }, body }))),
  updateAward: (id: string, awardId: string, body: AwardSave) =>
    as<LeagueAward>(run(() => api.PUT("/api/v1/leagues/{id}/awards/{awardId}", { params: { path: { id, awardId } }, body }))),
  deleteAward: (id: string, awardId: string) =>
    as<void>(run(() => api.DELETE("/api/v1/leagues/{id}/awards/{awardId}", { params: { path: { id, awardId } } }), true)),
  grounds: (search: string, signal?: AbortSignal) =>
    as<Ground[]>(run(() => api.GET("/api/v1/grounds", { params: { query: { search } }, signal }))),
  createGround: (body: Schemas["GroundCreateRequest"]) => as<Ground>(run(() => api.POST("/api/v1/grounds", { body }))),
  // Auction settings, co-organizers (docs/WEB-W5.md).
  saveAuctionSettings: (id: string, body: Schemas["AuctionSettingsSaveRequest"]) =>
    as<LeagueDetailData>(run(() => api.PUT("/api/v1/leagues/{id}/auction-settings", { params: { path: { id } }, body }))),
  lookupRole: (id: string, phoneNumber: string) =>
    as<RoleLookup>(run(() => api.POST("/api/v1/leagues/{id}/roles/lookup", { params: { path: { id } }, body: { phoneNumber } }))),
  grantRole: (id: string, userId: string) =>
    as<LeagueDetailData>(run(() => api.POST("/api/v1/leagues/{id}/roles", { params: { path: { id } }, body: { userId } }))),
  revokeRole: (id: string, roleId: string) =>
    as<LeagueDetailData>(run(() => api.DELETE("/api/v1/leagues/{id}/roles/{roleId}", { params: { path: { id, roleId } } }))),
  // Live auction for bidders and the organizer (docs/WEB-W5.md D28): actions return the new state.
  auctionAction: (id: string, action: "start" | "next-player" | "sold" | "unsold" | "undo" | "end") =>
    as<RoomState>(run(() => api.POST(`/api/v1/leagues/{id}/auction/${action}` as "/api/v1/leagues/{id}/auction/start", { params: { path: { id } } }))),
  placeBid: (id: string, franchiseId: string, amount: number) =>
    as<RoomState>(run(() => api.POST("/api/v1/leagues/{id}/auction/bids", { params: { path: { id } }, body: { franchiseId, amount } }))),
  toggleExceedPurse: (id: string, allow: boolean) =>
    as<RoomState>(run(() => api.POST("/api/v1/leagues/{id}/auction/toggle-exceed-purse", { params: { path: { id } }, body: { allow } }))),
  // Delete account (docs/WEB-W6.md).
  deletionStatus: () => as<DeletionStatus>(run(() => api.GET("/api/v1/me/deletion"))),
  requestDeletion: () => run(() => api.POST("/api/v1/me/deletion", { body: { confirm: "DELETE" } })) as Promise<Result<{ purgeAfter?: string }>>,
  dismissHandover: (id: string) =>
    as<void>(run(() => api.POST("/api/v1/leagues/{id}/handover-notice/dismiss", { params: { path: { id } } }), true)),
};

export type RowAction = "remove" | "leave" | "approve" | "dismiss";

function rowCall(leagueId: string, kind: "players" | "franchises", rowId: string, action: RowAction) {
  if (kind === "players") {
    const path = { leagueId, playerId: rowId };
    if (action === "remove") return api.DELETE("/api/v1/leagues/{leagueId}/players/{playerId}", { params: { path } });
    if (action === "leave") return api.POST("/api/v1/leagues/{leagueId}/players/{playerId}/leave-request", { params: { path } });
    if (action === "approve") return api.POST("/api/v1/leagues/{leagueId}/players/{playerId}/leave-request/approve", { params: { path } });
    return api.POST("/api/v1/leagues/{leagueId}/players/{playerId}/leave-request/dismiss", { params: { path } });
  }
  const path = { leagueId, franchiseId: rowId };
  if (action === "remove") return api.DELETE("/api/v1/leagues/{leagueId}/franchises/{franchiseId}", { params: { path } });
  if (action === "leave") return api.POST("/api/v1/leagues/{leagueId}/franchises/{franchiseId}/leave-request", { params: { path } });
  if (action === "approve") return api.POST("/api/v1/leagues/{leagueId}/franchises/{franchiseId}/leave-request/approve", { params: { path } });
  return api.POST("/api/v1/leagues/{leagueId}/franchises/{franchiseId}/leave-request/dismiss", { params: { path } });
}
