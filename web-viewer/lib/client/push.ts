/**
 * Web Push in the browser (docs/WEB-PUSH.md D35): FCM token through the Firebase JS SDK (loaded only when
 * needed) with our own service worker `/push-sw.js`; the token goes to `POST /me/device-tokens` as `WEB`.
 * A page that already has `window.__crichereMessaging` (the e2e tests inject a stand-in) uses it instead.
 */
import { firebaseConfig, isAppleMobile, shouldRefresh, STORAGE, type Permission, type PushState } from "@/lib/push";
import { appApi } from "./app-api";

// Literal reads so Next inlines them into the client bundle.
const CONFIG = firebaseConfig({
  NEXT_PUBLIC_FIREBASE_API_KEY: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  NEXT_PUBLIC_FIREBASE_SENDER_ID: process.env.NEXT_PUBLIC_FIREBASE_SENDER_ID,
  NEXT_PUBLIC_FIREBASE_APP_ID: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  NEXT_PUBLIC_FIREBASE_VAPID_KEY: process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY,
});

export type Messaging = {
  getToken(sw: ServiceWorkerRegistration): Promise<string>;
  deleteToken(): Promise<void>;
};

declare global {
  interface Window {
    __crichereMessaging?: Messaging;
  }
}

const SW_URL = "/push-sw.js";

function store(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}
function save(key: string, value: string | null) {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // Private mode / blocked storage: the choice just isn't remembered.
  }
}

function browserSupports(): boolean {
  return (
    typeof window !== "undefined" &&
    "Notification" in window &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    (CONFIG !== null || Boolean(window.__crichereMessaging))
  );
}

/** Snapshot of this browser's push state (D37). */
/** D39: an iPhone/iPad Safari tab (not the Home Screen app) has no Push API until the site is added. */
function needsInstall(): boolean {
  if (typeof window === "undefined" || (CONFIG === null && !window.__crichereMessaging)) return false;
  const standalone =
    (navigator as Navigator & { standalone?: boolean }).standalone === true || window.matchMedia?.("(display-mode: standalone)").matches;
  return !standalone && isAppleMobile(navigator.userAgent, navigator.platform, navigator.maxTouchPoints ?? 0);
}

export function readPushState(): PushState {
  const supported = browserSupports();
  return {
    supported,
    permission: supported ? (Notification.permission as Permission) : "default",
    dismissed: store(STORAGE.dismissed) === "1",
    off: store(STORAGE.off) === "1",
    installForPush: !supported && needsInstall(),
  };
}

// A tiny store so components read the state with useSyncExternalStore (no hydration mismatch, no effect setState).
const listeners = new Set<() => void>();
let snapshot: PushState | null = null;
let snapshotKey = "";
const SERVER: PushState = { supported: false, permission: "default", dismissed: false, off: false, installForPush: false };

export function subscribePush(cb: () => void) {
  listeners.add(cb);
  const onFocus = () => notifyPush(); // permission may change in the browser's site settings
  window.addEventListener("focus", onFocus);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("focus", onFocus);
  };
}
export function getPushSnapshot(): PushState {
  const next = readPushState();
  const key = JSON.stringify(next);
  if (key !== snapshotKey || snapshot === null) {
    snapshot = next;
    snapshotKey = key;
  }
  return snapshot;
}
export const getPushServerSnapshot = () => SERVER;
export function notifyPush() {
  for (const cb of listeners) cb();
}

let messagingPromise: Promise<Messaging> | null = null;
function messaging(): Promise<Messaging> {
  if (window.__crichereMessaging) return Promise.resolve(window.__crichereMessaging);
  if (!CONFIG) return Promise.reject(new Error("push not configured"));
  const config = CONFIG;
  messagingPromise ??= Promise.all([import("firebase/app"), import("firebase/messaging")]).then(([app, m]) => {
    const fb = app.getApps()[0] ?? app.initializeApp(config);
    const instance = m.getMessaging(fb);
    return {
      getToken: (sw) => m.getToken(instance, { ...(config.vapidKey ? { vapidKey: config.vapidKey } : {}), serviceWorkerRegistration: sw }),
      // Bind our worker first: a fresh instance would otherwise look for Firebase's default
      // /firebase-messaging-sw.js (404) before it can delete the token.
      deleteToken: async () => {
        const sw = await navigator.serviceWorker.register(SW_URL);
        await m.getToken(instance, { ...(config.vapidKey ? { vapidKey: config.vapidKey } : {}), serviceWorkerRegistration: sw });
        await m.deleteToken(instance);
      },
    };
  });
  return messagingPromise;
}

/** Get this browser's token and save it on the backend for the signed-in person. */
async function registerToken(): Promise<boolean> {
  try {
    const sw = await navigator.serviceWorker.register(SW_URL);
    const token = await (await messaging()).getToken(sw);
    if (!token) return false;
    const r = await appApi.registerDeviceToken(token);
    if (!r.ok) return false;
    save(STORAGE.token, token);
    return true;
  } catch {
    return false;
  }
}

/**
 * Turn on: the browser prompt, then the token. Returns the permission the browser answered and whether
 * the token was saved.
 */
export async function enablePush(): Promise<{ permission: Permission; saved: boolean }> {
  let permission: Permission;
  try {
    permission = (await Notification.requestPermission()) as Permission;
  } catch {
    permission = Notification.permission as Permission;
  }
  if (permission !== "granted") {
    notifyPush();
    return { permission, saved: false };
  }
  save(STORAGE.off, null);
  const saved = await registerToken();
  // A token that didn't save means no pushes: show it as off (the caller says so), so Turn on can be retried.
  if (!saved) save(STORAGE.off, "1");
  notifyPush();
  return { permission, saved };
}

/** Turn off on this browser: the backend forgets the token and Firebase drops it. */
export async function disablePush(): Promise<boolean> {
  const token = store(STORAGE.token);
  if (token) {
    const r = await appApi.unregisterDeviceToken(token);
    if (!r.ok && r.error.status !== 401) return false;
  }
  save(STORAGE.off, "1");
  save(STORAGE.token, null);
  notifyPush();
  try {
    await (await messaging()).deleteToken();
  } catch {
    // The backend no longer has it; a leftover browser token gets nothing.
  }
  return true;
}

export function dismissAsk() {
  save(STORAGE.dismissed, "1");
  notifyPush();
}

let refreshed = false;
/** Once per page load on the signed-in tabs: keep the token current and on this account (app onNewToken). */
export function refreshPush() {
  if (refreshed || !shouldRefresh(readPushState())) return;
  refreshed = true;
  void registerToken();
}

/** Before log out: the next person on this browser must not get this account's pushes (WEB-PUSH §3). */
export async function forgetPushForSignOut() {
  const token = store(STORAGE.token);
  if (!token) return;
  await appApi.unregisterDeviceToken(token);
  save(STORAGE.token, null);
  refreshed = false;
  // Also invalidate it at Firebase, so a failed unregister can't leave pushes going to this browser
  // for the old account. The next signed-in visit gets a fresh token (refreshPush).
  try {
    await (await messaging()).deleteToken();
  } catch {
    // Not configured or offline: the backend unregister above is the main path.
  }
}
