import type { Metadata } from "next";
import { Suspended } from "@/components/app/States";

export const metadata: Metadata = { title: "Account suspended", robots: { index: false } };

export default function SuspendedPage() {
  return <Suspended />;
}
