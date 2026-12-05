import { AppChrome } from "./AppChrome";
import "@/app/(webapp)/app-ui.css";

/**
 * The web app's page root (docs/WEB-W1.md): `.app root`, the old-browser check and AppChrome
 * (offline bar, new version, session ended). Used by the `(webapp)` layout and by the league pages
 * under `/leagues/<id>`, which sit beside the public share card rather than in that group (WEB-W3 D18).
 * The inline check sends browsers that lack what sign-in and the live auction need to the
 * "Update your browser" page (board W8).
 */
const BROWSER_CHECK = `(function(){try{var ok=window.fetch&&window.EventSource&&window.Promise&&window.CSS&&CSS.supports&&CSS.supports("selector(:where(a))")&&CSS.supports("display","grid");if(!ok&&location.pathname!=="/unsupported")location.replace("/unsupported");}catch(e){}})();`;

export function WebAppFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="app root">
      <script dangerouslySetInnerHTML={{ __html: BROWSER_CHECK }} />
      <AppChrome>{children}</AppChrome>
    </div>
  );
}
