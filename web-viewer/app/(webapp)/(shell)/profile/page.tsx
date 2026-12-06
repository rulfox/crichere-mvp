import type { Metadata } from "next";
import { MyProfile } from "@/components/app/MyProfile";

export const metadata: Metadata = { title: "My Profile", robots: { index: false } };

/** My profile (docs/WEB-W6.md, boards W7 Main, profile-desktop, profile-states). */
export default function ProfilePage() {
  return <MyProfile />;
}
