import { notFound } from "next/navigation";
import { WebAppFrame } from "@/components/app/WebAppFrame";
import { webAppEnabled } from "@/lib/server/config";

/**
 * Every signed-in web-app page (docs/WEB-W1.md). Off (404) until WEB_APP_ENABLED is "true".
 */
/** Read WEB_APP_ENABLED per request, not at build time, so turning it on needs no rebuild. */
export const dynamic = "force-dynamic";

export default function WebAppLayout({ children }: { children: React.ReactNode }) {
  if (!webAppEnabled()) notFound();
  return <WebAppFrame>{children}</WebAppFrame>;
}
