"use client";

/**
 * ============================================================================
 *  useCanvasGuard — keep a WebGL canvas from taking the tab down with it
 * ============================================================================
 *
 *  Two jobs, both about GPU memory and both about the same failure: the
 *  browser killing the tab (iOS Safari: "A problem repeatedly occurred").
 *
 *  1. OFF-SCREEN CANVASES STOP RENDERING.
 *     R3F's default frameloop is "always" — a canvas keeps drawing 60 times a
 *     second for the life of the page, whether or not it is anywhere near the
 *     screen. The home page has two, and the hero also re-uploads a canvas
 *     texture every frame. `frameloop` is returned as "never" while the
 *     element is out of view, so a scrolled-past scene costs nothing.
 *
 *  2. A LOST CONTEXT DOES NOT CRASH-LOOP.
 *     When the GPU runs out, the browser fires `webglcontextlost`. Without
 *     preventDefault() the context can never be restored, and three.js keeps
 *     issuing calls against a dead context. We prevent the default, and if it
 *     is not restored `lost` flips so the caller can drop the canvas and show
 *     its flat fallback instead.
 * ============================================================================
 */

import { useCallback, useEffect, useState } from "react";

/** Start rendering a little before the canvas scrolls into view. */
const ROOT_MARGIN = "200px 0px";

export function useCanvasGuard<T extends HTMLElement>() {
  /* A callback ref held in state, not a useRef: callers mount the element
     after hydration, and the observer has to attach whenever it appears. */
  const [el, ref] = useState<T | null>(null);
  const [visible, setVisible] = useState(false);
  const [lost, setLost] = useState(false);

  useEffect(() => {
    if (!el) return;

    const observer = new IntersectionObserver(
      ([entry]) => setVisible(entry?.isIntersecting ?? false),
      { rootMargin: ROOT_MARGIN },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [el]);

  /* Pass to <Canvas onCreated>. */
  const onCreated = useCallback(
    ({ gl }: { gl: { domElement: HTMLCanvasElement } }) => {
      const canvas = gl.domElement;
      canvas.addEventListener(
        "webglcontextlost",
        (event) => {
          event.preventDefault();
          console.warn("[useCanvasGuard] WebGL context lost — falling back.");
          setLost(true);
        },
        { once: true },
      );
    },
    [],
  );

  return {
    ref,
    lost,
    frameloop: (visible ? "always" : "never") as "always" | "never",
    onCreated,
  };
}
