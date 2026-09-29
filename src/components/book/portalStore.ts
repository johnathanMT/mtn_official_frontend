/**
 * Whether the stone gate at the end of the book has risen. The WebGL desk
 * (DeskScene) sets it once the archway is out of the desk; the HTML ending
 * (EndScene) shows the Vegvísir "summoning" spinner until then. A tiny module
 * of its own, so the ending never has to import the three.js scene.
 */

import { useSyncExternalStore } from "react";

let ready = false;
const listeners = new Set<() => void>();

export function setPortalReady(next: boolean) {
  if (next === ready) return;
  ready = next;
  listeners.forEach((fn) => fn());
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function usePortalReady() {
  return useSyncExternalStore(subscribe, () => ready, () => false);
}
