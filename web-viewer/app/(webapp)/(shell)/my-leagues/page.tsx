import type { Metadata } from "next";
import { MyLeagues } from "@/components/app/MyLeagues";

export const metadata: Metadata = { title: "My Leagues", robots: { index: false } };

/** My leagues tab (docs/WEB-W2.md, boards W2 my-*). */
export default function MyLeaguesPage() {
  return <MyLeagues />;
}
