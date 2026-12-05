import { NextResponse, type NextRequest } from "next/server";
import { backendJson, problemCode } from "./backend";
import { clientIpOf, crossOriginResponse, disabledResponse, readJson, sameOrigin, webError } from "./http";

/** Runs the checks every OTP route shares, then the route's own work. */
export async function otpRoute(
  request: NextRequest,
  work: (body: Record<string, unknown>, clientIp: string | null) => Promise<NextResponse>,
): Promise<NextResponse> {
  const disabled = disabledResponse();
  if (disabled) return disabled;
  if (!sameOrigin(request)) return crossOriginResponse();
  const body = await readJson(request);
  if (!body) return webError(400, "MALFORMED_REQUEST");
  return work(body, clientIpOf(request));
}

/** Calls the backend; a connection failure becomes 502 BACKEND_UNREACHABLE. */
export async function callOtp(path: string, clientIp: string | null, body: unknown): Promise<Response | NextResponse> {
  try {
    return await backendJson(path, { clientIp }, body);
  } catch {
    return webError(502, "BACKEND_UNREACHABLE");
  }
}

/**
 * Forwards a backend answer to the browser. Problem bodies pass through (code, detail,
 * attemptsRemaining, retryAfterSeconds); a 404 from the OTP routes means the backend is on the
 * Firebase provider, which the web doesn't support (D13).
 */
export async function forward(response: Response): Promise<NextResponse> {
  if (response instanceof NextResponse) return response;
  if (response.status === 404) return webError(409, "OTP_PROVIDER_APP_ONLY");
  const { body } = await problemCode(response);
  if (body === null) return webError(response.ok ? 502 : response.status, response.ok ? "BAD_GATEWAY" : "UNKNOWN");
  return NextResponse.json(body, { status: response.status, headers: { "Cache-Control": "no-store" } });
}
