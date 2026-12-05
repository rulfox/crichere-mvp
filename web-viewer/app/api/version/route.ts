import { NextResponse } from "next/server";

/** The running build, compared by open tabs to show "A new version of Crichere is ready." */
export function GET() {
  return NextResponse.json(
    { buildId: process.env.NEXT_PUBLIC_BUILD_ID ?? "dev" },
    { headers: { "Cache-Control": "no-store" } },
  );
}
