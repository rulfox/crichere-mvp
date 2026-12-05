"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { IconName } from "@/components/ui/Icon";
import { Ic } from "./Ic";

/** Sidebar (desktop), rail (tablet) and bottom bar (phone); CSS shows one (W2 app.css shells). */
const TABS: { href: string; label: string; icon: IconName; iconOn: IconName }[] = [
  { href: "/leagues", label: "Dashboard", icon: "sports_cricket", iconOn: "sports_cricket_fill" },
  { href: "/my-leagues", label: "My Leagues", icon: "groups", iconOn: "groups_fill" },
  { href: "/profile", label: "My Profile", icon: "account_circle", iconOn: "account_circle_fill" },
];

/** `pushed`: a screen opened from a tab (league detail, join, claim) has no bottom bar, as in the app. */
export function ShellNav({ pushed = false }: { pushed?: boolean }) {
  const pathname = usePathname();
  // League pages (`/leagues/<id>/...`) belong to the Dashboard tab, as in the app.
  const isOn = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  return (
    <>
      <nav className="sidebar" aria-label="Main">
        <p className="wordmark" style={{ padding: "0 12px 20px" }}>Crichere</p>
        {TABS.map((t) => (
          <Link key={t.href} className={`sideit${isOn(t.href) ? " on" : ""}`} href={t.href} aria-current={isOn(t.href) ? "page" : undefined}>
            <Ic name={isOn(t.href) ? t.iconOn : t.icon} />
            {t.label}
          </Link>
        ))}
      </nav>
      <nav className="rail mrail" aria-label="Main">
        {TABS.map((t) => (
          <Link key={t.href} className={`navit${isOn(t.href) ? " on" : ""}`} href={t.href} aria-current={isOn(t.href) ? "page" : undefined}>
            <span className="pill"><Ic name={isOn(t.href) ? t.iconOn : t.icon} /></span>
            {t.label}
          </Link>
        ))}
      </nav>
      {!pushed && (
      <nav className="navbar mnav" aria-label="Main">
        {TABS.map((t) => (
          <Link key={t.href} className={`navit${isOn(t.href) ? " on" : ""}`} href={t.href} aria-current={isOn(t.href) ? "page" : undefined}>
            <span className="pill"><Ic name={isOn(t.href) ? t.iconOn : t.icon} /></span>
            {t.label}
          </Link>
        ))}
      </nav>
      )}
    </>
  );
}
