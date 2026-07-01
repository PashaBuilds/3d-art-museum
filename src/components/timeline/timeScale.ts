/**
 * Piecewise-linear year → world-x mapping. Dates stay truthful and ordered,
 * but ancient centuries compress so the canvas isn't 90% Medieval darkness.
 */

const BREAKPOINTS: { year: number; pxPerYear: number }[] = [
  { year: 500, pxPerYear: 0.35 },
  { year: 1300, pxPerYear: 2.2 },
  { year: 1600, pxPerYear: 3.5 },
  { year: 1850, pxPerYear: 6 },
  { year: 1950, pxPerYear: 10 },
];
const END_YEAR = 2026;

type Segment = { year: number; x: number; pxPerYear: number };

const SEGMENTS: Segment[] = (() => {
  const segs: Segment[] = [];
  let x = 0;
  for (let i = 0; i < BREAKPOINTS.length; i++) {
    const { year, pxPerYear } = BREAKPOINTS[i];
    segs.push({ year, x, pxPerYear });
    const next = i + 1 < BREAKPOINTS.length ? BREAKPOINTS[i + 1].year : END_YEAR;
    x += (next - year) * pxPerYear;
  }
  segs.push({ year: END_YEAR, x, pxPerYear: 0 });
  return segs;
})();

export const WORLD_START_YEAR = BREAKPOINTS[0].year;
export const WORLD_END_YEAR = END_YEAR;
export const WORLD_WIDTH = SEGMENTS[SEGMENTS.length - 1].x;

export function yearToX(year: number): number {
  const y = Math.max(WORLD_START_YEAR, Math.min(WORLD_END_YEAR, year));
  for (let i = SEGMENTS.length - 2; i >= 0; i--) {
    if (y >= SEGMENTS[i].year) {
      return SEGMENTS[i].x + (y - SEGMENTS[i].year) * SEGMENTS[i].pxPerYear;
    }
  }
  return 0;
}

export function xToYear(x: number): number {
  const cx = Math.max(0, Math.min(WORLD_WIDTH, x));
  for (let i = SEGMENTS.length - 2; i >= 0; i--) {
    if (cx >= SEGMENTS[i].x) {
      return SEGMENTS[i].year + (cx - SEGMENTS[i].x) / SEGMENTS[i].pxPerYear;
    }
  }
  return WORLD_START_YEAR;
}

/** Century tick marks with importance for zoom-dependent label fading. */
export function centuryTicks(): { year: number; x: number; major: boolean }[] {
  const ticks: { year: number; x: number; major: boolean }[] = [];
  for (let year = 500; year <= 2000; year += 100) {
    ticks.push({ year, x: yearToX(year), major: year % 500 === 0 });
  }
  return ticks;
}
