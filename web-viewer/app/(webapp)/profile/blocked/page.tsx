import type { Metadata } from "next";
import { BlockedPeople } from "@/components/app/BlockedPeople";

export const metadata: Metadata = { title: "Blocked people", robots: { index: false } };

/** Blocked people (docs/WEB-W6.md, board W7 blocked-notif-states). */
export default function BlockedPeoplePage() {
  return <BlockedPeople />;
}
