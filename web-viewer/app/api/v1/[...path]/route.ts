import type { NextRequest } from "next/server";
import { proxyToBackend } from "@/lib/server/api-proxy";

type Ctx = { params: Promise<{ path: string[] }> };

async function handle(request: NextRequest, { params }: Ctx) {
  return proxyToBackend(request, (await params).path);
}

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;
