"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { PointerLockControls } from "@react-three/drei";
import type { PointerLockControls as PLCImpl } from "three-stdlib";
import * as THREE from "three";
import { EYE_HEIGHT } from "./layout";

type Props = {
  roomW: number;
  roomL: number;
  enabled: boolean;
  onLockChange: (locked: boolean) => void;
};

const WALK_SPEED = 3.1;
const SPRINT_SPEED = 5.2;
const WALL_MARGIN = 0.75;

export function Player({ roomW, roomL, enabled, onLockChange }: Props) {
  const controlsRef = useRef<PLCImpl | null>(null);
  const keys = useRef<Set<string>>(new Set());
  const { camera } = useThree();
  const bobPhase = useRef(0);

  useEffect(() => {
    const down = (e: KeyboardEvent) => keys.current.add(e.code);
    const up = (e: KeyboardEvent) => keys.current.delete(e.code);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, []);

  const forward = new THREE.Vector3();
  const right = new THREE.Vector3();
  const move = new THREE.Vector3();

  useFrame((_, rawDelta) => {
    const controls = controlsRef.current;
    if (!controls?.isLocked) return;
    const delta = Math.min(rawDelta, 0.05);
    const k = keys.current;

    camera.getWorldDirection(forward);
    forward.y = 0;
    forward.normalize();
    right.crossVectors(forward, THREE.Object3D.DEFAULT_UP);

    move.set(0, 0, 0);
    if (k.has("KeyW") || k.has("ArrowUp")) move.add(forward);
    if (k.has("KeyS") || k.has("ArrowDown")) move.sub(forward);
    if (k.has("KeyD") || k.has("ArrowRight")) move.add(right);
    if (k.has("KeyA") || k.has("ArrowLeft")) move.sub(right);

    if (move.lengthSq() > 0) {
      move.normalize();
      const speed =
        k.has("ShiftLeft") || k.has("ShiftRight") ? SPRINT_SPEED : WALK_SPEED;
      camera.position.addScaledVector(move, speed * delta);

      // gentle head-bob while walking
      bobPhase.current += delta * speed * 1.9;
      camera.position.y =
        EYE_HEIGHT + Math.sin(bobPhase.current) * 0.017;
    } else {
      camera.position.y +=
        (EYE_HEIGHT - camera.position.y) * Math.min(1, delta * 8);
    }

    // AABB clamp to the room
    camera.position.x = THREE.MathUtils.clamp(
      camera.position.x,
      -roomW / 2 + WALL_MARGIN,
      roomW / 2 - WALL_MARGIN,
    );
    camera.position.z = THREE.MathUtils.clamp(
      camera.position.z,
      -roomL / 2 + WALL_MARGIN,
      roomL / 2 - WALL_MARGIN,
    );
  });

  return (
    <PointerLockControls
      ref={controlsRef}
      enabled={enabled}
      onLock={() => onLockChange(true)}
      onUnlock={() => onLockChange(false)}
    />
  );
}
