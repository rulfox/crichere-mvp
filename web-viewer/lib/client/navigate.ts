/** Full page load to `url` (after sign-in/out, so proxy.ts and the server see the new cookie). */
export function hardNavigate(url: string) {
  window.location.replace(url);
}
