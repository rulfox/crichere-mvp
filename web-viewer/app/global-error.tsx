"use client";

import { ServerErrorState } from "@/components/app/States";
import "./(webapp)/app-ui.css";

/** The root layout itself failed: same "Server error" page, with its own html/body. */
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0 }}>
        <div className="app root">
          <ServerErrorState onRetry={reset} />
        </div>
      </body>
    </html>
  );
}
