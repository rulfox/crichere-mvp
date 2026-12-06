import type { Metadata } from "next";
import Link from "next/link";
import { Ic } from "@/components/app/Ic";
import { ProfileForm } from "@/components/app/ProfileForm";

export const metadata: Metadata = { title: "Edit profile", robots: { index: false } };

/** Edit profile (docs/WEB-W6.md): the setup form with the app's "Edit profile" title, back to My profile. */
export default function EditProfilePage() {
  return (
    <div className="page psetup">
      <header className="pshead">
        <Link className="txtact" href="/profile">
          <Ic name="arrow_back" />
          My profile
        </Link>
      </header>
      <main id="main" className="center">
        <ProfileForm edit />
      </main>
    </div>
  );
}
