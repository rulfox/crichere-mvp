import type { Metadata } from "next";

export const metadata: Metadata = { title: "Leagues", robots: { index: false } };

/** Dashboard: build phase W2 (board W2 dash-*). */
export default function LeaguesPage() {
  return (
    <div className="wrap">
      <h1 className="h-page">Leagues</h1>
    </div>
  );
}
