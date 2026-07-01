"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import gsap from "gsap";
import type { Artist, Period } from "@/lib/types";
import { wikiThumb } from "@/lib/wikiImage";
import styles from "./artistCard.module.css";

type Props = {
  artist: Artist;
  period: Period;
  onClose: () => void;
};

export function ArtistCard({ artist, period, onClose }: Props) {
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const irisRef = useRef<HTMLDivElement | null>(null);
  const tlRef = useRef<gsap.core.Timeline | null>(null);
  const [entering, setEntering] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const tl = gsap.timeline();
    tl.fromTo(
      backdropRef.current,
      { opacity: 0 },
      { opacity: 1, duration: 0.35, ease: "power2.out" },
    ).fromTo(
      cardRef.current,
      { opacity: 0, y: 34, scale: 0.94 },
      { opacity: 1, y: 0, scale: 1, duration: 0.55, ease: "power3.out" },
      "-=0.15",
    );
    tlRef.current = tl;
    return () => {
      tl.kill();
    };
  }, []);

  const close = useCallback(() => {
    const tl = gsap.timeline({ onComplete: onClose });
    tl.to(cardRef.current, {
      opacity: 0,
      y: 20,
      scale: 0.96,
      duration: 0.28,
      ease: "power2.in",
    }).to(backdropRef.current, { opacity: 0, duration: 0.22 }, "-=0.1");
  }, [onClose]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close]);

  /** Museum-entry moment: the card recedes, an iris of darkness swallows the
   *  cosmos, the artist's name appears like wall vinyl — then we route. */
  const enterMuseum = () => {
    if (entering) return;
    setEntering(true);
    router.prefetch(`/museum/${artist.slug}`);
    const tl = gsap.timeline({
      onComplete: () => router.push(`/museum/${artist.slug}`),
    });
    tl.to(cardRef.current, {
      scale: 0.94,
      opacity: 0,
      filter: "blur(6px)",
      duration: 0.45,
      ease: "power2.in",
    })
      .fromTo(
        irisRef.current,
        { clipPath: "circle(0% at 50% 50%)" },
        {
          clipPath: "circle(75% at 50% 50%)",
          duration: 0.9,
          ease: "power3.inOut",
        },
        "-=0.25",
      )
      .fromTo(
        irisRef.current!.querySelector("h2"),
        { opacity: 0, letterSpacing: "0.5em" },
        {
          opacity: 1,
          letterSpacing: "0.14em",
          duration: 0.8,
          ease: "power2.out",
        },
        "-=0.45",
      )
      .to({}, { duration: 0.35 });
  };

  const dates =
    artist.birthYear != null
      ? `${artist.birthYear} – ${artist.deathYear ?? "present"}`
      : `active ${artist.activeStart} – ${artist.activeEnd}`;

  return (
    <div
      ref={backdropRef}
      className={styles.backdrop}
      onClick={close}
      onWheel={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div
        ref={cardRef}
        className={styles.card}
        style={{ ["--period-color" as string]: period.color }}
        onClick={(e) => e.stopPropagation()}
      >
        <button className={styles.close} onClick={close} aria-label="Close">
          ✕
        </button>

        {artist.portraitUrl && (
          <div className={styles.portrait}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={wikiThumb(artist.portraitUrl, 720)}
              alt={artist.name}
              draggable={false}
              onError={(e) => {
                if (e.currentTarget.src !== artist.portraitUrl!) {
                  e.currentTarget.src = artist.portraitUrl!;
                }
              }}
            />
          </div>
        )}

        <div className={styles.body}>
          <h2 className={styles.name}>{artist.name}</h2>
          <div className={styles.rule}>
            <span />
            <i>❖</i>
            <span />
          </div>
          <p className={styles.meta}>
            <span className={styles.dates}>{dates}</span>
            <span className={styles.periodTag}>{period.name}</span>
          </p>
          <p className={styles.bio}>{artist.bio}</p>
        </div>

        <div className={styles.footer}>
          <button className={styles.enter} onClick={enterMuseum}>
            Enter Museum
            <span className={styles.enterArrow}>→</span>
          </button>
          <a
            className={styles.source}
            href={artist.wikiUrl}
            target="_blank"
            rel="noreferrer"
          >
            Source: Wikipedia
          </a>
        </div>
      </div>

      {entering && (
        <div ref={irisRef} className={styles.iris}>
          <h2>{artist.name}</h2>
          <p>is expecting you</p>
        </div>
      )}
    </div>
  );
}
