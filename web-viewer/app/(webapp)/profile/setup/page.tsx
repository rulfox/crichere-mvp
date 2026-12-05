import type { Metadata } from "next";

export const metadata: Metadata = { title: "Set up your profile", robots: { index: false } };

/** Profile setup is build phase W2 (board W1 profile-*). Until then this page only holds the route. */
export default function ProfileSetupPage() {
  return (
    <main id="main" className="center">
      <div className="sheet">
        <h1 className="h-screen">Set up your profile</h1>
        <p className="lead" style={{ marginTop: 10 }}>Coming in the next web update. Use the Crichere app to finish your profile.</p>
      </div>
    </main>
  );
}
