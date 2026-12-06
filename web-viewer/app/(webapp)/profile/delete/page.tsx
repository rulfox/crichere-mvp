import type { Metadata } from "next";
import { DeleteAccount } from "@/components/app/DeleteAccount";

export const metadata: Metadata = { title: "Delete account", robots: { index: false } };
export const dynamic = "force-dynamic";

/** Delete account (docs/WEB-W6.md, boards W7 delete-*). */
export default function DeleteAccountPage() {
  return <DeleteAccount />;
}
