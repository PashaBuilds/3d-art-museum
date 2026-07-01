"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import type { Painting } from "@/lib/types";
import { wikiThumb } from "@/lib/wikiImage";
import { paintingSize, ROOM_H, type Slot } from "./layout";

/** Thumb first, then the 2048px render swaps in. */
function useProgressiveTexture(thumbUrl: string, fullUrl: string) {
  const [texture, setTexture] = useState<THREE.Texture | null>(null);

  useEffect(() => {
    let alive = true;
    let thumbTex: THREE.Texture | null = null;
    let fullTex: THREE.Texture | null = null;
    const loader = new THREE.TextureLoader();

    loader.load(thumbUrl, (t) => {
      thumbTex = t;
      if (!alive || fullTex) return;
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      setTexture((prev) => prev ?? t);
    });
    loader.load(fullUrl, (t) => {
      fullTex = t;
      if (!alive) return;
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      setTexture(t);
      thumbTex?.dispose();
    });

    return () => {
      alive = false;
      thumbTex?.dispose();
      fullTex?.dispose();
    };
  }, [thumbUrl, fullUrl]);

  return texture;
}

type Props = {
  painting: Painting;
  slot: Slot;
  highlighted: boolean;
  /** Shadow maps eat texture units in every shader (hard cap ~16), so only
   *  a subset of spotlights may cast shadows. */
  castShadow: boolean;
  registerHitMesh: (id: string, mesh: THREE.Mesh | null) => void;
};

const FRAME_BAR = 0.085;
const FRAME_DEPTH = 0.065;

export function PaintingFrame({
  painting,
  slot,
  highlighted,
  castShadow,
  registerHitMesh,
}: Props) {
  const { w, h } = paintingSize(painting.aspectRatio);
  const texture = useProgressiveTexture(
    wikiThumb(painting.thumbUrl, 330),
    painting.imageUrl,
  );
  const hitRef = useRef<THREE.Mesh | null>(null);
  const spotRef = useRef<THREE.SpotLight | null>(null);

  const target = useMemo(() => new THREE.Object3D(), []);

  useEffect(() => {
    registerHitMesh(painting.id, hitRef.current);
    return () => registerHitMesh(painting.id, null);
  }, [painting.id, registerHitMesh]);

  useEffect(() => {
    if (spotRef.current) spotRef.current.target = target;
  }, [target]);

  // Spotlight hangs from the ceiling track, 2.15m out from the wall.
  const lightLocal: [number, number, number] = [0, ROOM_H - 0.25 - slot.pos[1], 2.15];
  const lightDist = Math.hypot(lightLocal[1], lightLocal[2]);
  const halfDiag = Math.hypot(w, h) / 2;
  const angle = Math.min(Math.atan2(halfDiag + 0.35, lightDist) * 1.15, 0.62);

  const goldLip = (
    <meshPhysicalMaterial
      color="#8a6a2f"
      metalness={0.85}
      roughness={0.32}
      clearcoat={0.5}
      envMapIntensity={1.4}
    />
  );

  return (
    <group position={slot.pos} rotation-y={slot.rotY}>
      {/* canvas — material keyed by texture so the shader recompiles with
          USE_MAP when the image arrives (map on a reused material stays black) */}
      <mesh position-z={0.028} castShadow>
        <planeGeometry args={[w, h]} />
        {texture ? (
          <meshStandardMaterial
            key={texture.uuid}
            map={texture}
            roughness={0.62}
            metalness={0}
            envMapIntensity={0.32}
          />
        ) : (
          <meshStandardMaterial key="placeholder" color="#141210" roughness={0.9} />
        )}
      </mesh>

      {/* frame — dark walnut with clearcoat glare */}
      {(
        [
          [0, h / 2 + FRAME_BAR / 2, w + FRAME_BAR * 2, FRAME_BAR],
          [0, -h / 2 - FRAME_BAR / 2, w + FRAME_BAR * 2, FRAME_BAR],
        ] as const
      ).map(([x, y, bw, bh], i) => (
        <mesh key={`h${i}`} position={[x, y, 0.012]} castShadow>
          <boxGeometry args={[bw, bh, FRAME_DEPTH]} />
          <meshPhysicalMaterial
            color={highlighted ? "#4a3a24" : "#2b2118"}
            metalness={0.25}
            roughness={0.34}
            clearcoat={0.75}
            clearcoatRoughness={0.22}
            envMapIntensity={1.15}
          />
        </mesh>
      ))}
      {(
        [
          [-w / 2 - FRAME_BAR / 2, 0],
          [w / 2 + FRAME_BAR / 2, 0],
        ] as const
      ).map(([x, y], i) => (
        <mesh key={`v${i}`} position={[x, y, 0.012]} castShadow>
          <boxGeometry args={[FRAME_BAR, h, FRAME_DEPTH]} />
          <meshPhysicalMaterial
            color={highlighted ? "#4a3a24" : "#2b2118"}
            metalness={0.25}
            roughness={0.34}
            clearcoat={0.75}
            clearcoatRoughness={0.22}
            envMapIntensity={1.15}
          />
        </mesh>
      ))}

      {/* gold inner lip */}
      <mesh position={[0, h / 2 + 0.011, 0.03]}>
        <boxGeometry args={[w + 0.022, 0.022, 0.03]} />
        {goldLip}
      </mesh>
      <mesh position={[0, -h / 2 - 0.011, 0.03]}>
        <boxGeometry args={[w + 0.022, 0.022, 0.03]} />
        {goldLip}
      </mesh>
      <mesh position={[-w / 2 - 0.011, 0, 0.03]}>
        <boxGeometry args={[0.022, h, 0.03]} />
        {goldLip}
      </mesh>
      <mesh position={[w / 2 + 0.011, 0, 0.03]}>
        <boxGeometry args={[0.022, h, 0.03]} />
        {goldLip}
      </mesh>

      {/* brass placard on the wall below */}
      <mesh position={[0, -h / 2 - FRAME_BAR - 0.28, 0.008]}>
        <boxGeometry args={[0.3, 0.1, 0.008]} />
        <meshStandardMaterial
          color="#9a7c40"
          metalness={0.9}
          roughness={0.35}
          envMapIntensity={1.2}
        />
      </mesh>

      {/* enlarged invisible hit target for the crosshair raycast */}
      <mesh
        ref={hitRef}
        position-z={0.04}
        userData={{ paintingId: painting.id }}
        visible={false}
      >
        <planeGeometry args={[w + 0.4, h + 0.4]} />
        <meshBasicMaterial />
      </mesh>

      {/* dedicated spotlight from the ceiling track */}
      <primitive object={target} position={[0, 0, 0.03]} />
      <spotLight
        ref={spotRef}
        position={lightLocal}
        angle={angle}
        penumbra={0.85}
        decay={1.6}
        distance={14}
        intensity={highlighted ? 34 : 26}
        color="#ffe8c4"
        castShadow={castShadow}
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-bias={-0.00035}
        shadow-camera-near={0.5}
        shadow-camera-far={12}
      />
    </group>
  );
}
