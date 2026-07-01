"use client";

import { useMemo } from "react";
import { MeshReflectorMaterial } from "@react-three/drei";
import {
  makeCeilingTexture,
  makeFloorTextures,
  makeWallTexture,
} from "./proceduralTextures";

type Props = { roomW: number; roomL: number; roomH: number };

export function Room({ roomW, roomL, roomH }: Props) {
  const floorTex = useMemo(makeFloorTextures, []);
  const wallTex = useMemo(makeWallTexture, []);
  const ceilTex = useMemo(makeCeilingTexture, []);

  const walls: {
    pos: [number, number, number];
    rotY: number;
    w: number;
  }[] = [
    { pos: [0, roomH / 2, -roomL / 2], rotY: 0, w: roomW }, // back
    { pos: [0, roomH / 2, roomL / 2], rotY: Math.PI, w: roomW }, // entrance
    { pos: [-roomW / 2, roomH / 2, 0], rotY: Math.PI / 2, w: roomL }, // left
    { pos: [roomW / 2, roomH / 2, 0], rotY: -Math.PI / 2, w: roomL }, // right
  ];

  return (
    <group>
      {/* floor — polished oak with blurred real-time reflections */}
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[roomW, roomL]} />
        <MeshReflectorMaterial
          map={floorTex.map}
          roughnessMap={floorTex.roughnessMap}
          roughness={0.5}
          metalness={0}
          blur={[380, 120]}
          resolution={1024}
          mixBlur={1}
          mixStrength={0.5}
          mixContrast={1}
          depthScale={1.1}
          minDepthThreshold={0.4}
          maxDepthThreshold={1.4}
          reflectorOffset={0.001}
        />
      </mesh>

      {/* walls */}
      {walls.map((w, i) => (
        <mesh key={i} position={w.pos} rotation-y={w.rotY} receiveShadow>
          <planeGeometry args={[w.w, roomH]} />
          <meshStandardMaterial map={wallTex} roughness={0.94} metalness={0} />
        </mesh>
      ))}

      {/* baseboards */}
      {walls.map((w, i) => {
        const inward = 0.035;
        const pos: [number, number, number] = [
          w.pos[0] + Math.sin(w.rotY) * inward,
          0.09,
          w.pos[2] + Math.cos(w.rotY) * inward,
        ];
        return (
          <mesh key={`b${i}`} position={pos} rotation-y={w.rotY} castShadow>
            <boxGeometry args={[w.w, 0.18, 0.045]} />
            <meshStandardMaterial color="#241f19" roughness={0.4} metalness={0.1} />
          </mesh>
        );
      })}

      {/* ceiling */}
      <mesh position={[0, roomH, 0]} rotation-x={Math.PI / 2}>
        <planeGeometry args={[roomW, roomL]} />
        <meshStandardMaterial map={ceilTex} roughness={0.96} />
      </mesh>

      {/* light tracks along the ceiling */}
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          position={[side * (roomW / 2 - 2.2), roomH - 0.06, 0]}
        >
          <boxGeometry args={[0.09, 0.06, roomL - 2]} />
          <meshStandardMaterial color="#0c0c0c" roughness={0.5} metalness={0.6} />
        </mesh>
      ))}
      <mesh position={[0, roomH - 0.06, -roomL / 2 + 2.2]} rotation-y={Math.PI / 2}>
        <boxGeometry args={[0.09, 0.06, roomW - 2]} />
        <meshStandardMaterial color="#0c0c0c" roughness={0.5} metalness={0.6} />
      </mesh>

      {/* central bench */}
      <group position={[0, 0, 0]}>
        <mesh position={[0, 0.42, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.1, 0.09, 0.55]} />
          <meshPhysicalMaterial color="#3a2e22" roughness={0.35} clearcoat={0.4} />
        </mesh>
        {[-0.85, 0.85].map((x) => (
          <mesh key={x} position={[x, 0.19, 0]} castShadow>
            <boxGeometry args={[0.12, 0.38, 0.45]} />
            <meshStandardMaterial color="#1d1813" roughness={0.55} />
          </mesh>
        ))}
      </group>
    </group>
  );
}
