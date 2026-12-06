import type { Metadata } from "next";
import { SignInFlow } from "@/components/app/SignInFlow";
import { CouldNotConnect } from "@/components/app/States";
import { serverFetch } from "@/lib/api";
import { safeNext } from "@/lib/next-path";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };
export const dynamic = "force-dynamic";

/** Which OTP path the backend runs (`/auth/config`). The web only does MSG91 (D13). */
async function otpProvider(): Promise<string | null> {
  try {
    const response = await serverFetch("/api/v1/auth/config", { cache: "no-store" });
    if (!response.ok) return null;
    const body = await response.json();
    return typeof body.otpProvider === "string" ? body.otpProvider : null;
  } catch {
    return null;
  }
}

export default async function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  const params = await searchParams;
  const next = safeNext(typeof params.next === "string" ? params.next : null);
  const provider = await otpProvider();
  if (provider === null) return <CouldNotConnect />;
  if (provider !== "msg91") return <CouldNotConnect appOnly />;
  // After a deletion request (WEB-W6): when the account will be erased, as the app's Sign in notice.
  const deleted = typeof params.deleted === "string" && !Number.isNaN(Date.parse(params.deleted)) ? params.deleted : null;
  return <SignInFlow next={next} deletedOn={deleted} />;
}
