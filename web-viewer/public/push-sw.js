/*
 * Crichere Web Push service worker (docs/WEB-PUSH.md D35). FCM delivers
 * { notification: { title, body }, data: { leagueId } }; we show it and a tap opens the league
 * (same rule as lib/push.ts notificationLink): only same-origin /leagues/{id}, else "/".
 */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

function linkFor(data) {
  const id = data && data.leagueId;
  return typeof id === "string" && /^[A-Za-z0-9-]{1,64}$/.test(id) ? "/leagues/" + id : "/";
}

self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    return;
  }
  const n = payload.notification || {};
  const data = payload.data || {};
  const title = typeof n.title === "string" ? n.title : null;
  if (!title) return;
  event.waitUntil(
    self.registration.showNotification(title, {
      body: typeof n.body === "string" ? n.body : "",
      icon: "/crichere-icon.png",
      badge: "/crichere-icon.png",
      data: { link: linkFor(data) },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL((event.notification.data && event.notification.data.link) || "/", self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if (c.url === url && "focus" in c) return c.focus();
      }
      return self.clients.openWindow(url);
    }),
  );
});
