import { NextResponse, type NextRequest } from "next/server";
import { disabledResponse, sessionOf } from "@/lib/server/http";

/** Whether this browser is signed in. proxy.ts has already refreshed the cookie if it was due. */
export async function GET(request: NextRequest) {
  const disabled = disabledResponse();
  if (disabled) return disabled;
  const session = await sessionOf(request);
  return NextResponse.json(
    session ? { signedIn: true, userId: session.uid, profileComplete: session.pc } : { signedIn: false },
    { headers: { "Cache-Control": "no-store" } },
  );
}
