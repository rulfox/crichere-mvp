import type { NextRequest } from "next/server";
import { webError } from "@/lib/server/http";
import { callOtp, forward, otpRoute } from "@/lib/server/otp";

/**
 * Resend on the Verify step. No bot check here: a resend needs a challenge from a checked send,
 * and the backend caps it (3 per challenge, 60s apart, 5 SMS per number per hour).
 */
export async function POST(request: NextRequest) {
  return otpRoute(request, async (body, clientIp) => {
    const challengeId = typeof body.challengeId === "string" ? body.challengeId : "";
    if (!/^[0-9a-f-]{36}$/i.test(challengeId)) return webError(400, "MALFORMED_REQUEST");
    return forward(await callOtp("/api/v1/auth/otp/resend", clientIp, { challengeId }));
  });
}
