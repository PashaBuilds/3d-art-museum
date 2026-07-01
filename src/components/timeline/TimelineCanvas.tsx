"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import type { Artist, MuseumData, Period } from "@/lib/types";
import { centuryTicks, yearToX } from "./timeScale";
import { assignLanes, laneOffset } from "./laneLayout";
import { LOD_THRESHOLD, useCanvasNav } from "./useCanvasNav";
import { PeriodConstellation, PERIOD_BAND_HEIGHT } from "./PeriodConstellation";
import { ArtistNode } from "./ArtistNode";
import { ArtistCard } from "./ArtistCard";
import { FilterDropdown, type TimelineFilter } from "./FilterDropdown";
import { Starfield } from "./Starfield";
import styles from "./timeline.module.css";

const LANE_SPACING = 470;

export function TimelineCanvas({ data }: { data: MuseumData }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);

  const [selected, setSelected] = useState<Artist | null>(null);
  const [filter, setFilter] = useState<TimelineFilter>({ mode: "all" });

  const layout = useMemo(() => {
    const spans = data.periods.map((p) => ({
      id: p.slug,
      start: yearToX(p.startYear),
      end: yearToX(p.endYear),
    }));
    // Wide gap: even temporally-adjacent periods drop to another lane so
    // their names never collide at full zoom-out.
    const lanes = assignLanes(spans, 520);
    return data.periods.map((p) => {
      const lane = lanes.get(p.slug) ?? 0;
      const x0 = yearToX(p.startYear);
      const artists = data.artists.filter((a) => a.periodSlug === p.slug);
      const artistLanes = assignLanes(
        artists.map((a) => ({
          id: a.slug,
          start: yearToX(a.activeStart),
          end: yearToX(a.activeEnd),
        })),
        150,
      );
      return {
        period: p,
        x0,
        x1: yearToX(p.endYear),
        laneY: laneOffset(lane) * LANE_SPACING,
        artists: artists.map((a, i) => ({
          artist: a,
          index: i,
          ax0: yearToX(a.activeStart) - x0,
          ax1: yearToX(a.activeEnd) - x0,
          ay: 96 + (artistLanes.get(a.slug) ?? 0) * 84,
        })),
      };
    });
  }, [data.periods, data.artists]);

  const worldBounds = useMemo(() => {
    const ys = layout.map((l) => l.laneY);
    const minY = Math.min(...ys, 0) - PERIOD_BAND_HEIGHT / 2 - 80;
    const maxY = Math.max(...ys, 0) + PERIOD_BAND_HEIGHT / 2 + 80;
    return { height: maxY - minY, centerY: (minY + maxY) / 2 };
  }, [layout]);

  const { viewScale, flyTo, fitAll, nav } = useCanvasNav(
    containerRef,
    contentRef,
    { worldHeight: worldBounds.height, worldCenterY: worldBounds.centerY },
  );

  // Entrance: constellations drift in once.
  useEffect(() => {
    if (!contentRef.current) return;
    const ctx = gsap.context(() => {
      gsap.from(`.${styles.period}`, {
        opacity: 0,
        scale: 0.94,
        transformOrigin: "50% 50%",
        duration: 1.1,
        stagger: 0.05,
        ease: "power2.out",
        clearProps: "opacity,transform",
      });
    }, contentRef);
    return () => ctx.revert();
  }, []);

  const zoomToPeriod = (period: Period) => {
    const item = layout.find((l) => l.period.slug === period.slug);
    if (!item) return;
    const container = containerRef.current;
    const width = container?.getBoundingClientRect().width ?? 1200;
    const scale = Math.max(
      LOD_THRESHOLD + 0.35,
      Math.min(4, (width - 200) / (item.x1 - item.x0)),
    );
    flyTo({ x: (item.x0 + item.x1) / 2, y: item.laneY, scale });
  };

  const lod = viewScale >= LOD_THRESHOLD ? "artists" : "periods";

  const applyFilter = (f: TimelineFilter) => {
    setFilter(f);
    if (f.mode === "all") {
      fitAll(true);
      return;
    }
    if (f.mode === "period") {
      const p = data.periods.find((x) => x.slug === f.slug);
      if (p) zoomToPeriod(p);
      return;
    }
    for (const item of layout) {
      const a = item.artists.find((x) => x.artist.slug === f.slug);
      if (a) {
        flyTo({
          x: item.x0 + (a.ax0 + a.ax1) / 2,
          y: item.laneY - PERIOD_BAND_HEIGHT / 2 + a.ay,
          scale: 2.8,
        });
        return;
      }
    }
  };

  const periodDimmed = (slug: string) => {
    if (filter.mode === "all") return false;
    if (filter.mode === "period") return filter.slug !== slug;
    const artist = data.artists.find((a) => a.slug === filter.slug);
    return artist ? artist.periodSlug !== slug : false;
  };

  const artistDimmed = (slug: string) =>
    filter.mode === "artist" && filter.slug !== slug;

  return (
    <div ref={containerRef} className={styles.canvas} data-lod={lod}>
      <Starfield navRef={nav} />
      <div ref={contentRef} className={styles.world}>
        <div className={styles.axis}>
          {centuryTicks().map((t) => (
            <div
              key={t.year}
              className={`${styles.tick} ${t.major ? styles.tickMajor : ""}`}
              style={{ left: t.x }}
            >
              <span className={styles.tickLabel}>{t.year}</span>
            </div>
          ))}
        </div>
        {layout.map(({ period, x0, x1, laneY, artists }) => (
          <PeriodConstellation
            key={period.slug}
            period={period}
            x0={x0}
            x1={x1}
            laneY={laneY}
            dimmed={periodDimmed(period.slug)}
            onSelect={zoomToPeriod}
          >
            {artists.map(({ artist, index, ax0, ax1, ay }) => (
              <ArtistNode
                key={artist.slug}
                artist={artist}
                x0={ax0}
                x1={ax1}
                y={ay}
                index={index}
                dimmed={artistDimmed(artist.slug)}
                onSelect={(a) => setSelected(a)}
              />
            ))}
          </PeriodConstellation>
        ))}
      </div>
      <FilterDropdown
        periods={data.periods}
        artists={data.artists}
        filter={filter}
        onFilter={applyFilter}
      />
      <header className={styles.masthead}>
        <h1>The Timeline</h1>
        <p>A museum of art history — every fact from Wikipedia</p>
      </header>
      <button className={styles.resetView} onClick={() => fitAll(true)}>
        ⤢ Full sweep
      </button>
      {selected && (
        <ArtistCard
          artist={selected}
          period={
            data.periods.find((p) => p.slug === selected.periodSlug) ??
            data.periods[0]
          }
          onClose={() => setSelected(null)}
        />
      )}
    </div>
  );
}
