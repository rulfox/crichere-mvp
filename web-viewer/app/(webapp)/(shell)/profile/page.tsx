import type { Metadata } from "next";
import { SignOutButton } from "@/components/app/SignOutButton";

export const metadata: Metadata = { title: "My Profile", robots: { index: false } };

/** My profile: build phase W6 (board W7 profile-*). Sign out sits here until then. */
export default function ProfilePage() {
  return (
    <div className="wrap">
      <h1 className="h-page">My Profile</h1>
      <div style={{ marginTop: 24 }}>
        <SignOutButton />
      </div>
    </div>
  );
}
