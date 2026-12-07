"use client";

import { useSyncExternalStore } from "react";

const noop = () => () => {};

/**
 * False on the server and during hydration, true in the browser afterwards. Use it for text that depends on the
 * browser (its time zone, locale or storage) so the server's HTML and the first client render match (React #418).
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(noop, () => true, () => false);
}
