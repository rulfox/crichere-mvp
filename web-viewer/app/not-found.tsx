import { NotFoundState } from "@/components/app/States";
import { webAppEnabled } from "@/lib/server/config";
import "./(webapp)/app-ui.css";

/** Site-wide 404 (board W8). League pages keep their own (leagues/[id]/not-found.tsx). */
export default function NotFound() {
  return (
    <div className="app root">
      <NotFoundState appLive={webAppEnabled()} />
    </div>
  );
}
