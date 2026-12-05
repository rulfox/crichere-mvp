import type { Metadata } from "next";

export const metadata: Metadata = { title: "My Leagues", robots: { index: false } };

/** My leagues: build phase W2 (board W2 my-*). */
export default function MyLeaguesPage() {
  return (
    <div className="wrap">
      <h1 className="h-page">My Leagues</h1>
    </div>
  );
}
