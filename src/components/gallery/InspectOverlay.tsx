"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import type { Painting } from "@/lib/types";
import styles from "./gallery.module.css";

type Props = { painting: Painting; onClose: () => void };

export function InspectOverlay({ painting, onClose }: Props) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const imgWrapRef = useRef<HTMLDivElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const pan = useRef({ x: 0, y: 0 });
  const dragging = useRef(false);

  useEffect(() => {
    const tl = gsap.timeline();
    tl.fromTo(
      rootRef.current,
      { opacity: 0 },
      { opacity: 1, duration: 0.35, ease: "power2.out" },
    ).fromTo(
      panelRef.current,
      { x: 60, opacity: 0 },
      { x: 0, opacity: 1, duration: 0.5, ease: "power3.out" },
      "-=0.15",
    );
    return () => {
      tl.kill();
    };
  }, []);

  const close = () => {
    const tl = gsap.timeline({ onComplete: onClose });
    tl.to(panelRef.current, { x: 40, opacity: 0, duration: 0.25, ease: "power2.in" })
      .to(rootRef.current, { opacity: 0, duration: 0.25 }, "-=0.1");
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const applyTransform = () => {
    const el = imgWrapRef.current;
    if (!el) return;
    el.style.transform = `translate(${pan.current.x}px, ${pan.current.y}px) scale(${zoomRef.current})`;
  };
  const zoomRef = useRef(1);

  const onWheel = (e: React.WheelEvent) => {
    e.stopPropagation();
    const next = Math.min(3.4, Math.max(1, zoomRef.current * Math.exp(-e.deltaY * 0.0015)));
    zoomRef.current = next;
    if (next === 1) pan.current = { x: 0, y: 0 };
    setZoom(next);
    applyTransform();
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (zoomRef.current <= 1) return;
    dragging.current = true;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!dragging.current) return;
    pan.current.x += e.movementX;
    pan.current.y += e.movementY;
    applyTransform();
  };
  const onPointerUp = () => {
    dragging.current = false;
  };

  return (
    <div ref={rootRef} className={styles.inspectRoot}>
      <div
        className={styles.inspectImageArea}
        onWheel={onWheel}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onClick={(e) => e.stopPropagation()}
        data-zoomed={zoom > 1}
      >
        <div ref={imgWrapRef} className={styles.inspectImageWrap}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={painting.imageUrl} alt={painting.title} draggable={false} />
        </div>
        <p className={styles.zoomHint}>scroll to magnify · drag to roam</p>
      </div>

      <div ref={panelRef} className={styles.inspectPanel}>
        <button className={styles.inspectClose} onClick={close} aria-label="Close">
          ✕
        </button>
        <p className={styles.inspectKicker}>From the collection</p>
        <h2 className={styles.inspectTitle}>{painting.title}</h2>
        <p className={styles.inspectYear}>{painting.yearText}</p>

        {painting.story && (
          <>
            <h3 className={styles.inspectHeading}>The story</h3>
            <p className={styles.inspectStory}>{painting.story}</p>
          </>
        )}

        {painting.funFacts.length > 0 && (
          <>
            <h3 className={styles.inspectHeading}>Worth knowing</h3>
            <ul className={styles.factList}>
              {painting.funFacts.map((f, i) => (
                <li key={i}>{f.text}</li>
              ))}
            </ul>
          </>
        )}

        {painting.wikiUrl && (
          <a
            className={styles.inspectSource}
            href={painting.wikiUrl}
            target="_blank"
            rel="noreferrer"
          >
            Read more on Wikipedia →
          </a>
        )}
      </div>
    </div>
  );
}
