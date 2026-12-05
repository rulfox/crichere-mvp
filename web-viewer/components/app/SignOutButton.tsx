"use client";

import { useState } from "react";
import { hardNavigate } from "@/lib/client/navigate";
import { authApi } from "@/lib/client/web-api";

export function SignOutButton() {
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      className="pill42 o"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await authApi.signOut();
        hardNavigate("/sign-in");
      }}
    >
      Sign out
    </button>
  );
}
