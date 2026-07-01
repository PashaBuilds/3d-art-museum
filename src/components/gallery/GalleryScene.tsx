"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import * as THREE from "three";
import gsap from "gsap";
import type { ArtistWithPaintings, Painting } from "@/lib/types";
import { computeRoomLayout, paintingSize, type RoomLayout } from "./layout";
import { Room } from "./Room";
import { Player } from "./Player";
import { PaintingFrame } from "./PaintingFrame";
import { TitleWall } from "./TitleWall";
import { InspectOverlay } from "./InspectOverlay";
import styles from "./gallery.module.css";

/* ---------- inside-canvas helpers ---------- */

function StaticShadows() {
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    // Scene and lights are static: render shadow maps for a few warm-up
    // frames (while textures stream in), then freeze them.
    gl.shadowMap.autoUpdate = true;
    const t = setTimeout(() => {
      gl.shadowMap.autoUpdate = false;
    }, 4000);
    return () => {
      clearTimeout(t);
      gl.shadowMap.autoUpdate = true;
    };
  }, [gl]);
  return null;
}

function CrosshairRaycaster({
  hitMeshes,
  active,
  onTarget,
}: {
  hitMeshes: React.RefObject<Map<string, THREE.Mesh>>;
  active: boolean;
  onTarget: (id: string | null) => void;
}) {
  const raycaster = useMemo(() => new THREE.Raycaster(), []);
  const lastRef = useRef<string | null>(null);
  const center = useMemo(() => new THREE.Vector2(0, 0), []);

  useFrame(({ camera }) => {
    if (!active) {
      if (lastRef.current !== null) {
        lastRef.current = null;
        onTarget(null);
      }
      return;
    }
    raycaster.setFromCamera(center, camera);
    raycaster.far = 7;
    const meshes = [...hitMeshes.current.values()];
    const hits = raycaster.intersectObjects(meshes, false);
    const id = (hits[0]?.object.userData.paintingId as string) ?? null;
    if (id !== lastRef.current) {
      lastRef.current = id;
      onTarget(id);
    }
  });
  return null;
}

function CameraRig({
  inspected,
  layout,
  paintings,
}: {
  inspected: Painting | null;
  layout: RoomLayout;
  paintings: Painting[];
}) {
  const camera = useThree((s) => s.camera);
  const saved = useRef<{ pos: THREE.Vector3; look: THREE.Vector3 } | null>(null);

  useEffect(() => {
    if (inspected) {
      const idx = paintings.findIndex((p) => p.id === inspected.id);
      const slot = layout.slots[idx];
      if (!slot) return;
      const fwd = new THREE.Vector3();
      camera.getWorldDirection(fwd);
      saved.current = {
        pos: camera.position.clone(),
        look: camera.position.clone().add(fwd.multiplyScalar(3)),
      };
      const { w } = paintingSize(inspected.aspectRatio);
      const n = new THREE.Vector3(slot.normal[0], 0, slot.normal[1]);
      const center = new THREE.Vector3(...slot.pos);
      const stand = center.clone().addScaledVector(n, Math.max(1.45, w * 0.85));
      stand.y = slot.pos[1];
      gsap.to(camera.position, {
        x: stand.x,
        y: stand.y,
        z: stand.z,
        duration: 1.05,
        ease: "power3.inOut",
        onUpdate: () => camera.lookAt(center),
      });
    } else if (saved.current) {
      const { pos, look } = saved.current;
      saved.current = null;
      gsap.to(camera.position, {
        x: pos.x,
        y: pos.y,
        z: pos.z,
        duration: 0.9,
        ease: "power3.inOut",
        onUpdate: () => camera.lookAt(look),
      });
    }
  }, [inspected, camera, layout, paintings]);

  return null;
}

/* ---------- main component ---------- */

export function GalleryScene({ data }: { data: ArtistWithPaintings }) {
  const { artist, period, paintings } = data;
  const layout = useMemo(
    () => computeRoomLayout(paintings.length),
    [paintings.length],
  );

  const [locked, setLocked] = useState(false);
  const [inspected, setInspected] = useState<Painting | null>(null);
  const [targetId, setTargetId] = useState<string | null>(null);
  const [arrived, setArrived] = useState(false);
  const coverRef = useRef<HTMLDivElement | null>(null);

  // Dev-only: /museum/x?inspect=0 opens the inspect overlay directly
  // (pointer lock can't be driven by automation).
  useEffect(() => {
    if (process.env.NODE_ENV === "production") return;
    const idx = new URLSearchParams(window.location.search).get("inspect");
    if (idx !== null && paintings[Number(idx)]) {
      setInspected(paintings[Number(idx)]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    // Arrival: the gallery resolves out of darkness.
    const tween = gsap.to(coverRef.current, {
      opacity: 0,
      duration: 1.4,
      delay: 0.35,
      ease: "power2.inOut",
      onComplete: () => setArrived(true),
    });
    return () => {
      tween.kill();
    };
  }, []);
  const hitMeshes = useRef(new Map<string, THREE.Mesh>());
  const stageRef = useRef<HTMLDivElement | null>(null);

  const registerHitMesh = useCallback(
    (id: string, mesh: THREE.Mesh | null) => {
      if (mesh) hitMeshes.current.set(id, mesh);
      else hitMeshes.current.delete(id);
    },
    [],
  );

  // Click while walking: inspect the crosshair target.
  useEffect(() => {
    if (!locked) return;
    const onMouseDown = () => {
      if (!targetId) return;
      const painting = paintings.find((p) => p.id === targetId);
      if (!painting) return;
      document.exitPointerLock();
      setInspected(painting);
      setTargetId(null);
    };
    document.addEventListener("mousedown", onMouseDown);
    return () => document.removeEventListener("mousedown", onMouseDown);
  }, [locked, targetId, paintings]);

  const targeted = paintings.find((p) => p.id === targetId);
  const spawnZ = layout.roomL / 2 - 2.4;

  return (
    <div ref={stageRef} className={styles.stage}>
      <Canvas
        shadows="soft"
        dpr={[1, 1.75]}
        camera={{ fov: 62, near: 0.1, far: 60, position: [0, 1.6, spawnZ] }}
        gl={{ antialias: true, powerPreference: "high-performance" }}
        onCreated={({ gl }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = 1.12;
        }}
      >
        <color attach="background" args={["#060605"]} />
        <Suspense fallback={null}>

        <ambientLight intensity={0.14} color="#fff2df" />
        <pointLight
          position={[0, layout.roomH - 0.4, 0]}
          intensity={4}
          color="#ffe9cf"
          decay={1.8}
          distance={16}
        />
        <pointLight
          position={[0, layout.roomH - 0.4, layout.roomL / 3]}
          intensity={3}
          color="#ffe9cf"
          decay={1.8}
          distance={14}
        />

        <Environment resolution={64} frames={1}>
          <Lightformer
            form="rect"
            intensity={2.4}
            color="#fff4e2"
            position={[0, 6, 0]}
            rotation-x={Math.PI / 2}
            scale={[9, 14, 1]}
          />
          <Lightformer
            form="rect"
            intensity={0.8}
            color="#e8dcc4"
            position={[-8, 2, 0]}
            rotation-y={Math.PI / 2}
            scale={[10, 3, 1]}
          />
          <Lightformer
            form="rect"
            intensity={0.8}
            color="#e8dcc4"
            position={[8, 2, 0]}
            rotation-y={-Math.PI / 2}
            scale={[10, 3, 1]}
          />
        </Environment>

        <Room roomW={layout.roomW} roomL={layout.roomL} roomH={layout.roomH} />
        <TitleWall artist={artist} period={period} roomL={layout.roomL} />

        {paintings.map((p, i) => {
          const slot = layout.slots[i];
          if (!slot) return null;
          return (
            <PaintingFrame
              key={p.id}
              painting={p}
              slot={slot}
              highlighted={targetId === p.id && !inspected}
              castShadow={i < 8}
              registerHitMesh={registerHitMesh}
            />
          );
        })}

        <Player
          roomW={layout.roomW}
          roomL={layout.roomL}
          enabled={!inspected}
          onLockChange={setLocked}
        />
        <CrosshairRaycaster
          hitMeshes={hitMeshes}
          active={locked && !inspected}
          onTarget={setTargetId}
        />
        <CameraRig inspected={inspected} layout={layout} paintings={paintings} />
        <StaticShadows />
        </Suspense>
      </Canvas>

      {/* chrome */}
      <Link href="/" className={styles.backLink}>
        ← The Timeline
      </Link>

      {locked && !inspected && (
        <>
          <div
            className={`${styles.crosshair} ${targeted ? styles.crosshairActive : ""}`}
          />
          {targeted && (
            <p className={styles.caption}>
              <span className={styles.captionTitle}>{targeted.title}</span>
              <span className={styles.captionHint}>click to inspect</span>
            </p>
          )}
        </>
      )}

      {!locked && !inspected && (
        <div className={styles.enterOverlay}>
          <div className={styles.enterCard}>
            <p className={styles.enterKicker}>{period.name}</p>
            <h1 className={styles.enterName}>{artist.name}</h1>
            <p className={styles.enterHint}>
              <b>W A S D</b> to walk · mouse to look · click a painting to
              inspect · <b>Esc</b> to release
            </p>
            <button
              className={styles.enterButton}
              onClick={() =>
                stageRef.current?.querySelector("canvas")?.requestPointerLock()
              }
            >
              Step inside
            </button>
          </div>
        </div>
      )}

      {inspected && (
        <InspectOverlay
          painting={inspected}
          onClose={() => setInspected(null)}
        />
      )}

      {!arrived && <div ref={coverRef} className={styles.arrivalCover} />}
    </div>
  );
}
