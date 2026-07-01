/**
 * Procedural single-room gallery layout.
 *
 * Axes: x = width, z = length. The entrance/title wall sits at +z, the hero
 * painting hangs on the back wall (−z). Remaining works alternate along the
 * two long walls, ordered by seed `sort` so the walk reads chronologically.
 */

export type Slot = {
  /** wall anchor point of the painting's center */
  pos: [number, number, number];
  /** rotation around Y so the painting faces into the room */
  rotY: number;
  /** outward wall normal (spotlight sits along this) */
  normal: [number, number];
};

export type RoomLayout = {
  roomW: number;
  roomL: number;
  roomH: number;
  slots: Slot[];
};

export const EYE_HEIGHT = 1.6;
export const ROOM_H = 4.4;
const ROOM_W = 11;
const SLOT_PITCH = 3.4;
const ENTRANCE_ZONE = 5;

export function paintingSize(aspectRatio: number): { w: number; h: number } {
  // Portraits hang ~1.7m tall, landscapes ~1.5m tall but capped at 2.6m wide.
  const h = aspectRatio < 1 ? 1.7 : aspectRatio > 1.8 ? 1.25 : 1.5;
  const w = Math.min(h * aspectRatio, 2.9);
  return { w, h: w / aspectRatio };
}

export function computeRoomLayout(count: number): RoomLayout {
  const sideCount = Math.max(count - 1, 0);
  const perLeft = Math.ceil(sideCount / 2);
  const perRight = Math.floor(sideCount / 2);
  const wallRun = Math.max(perLeft, perRight) * SLOT_PITCH;
  const roomL = Math.max(wallRun + ENTRANCE_ZONE + 2.5, 14);

  const slots: Slot[] = [];
  // Hero: back wall center.
  slots.push({ pos: [0, EYE_HEIGHT, -roomL / 2], rotY: 0, normal: [0, -1] });

  // Long walls, marching from the back toward the entrance.
  const zStart = -roomL / 2 + SLOT_PITCH * 0.8;
  for (let i = 0; i < sideCount; i++) {
    const side = i % 2 === 0 ? -1 : 1; // left first
    const rank = Math.floor(i / 2);
    const z = zStart + rank * SLOT_PITCH;
    slots.push({
      pos: [side * (ROOM_W / 2), EYE_HEIGHT, z],
      rotY: side === -1 ? Math.PI / 2 : -Math.PI / 2,
      normal: [side * -1 * -1 * side, 0] as unknown as [number, number],
    });
  }

  // normals: left wall (x=-W/2) faces +x into the room → outward normal for
  // the spotlight arm is +x. Fix up explicitly (clearer than the inline math).
  for (const s of slots) {
    if (s.rotY === Math.PI / 2) s.normal = [1, 0];
    else if (s.rotY === -Math.PI / 2) s.normal = [-1, 0];
    else s.normal = [0, 1];
  }

  return { roomW: ROOM_W, roomL, roomH: ROOM_H, slots };
}
