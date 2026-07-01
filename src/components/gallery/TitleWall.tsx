"use client";

import { Text } from "@react-three/drei";
import type { Artist, Period } from "@/lib/types";
import { ROOM_H } from "./layout";

const FONT = "/fonts/CormorantGaramond-Medium.ttf";

/** Vinyl-style exhibition titling on the entrance wall. */
export function TitleWall({
  artist,
  period,
  roomL,
}: {
  artist: Artist;
  period: Period;
  roomL: number;
}) {
  const dates =
    artist.birthYear != null
      ? `${artist.birthYear} — ${artist.deathYear ?? ""}`
      : `${artist.activeStart} — ${artist.activeEnd}`;

  return (
    <group position={[0, 0, roomL / 2 - 0.02]} rotation-y={Math.PI}>
      <Text
        font={FONT}
        position={[0, ROOM_H / 2 + 0.55, 0]}
        fontSize={0.46}
        letterSpacing={0.06}
        color="#231f18"
        anchorX="center"
        anchorY="middle"
        maxWidth={9}
        textAlign="center"
      >
        {artist.name}
      </Text>
      <Text
        font={FONT}
        position={[0, ROOM_H / 2 - 0.18, 0]}
        fontSize={0.14}
        letterSpacing={0.42}
        color="#6b5f4c"
        anchorX="center"
        anchorY="middle"
      >
        {`${dates}   ·   ${period.name.toUpperCase()}`}
      </Text>
    </group>
  );
}
