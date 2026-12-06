/**
 * Web Push rules (docs/WEB-PUSH.md D35–D37), kept free of browser APIs so they are unit tested.
 */

export type Permission = "default" | "granted" | "denied";

/** What this browser can do and what the person chose here. */
export type PushState = {
  /** Push API + service worker present and the Firebase web config set. */
  supported: boolean;
  permission: Permission;
  /** "Not now" was pressed on this browser (D37: hides the ask for good). */
  dismissed: boolean;
  /** Turned off in Notifications settings on this browser. */
  off: boolean;
  /**
   * An iPhone / iPad browser tab without push that would get it once added to the Home Screen
   * (iOS 16.4+ web apps; D39): the ask shows and Turn on explains how.
   */
  installForPush: boolean;
};

export const ASK_TITLE = "Turn on notifications";
export const ASK_BODY = "Get told when your league's auction starts and about your leagues, even with this tab closed.";
export const BLOCKED_TITLE = "Notifications are blocked";
export const BLOCKED_BODY =
  "To turn them on, allow notifications for crichere.com in your browser's site settings, then reload.";
export const SETTINGS_TITLE = "Notifications on this browser";
export const SETTINGS_LINE = "Auctions starting, sales and league updates.";
export const IOS_SHEET_TITLE = "Get notifications on iPhone";

/** iPhone, iPad, or iPadOS's desktop-style Safari (reports MacIntel with touch). */
export function isAppleMobile(userAgent: string, platform: string, maxTouchPoints: number): boolean {
  return /iPhone|iPad|iPod/.test(userAgent) || (platform === "MacIntel" && maxTouchPoints > 1);
}

export const SETTINGS_NOTE = "Each browser and phone has its own setting. Turning this off doesn't change the Crichere app.";

export const STORAGE = {
  token: "crichere.push.token",
  dismissed: "crichere.push.dismissed",
  off: "crichere.push.off",
} as const;

/**
 * The card on My leagues: the ask once the person has a league (board: "after you follow or join") while the
 * browser hasn't been asked; "blocked" only right after Turn on was answered with Block (D37).
 */
export function myLeaguesCard(s: PushState, hasLeagues: boolean, justBlocked: boolean): "ask" | "blocked" | null {
  if (!s.supported) return s.installForPush && hasLeagues && !s.dismissed ? "ask" : null;
  if (justBlocked && s.permission === "denied") return "blocked";
  if (!hasLeagues || s.dismissed || s.off || s.permission !== "default") return null;
  return "ask";
}

/** The Notifications page: hidden without support; the blocked card instead of the switch when denied. */
export function settingsView(s: PushState): "hidden" | "blocked" | "on" | "off" {
  if (!s.supported) return "hidden";
  if (s.permission === "denied") return "blocked";
  return s.permission === "granted" && !s.off ? "on" : "off";
}

/** The My profile row's count text ("On" / "Off"), or null to hide the row. */
export function profileRowValue(s: PushState): string | null {
  const v = settingsView(s);
  if (v === "hidden") return null;
  return v === "on" ? "On" : "Off";
}

/** Keep this browser's token registered (each visit, like the app's onNewToken). */
export const shouldRefresh = (s: PushState) => s.supported && s.permission === "granted" && !s.off;

/** Where a tap on a notification goes; mirrored in public/push-sw.js. */
export function notificationLink(data: Record<string, unknown> | undefined | null): string {
  const id = data?.leagueId;
  return typeof id === "string" && /^[A-Za-z0-9-]{1,64}$/.test(id) ? `/leagues/${id}` : "/";
}

export type FirebaseWebConfig = {
  apiKey: string;
  projectId: string;
  messagingSenderId: string;
  appId: string;
  /** Optional: without it the Firebase SDK uses Firebase's default Web Push key (WEB-PUSH D38). */
  vapidKey?: string;
};

/** The Firebase web config from the environment, or null when a required part is missing (push hidden, D37). */
export function firebaseConfig(env: Record<string, string | undefined>): FirebaseWebConfig | null {
  const c = {
    apiKey: env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim() ?? "",
    projectId: env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim() ?? "",
    messagingSenderId: env.NEXT_PUBLIC_FIREBASE_SENDER_ID?.trim() ?? "",
    appId: env.NEXT_PUBLIC_FIREBASE_APP_ID?.trim() ?? "",
  };
  if (!Object.values(c).every((v) => v !== "")) return null;
  const vapidKey = env.NEXT_PUBLIC_FIREBASE_VAPID_KEY?.trim();
  return vapidKey ? { ...c, vapidKey } : c;
}
