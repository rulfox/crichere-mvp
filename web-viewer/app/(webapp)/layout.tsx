import { notFound } from "next/navigation";
import { AppChrome } from "@/components/app/AppChrome";
import { webAppEnabled } from "@/lib/server/config";
import "./app-ui.css";

/**
 * Every signed-in web-app page (docs/WEB-W1.md). Off (404) until WEB_APP_ENABLED is "true".
 * The inline check sends browsers that lack what sign-in and the live auction need to the
 * "Update your browser" page (board W8).
 */
/** Read WEB_APP_ENABLED per request, not at build time, so turning it on needs no rebuild. */
export const dynamic = "force-dynamic";

const BROWSER_CHECK = `(function(){try{var ok=window.fetch&&window.EventSource&&window.Promise&&window.CSS&&CSS.supports&&CSS.supports("selector(:where(a))")&&CSS.supports("display","grid");if(!ok&&location.pathname!=="/unsupported")location.replace("/unsupported");}catch(e){}})();`;

export default function WebAppLayout({ children }: { children: React.ReactNode }) {
  if (!webAppEnabled()) notFound();
  return (
    <div className="app root">
      <script dangerouslySetInnerHTML={{ __html: BROWSER_CHECK }} />
      <AppChrome>{children}</AppChrome>
    </div>
  );
}
