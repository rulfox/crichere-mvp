import type { NextRequest } from "next/server";
import { webError } from "@/lib/server/http";
import { callOtp, forward, otpRoute } from "@/lib/server/otp";
import { verifyTurnstile } from "@/lib/server/turnstile";

/** Sign in, step 1: bot check, then the backend sends the SMS (`/auth/otp/send`). */
export async function POST(request: NextRequest) {
  return otpRoute(request, async (body, clientIp) => {
    const phoneNumber = typeof body.phoneNumber === "string" ? body.phoneNumber : "";
    if (!/^\+91[6-9]\d{9}$/.test(phoneNumber)) return webError(400, "INVALID_PHONE_NUMBER");
    const check = await verifyTurnstile(typeof body.turnstileToken === "string" ? body.turnstileToken : null, clientIp);
    if (check === "failed") return webError(403, "BOT_CHECK_FAILED");
    if (check === "unavailable") return webError(503, "BOT_CHECK_UNAVAILABLE");
    return forward(await callOtp("/api/v1/auth/otp/send", clientIp, { phoneNumber }));
  });
}
