import type { Metadata } from "next";
import { Dashboard } from "@/components/app/Dashboard";

export const metadata: Metadata = { title: "Leagues", robots: { index: false } };

/** Leagues tab (docs/WEB-W2.md, boards W2 Main / dash-* / area-*). */
export default function LeaguesPage() {
  return <Dashboard />;
}
