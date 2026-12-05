"use client";

import { ServerErrorState } from "@/components/app/States";
import "./(webapp)/app-ui.css";

/** A page failed while rendering (board W8 "Server error"). */
export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="app root">
      <ServerErrorState onRetry={reset} />
    </div>
  );
}
