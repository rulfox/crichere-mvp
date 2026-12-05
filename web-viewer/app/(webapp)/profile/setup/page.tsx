import type { Metadata } from "next";
import { ProfileForm } from "@/components/app/ProfileForm";

export const metadata: Metadata = { title: "Set up your profile", robots: { index: false } };

/** Profile setup (docs/WEB-W2.md, boards W1 profile-*). proxy.ts sends complete profiles to the tabs. */
export default function ProfileSetupPage() {
  return (
    <div className="page psetup">
      <header className="pshead">
        <p className="wordmark">Crichere</p>
      </header>
      <main id="main" className="center">
        <ProfileForm />
      </main>
    </div>
  );
}
