import { NextResponse, type NextRequest } from "next/server";
import { backendJson } from "@/lib/server/backend";
import { clearSessionCookie, clientIpOf, crossOriginResponse, disabledResponse, sameOrigin, sessionOf } from "@/lib/server/http";

/** Sign out: revoke the refresh token on the backend (best effort), then drop the cookie. */
export async function POST(request: NextRequest) {
  const disabled = disabledResponse();
  if (disabled) return disabled;
  if (!sameOrigin(request)) return crossOriginResponse();
  const session = await sessionOf(request);
  if (session) {
    try {
      await backendJson("/api/v1/auth/logout", { clientIp: clientIpOf(request) }, { refreshToken: session.rt });
    } catch {
      // The cookie goes anyway; the token expires on its own.
    }
  }
  const response = new NextResponse(null, { status: 204 });
  clearSessionCookie(response);
  return response;
}
