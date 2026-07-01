"use client";

import type { Artist } from "@/lib/types";
import { wikiThumb } from "@/lib/wikiImage";
import styles from "./timeline.module.css";

type Props = {
  artist: Artist;
  /** world-x of career start/end, relative to the period's left edge */
  x0: number;
  x1: number;
  y: number;
  index: number;
  dimmed: boolean;
  onSelect: (artist: Artist, el: HTMLElement) => void;
};

export function ArtistNode({ artist, x0, x1, y, index, dimmed, onSelect }: Props) {
  const mid = (x0 + x1) / 2;
  const dates =
    artist.birthYear && artist.deathYear
      ? `${artist.birthYear}–${artist.deathYear}`
      : `fl. ${artist.activeStart}`;

  return (
    <div
      className={`${styles.artist} ${dimmed ? styles.dimmed : ""}`}
      style={{ transitionDelay: `${index * 45}ms` }}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(artist, e.currentTarget);
      }}
    >
      <div
        className={styles.careerLine}
        style={{ left: x0, width: Math.max(x1 - x0, 24), top: y }}
      />
      <div className={styles.artistMarker} style={{ left: mid, top: y }}>
        <span className={styles.artistRing}>
          {artist.portraitUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={wikiThumb(artist.portraitUrl, 256)}
              alt={artist.name}
              loading="lazy"
              draggable={false}
              onError={(e) => {
                if (e.currentTarget.src !== artist.portraitUrl!) {
                  e.currentTarget.src = artist.portraitUrl!;
                }
              }}
            />
          ) : (
            <span className={styles.artistInitial}>{artist.name[0]}</span>
          )}
        </span>
        <span className={styles.artistName}>{artist.name}</span>
        <span className={styles.artistDates}>{dates}</span>
      </div>
    </div>
  );
}
