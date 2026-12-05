import type { Metadata } from "next";
import { UnsupportedState } from "@/components/app/States";
import { PLAY_STORE_URL } from "@/lib/store";

export const metadata: Metadata = { title: "Update your browser", robots: { index: false } };

export default function UnsupportedPage() {
  return <UnsupportedState appUrl={PLAY_STORE_URL ?? "/"} />;
}
