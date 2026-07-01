"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import gsap from "gsap";
import type { Artist, Period } from "@/lib/types";
import { wikiThumb } from "@/lib/wikiImage";
import styles from "./filter.module.css";

export type TimelineFilter =
  | { mode: "all" }
  | { mode: "period"; slug: string }
  | { mode: "artist"; slug: string };

type Props = {
  periods: Period[];
  artists: Artist[];
  filter: TimelineFilter;
  onFilter: (f: TimelineFilter) => void;
};

export function FilterDropdown({ periods, artists, filter, onFilter }: Props) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"periods" | "artists">("periods");
  const [query, setQuery] = useState("");
  const panelRef = useRef<HTMLDivElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);

  // Panel reveal / conceal
  useLayoutEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    if (open) {
      gsap.fromTo(
        panel,
        { clipPath: "inset(0% 0% 100% 0% round 4px)", opacity: 0.4 },
        {
          clipPath: "inset(0% 0% 0% 0% round 4px)",
          opacity: 1,
          duration: 0.45,
          ease: "power3.out",
        },
      );
    }
  }, [open]);

  // Content swap: rows rise in whenever the visible set changes
  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list || !open) return;
    const rows = list.querySelectorAll(`.${styles.row}`);
    gsap.fromTo(
      rows,
      { opacity: 0, y: 13 },
      { opacity: 1, y: 0, duration: 0.32, stagger: 0.022, ease: "power2.out", overwrite: true },
    );
  }, [tab, query, open]);

  // Click-outside closes
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("pointerdown", onDown, true);
    return () => window.removeEventListener("pointerdown", onDown, true);
  }, [open]);

  const label =
    filter.mode === "all"
      ? "The full sweep"
      : filter.mode === "period"
        ? periods.find((p) => p.slug === filter.slug)?.name
        : artists.find((a) => a.slug === filter.slug)?.name;

  const visibleArtists = artists
    .filter((a) => a.name.toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => a.activeStart - b.activeStart);

  return (
    <div
      ref={rootRef}
      className={styles.root}
      onPointerDown={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
    >
      <button
        className={`${styles.trigger} ${open ? styles.triggerOpen : ""}`}
        onClick={() => setOpen(!open)}
      >
        <span className={styles.triggerKicker}>Exhibition</span>
        <span className={styles.triggerLabel}>{label}</span>
        <span className={styles.chevron}>▾</span>
      </button>

      {filter.mode !== "all" && (
        <button className={styles.clear} onClick={() => onFilter({ mode: "all" })}>
          ✕ clear
        </button>
      )}

      {open && (
        <div ref={panelRef} className={styles.panel}>
          <div className={styles.tabs}>
            <button
              className={tab === "periods" ? styles.tabActive : styles.tab}
              onClick={() => setTab("periods")}
            >
              Periods
            </button>
            <button
              className={tab === "artists" ? styles.tabActive : styles.tab}
              onClick={() => setTab("artists")}
            >
              Artists
            </button>
          </div>

          {tab === "artists" && (
            <input
              className={styles.search}
              placeholder="Search artists…"
              value={query}
              autoFocus
              onChange={(e) => setQuery(e.target.value)}
            />
          )}

          <div ref={listRef} className={styles.list}>
            {tab === "periods"
              ? periods.map((p) => (
                  <button
                    key={p.slug}
                    className={styles.row}
                    onClick={() => {
                      onFilter({ mode: "period", slug: p.slug });
                      setOpen(false);
                    }}
                  >
                    <span
                      className={styles.swatch}
                      style={{ background: p.color, boxShadow: `0 0 8px ${p.color}` }}
                    />
                    <span className={styles.rowName}>{p.name}</span>
                    <span className={styles.rowMeta}>
                      {p.startYear}–{p.endYear}
                    </span>
                  </button>
                ))
              : visibleArtists.map((a) => (
                  <button
                    key={a.slug}
                    className={styles.row}
                    onClick={() => {
                      onFilter({ mode: "artist", slug: a.slug });
                      setOpen(false);
                    }}
                  >
                    <span className={styles.rowPortrait}>
                      {a.portraitUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={wikiThumb(a.portraitUrl, 96)}
                          alt=""
                          loading="lazy"
                        />
                      ) : (
                        a.name[0]
                      )}
                    </span>
                    <span className={styles.rowName}>{a.name}</span>
                    <span className={styles.rowMeta}>
                      {a.birthYear ?? a.activeStart}
                    </span>
                  </button>
                ))}
            {tab === "artists" && visibleArtists.length === 0 && (
              <p className={styles.empty}>No artist by that name hangs here.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
