import { NextResponse, type NextRequest } from "next/server";
import { setSessionCookie, webError } from "@/lib/server/http";
import { callOtp, forward, otpRoute } from "@/lib/server/otp";
import { sessionFromAuth } from "@/lib/server/session";

/**
 * Sign in, step 2. On success the tokens go into the encrypted session cookie and the browser only
 * learns profileComplete / accountRestored: tokens never reach page scripts (D11).
 */
export async function POST(request: NextRequest) {
  return otpRoute(request, async (body, clientIp) => {
    const challengeId = typeof body.challengeId === "string" ? body.challengeId : "";
    const code = typeof body.code === "string" ? body.code : "";
    if (!/^[0-9a-f-]{36}$/i.test(challengeId) || !/^\d{6}$/.test(code)) return webError(400, "MALFORMED_REQUEST");
    const response = await callOtp("/api/v1/auth/otp/verify", clientIp, {
      challengeId,
      code,
      termsAccepted: body.termsAccepted === true,
    });
    if (response instanceof NextResponse || !response.ok) return forward(response);

    const auth = await response.json();
    const session = sessionFromAuth(auth);
    if (!session) return webError(502, "BAD_GATEWAY");
    const result = NextResponse.json(
      { profileComplete: session.pc, accountRestored: auth.accountRestored === true },
      { headers: { "Cache-Control": "no-store" } },
    );
    await setSessionCookie(result, session);
    return result;
  });
}
