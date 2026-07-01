"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { WORLD_WIDTH } from "./timeScale";

export type NavState = { scale: number; tx: number; ty: number };

const MIN_SCALE = 0.14;
const MAX_SCALE = 9;
/** Below this the canvas shows period constellations; above, artist nodes. */
export const LOD_THRESHOLD = 1.6;

type Options = {
  worldHeight: number;
  worldCenterY: number;
  onUpdate?: (nav: NavState) => void;
};

export function useCanvasNav(
  containerRef: React.RefObject<HTMLDivElement | null>,
  contentRef: React.RefObject<HTMLDivElement | null>,
  { worldHeight, worldCenterY, onUpdate }: Options,
) {
  const nav = useRef<NavState>({ scale: 0.4, tx: 0, ty: 0 });
  const [viewScale, setViewScale] = useState(0.4);
  const viewScaleRef = useRef(0.4);
  const lastMirror = useRef(0);
  const tweenRef = useRef<gsap.core.Tween | null>(null);

  const apply = useCallback(() => {
    const el = contentRef.current;
    if (!el) return;
    const { scale, tx, ty } = nav.current;
    el.style.transform = `translate3d(${tx}px, ${ty}px, 0) scale(${scale})`;
    onUpdate?.(nav.current);
    const now = performance.now();
    // Mirror scale into React sparsely; always on LOD boundary crossings.
    const crossed =
      viewScaleRef.current < LOD_THRESHOLD !== scale < LOD_THRESHOLD;
    if (crossed || now - lastMirror.current > 120) {
      lastMirror.current = now;
      viewScaleRef.current = scale;
      setViewScale(scale);
    }
  }, [contentRef, onUpdate]);

  const clamp = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;
    const { width, height } = container.getBoundingClientRect();
    const n = nav.current;
    n.scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, n.scale));
    const margin = 240;
    n.tx = Math.min(width - margin, Math.max(margin - WORLD_WIDTH * n.scale, n.tx));
    const worldH = worldHeight * n.scale;
    n.ty = Math.min(
      height / 2 + worldH / 2,
      Math.max(height / 2 - worldH * 1.5, n.ty),
    );
  }, [containerRef, worldHeight]);

  /** Fit the whole world into view (initial state / "clear"). */
  const fitAll = useCallback(
    (animate = false) => {
      const container = containerRef.current;
      if (!container) return;
      const { width, height } = container.getBoundingClientRect();
      const scale = Math.max(
        MIN_SCALE,
        Math.min((width - 140) / WORLD_WIDTH, (height - 120) / worldHeight),
      );
      const target = {
        scale,
        tx: (width - WORLD_WIDTH * scale) / 2,
        ty: height / 2 - worldCenterY * scale,
      };
      if (animate) flyToRaw(target, 1.1);
      else {
        Object.assign(nav.current, target);
        apply();
      }
    },
    [apply, containerRef, worldHeight, worldCenterY],
  );

  const flyToRaw = useCallback(
    (target: NavState, duration = 1.25) => {
      tweenRef.current?.kill();
      tweenRef.current = gsap.to(nav.current, {
        ...target,
        duration,
        ease: "power3.inOut",
        onUpdate: apply,
      });
    },
    [apply],
  );

  /** Center a world point at a given zoom, GSAP-eased. */
  const flyTo = useCallback(
    (opts: { x: number; y: number; scale: number; duration?: number }) => {
      const container = containerRef.current;
      if (!container) return;
      const { width, height } = container.getBoundingClientRect();
      flyToRaw(
        {
          scale: opts.scale,
          tx: width / 2 - opts.x * opts.scale,
          ty: height / 2 - opts.y * opts.scale,
        },
        opts.duration ?? 1.25,
      );
    },
    [containerRef, flyToRaw],
  );

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      tweenRef.current?.kill();
      const rect = container.getBoundingClientRect();
      const cx = e.clientX - rect.left;
      const cy = e.clientY - rect.top;
      const n = nav.current;
      const factor = Math.exp(-e.deltaY * 0.0016);
      const newScale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, n.scale * factor));
      const wx = (cx - n.tx) / n.scale;
      const wy = (cy - n.ty) / n.scale;
      n.scale = newScale;
      n.tx = cx - wx * newScale;
      n.ty = cy - wy * newScale;
      clamp();
      apply();
    };

    let pressed = false;
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      pressed = true;
      dragging = false;
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!pressed) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      if (!dragging) {
        // Capture only once a real drag starts, so plain clicks still
        // reach period/artist nodes.
        if (Math.hypot(dx, dy) < 5) return;
        dragging = true;
        container.setPointerCapture(e.pointerId);
        container.classList.add("dragging");
      }
      tweenRef.current?.kill();
      nav.current.tx += dx;
      nav.current.ty += dy;
      lastX = e.clientX;
      lastY = e.clientY;
      clamp();
      apply();
    };
    const onPointerUp = (e: PointerEvent) => {
      pressed = false;
      dragging = false;
      container.classList.remove("dragging");
      if (container.hasPointerCapture(e.pointerId)) {
        container.releasePointerCapture(e.pointerId);
      }
    };

    container.addEventListener("wheel", onWheel, { passive: false });
    container.addEventListener("pointerdown", onPointerDown);
    container.addEventListener("pointermove", onPointerMove);
    container.addEventListener("pointerup", onPointerUp);
    container.addEventListener("pointercancel", onPointerUp);
    fitAll();

    return () => {
      container.removeEventListener("wheel", onWheel);
      container.removeEventListener("pointerdown", onPointerDown);
      container.removeEventListener("pointermove", onPointerMove);
      container.removeEventListener("pointerup", onPointerUp);
      container.removeEventListener("pointercancel", onPointerUp);
      tweenRef.current?.kill();
    };
  }, [apply, clamp, containerRef, fitAll]);

  return { viewScale, flyTo, fitAll, nav };
}
