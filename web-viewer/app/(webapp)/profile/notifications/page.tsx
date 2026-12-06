import type { Metadata } from "next";
import { NotificationSettings } from "@/components/app/NotificationSettings";

export const metadata: Metadata = { title: "Notifications", robots: { index: false } };

/** Notifications on this browser (docs/WEB-PUSH.md, board W7 blocked-notif-states). */
export default function NotificationsPage() {
  return <NotificationSettings />;
}
