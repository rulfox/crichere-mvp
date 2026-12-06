"use client";

import { useSyncExternalStore } from "react";
import { getPushServerSnapshot, getPushSnapshot, subscribePush } from "@/lib/client/push";
import type { PushState } from "@/lib/push";

/** This browser's push state (docs/WEB-PUSH.md D37); "not supported" on the server and the first render. */
export function usePush(): PushState {
  return useSyncExternalStore(subscribePush, getPushSnapshot, getPushServerSnapshot);
}
