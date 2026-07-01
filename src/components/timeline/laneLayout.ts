/** Greedy interval lane assignment: overlapping spans get different lanes. */

export type Span = { id: string; start: number; end: number };

export function assignLanes(
  spans: Span[],
  minGap = 0,
): Map<string, number> {
  const sorted = [...spans].sort((a, b) => a.start - b.start);
  const laneEnds: number[] = [];
  const result = new Map<string, number>();
  for (const span of sorted) {
    let lane = laneEnds.findIndex((end) => end + minGap <= span.start);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(span.end);
    } else {
      laneEnds[lane] = span.end;
    }
    result.set(span.id, lane);
  }
  return result;
}

/** Center-out lane ordering: 0, 1, -1, 2, -2 … keeps the busiest lane on axis. */
export function laneOffset(lane: number): number {
  if (lane === 0) return 0;
  const step = Math.ceil(lane / 2);
  return lane % 2 === 1 ? step : -step;
}

/** Deterministic PRNG so constellations are stable across renders. */
export function seededRandom(seed: string): () => number {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let state = h >>> 0;
  return () => {
    state = Math.imul(state ^ (state >>> 16), 2246822507);
    state = Math.imul(state ^ (state >>> 13), 3266489909);
    state ^= state >>> 16;
    return (state >>> 0) / 4294967296;
  };
}
