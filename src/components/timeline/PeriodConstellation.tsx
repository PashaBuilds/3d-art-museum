"use client";

import { useMemo } from "react";
import type { Period } from "@/lib/types";
import { seededRandom } from "./laneLayout";
import styles from "./timeline.module.css";

export const PERIOD_BAND_HEIGHT = 380;

type Props = {
  period: Period;
  x0: number;
  x1: number;
  laneY: number;
  dimmed: boolean;
  onSelect: (period: Period) => void;
  children?: React.ReactNode;
};

export function PeriodConstellation({
  period,
  x0,
  x1,
  laneY,
  dimmed,
  onSelect,
  children,
}: Props) {
  const width = Math.max(x1 - x0, 220);
  const height = PERIOD_BAND_HEIGHT;

  const stars = useMemo(() => {
    const rand = seededRandom(period.slug);
    const count = 6 + Math.floor(rand() * 4);
    const pts = Array.from({ length: count }, () => ({
      x: 0.06 + rand() * 0.88,
      y: 0.12 + rand() * 0.6,
      r: 1.6 + rand() * 2.6,
    }));
    pts.sort((a, b) => a.x - b.x);
    return pts;
  }, [period.slug]);

  return (
    <div
      className={`${styles.period} ${dimmed ? styles.dimmed : ""}`}
      data-period={period.slug}
      style={{
        left: x0,
        top: laneY - height / 2,
        width,
        height,
        ["--period-color" as string]: period.color,
      }}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(period);
      }}
    >
      <div className={styles.nebula} />
      <svg
        className={styles.starsSvg}
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
      >
        <polyline
          className={styles.constellationLine}
          points={stars.map((s) => `${s.x * width},${s.y * height}`).join(" ")}
        />
        {stars.map((s, i) => (
          <circle
            key={i}
            className={styles.constellationStar}
            cx={s.x * width}
            cy={s.y * height}
            r={s.r}
          />
        ))}
      </svg>
      <div className={styles.periodLabel}>
        <span className={styles.periodName}>{period.name}</span>
        <span className={styles.periodDates}>
          {period.startYear} — {period.endYear}
        </span>
      </div>
      {children}
    </div>
  );
}
