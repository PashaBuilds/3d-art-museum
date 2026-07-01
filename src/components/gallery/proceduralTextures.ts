import * as THREE from "three";

/** Deterministic PRNG (no Math.random so textures are stable). */
function prng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  return [canvas, canvas.getContext("2d")!];
}

function toTexture(
  canvas: HTMLCanvasElement,
  repeat: [number, number],
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(...repeat);
  tex.anisotropy = 8;
  return tex;
}

/** Oak plank floor: color + roughness maps. */
export function makeFloorTextures(): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 1024;
  const [canvas, ctx] = makeCanvas(size);
  const [rCanvas, rCtx] = makeCanvas(size);
  const rand = prng(0xf1002);

  const plankH = size / 8;
  for (let row = 0; row < 8; row++) {
    const offset = (row % 2) * (size / 3) + rand() * 40;
    let x = -offset;
    while (x < size) {
      const len = size / 2.6 + rand() * (size / 3);
      const hue = 27 + rand() * 6;
      const light = 26 + rand() * 9;
      ctx.fillStyle = `hsl(${hue}, ${30 + rand() * 12}%, ${light}%)`;
      ctx.fillRect(x, row * plankH, len, plankH);

      // grain streaks
      const grainCount = 26;
      for (let g = 0; g < grainCount; g++) {
        const gy = row * plankH + rand() * plankH;
        ctx.strokeStyle = `hsla(${hue - 4}, 34%, ${light - 7 - rand() * 6}%, ${0.12 + rand() * 0.2})`;
        ctx.lineWidth = 0.6 + rand() * 1.2;
        ctx.beginPath();
        ctx.moveTo(x + rand() * len * 0.3, gy);
        ctx.bezierCurveTo(
          x + len * 0.4, gy + (rand() - 0.5) * 6,
          x + len * 0.6, gy + (rand() - 0.5) * 6,
          x + len, gy + (rand() - 0.5) * 10,
        );
        ctx.stroke();
      }
      // plank seams
      ctx.fillStyle = "rgba(12, 8, 4, 0.55)";
      ctx.fillRect(x + len - 2, row * plankH, 2.4, plankH);

      // roughness: seams rough, plank centers glossier (polished wood)
      const rBase = 120 + rand() * 40;
      rCtx.fillStyle = `rgb(${rBase},${rBase},${rBase})`;
      rCtx.fillRect(x, row * plankH, len, plankH);
      rCtx.fillStyle = "rgb(215,215,215)";
      rCtx.fillRect(x + len - 2, row * plankH, 2.4, plankH);

      x += len;
    }
    ctx.fillStyle = "rgba(10, 6, 3, 0.5)";
    ctx.fillRect(0, row * plankH - 1, size, 2);
    rCtx.fillStyle = "rgb(210,210,210)";
    rCtx.fillRect(0, row * plankH - 1, size, 2);
  }

  return {
    map: Object.assign(toTexture(canvas, [3, 5]), {
      colorSpace: THREE.SRGBColorSpace,
    }),
    roughnessMap: toTexture(rCanvas, [3, 5]),
  };
}

/** Warm plaster wall with faint tonal noise. */
export function makeWallTexture(): THREE.CanvasTexture {
  const size = 512;
  const [canvas, ctx] = makeCanvas(size);
  const rand = prng(0xa11e);

  ctx.fillStyle = "#eae4d6";
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 9000; i++) {
    const shade = 222 + rand() * 18;
    ctx.fillStyle = `rgba(${shade}, ${shade - 4}, ${shade - 14}, ${0.05 + rand() * 0.08})`;
    ctx.fillRect(rand() * size, rand() * size, 1 + rand() * 2.4, 1 + rand() * 2.4);
  }
  // barely-there vertical trowel streaks
  for (let i = 0; i < 60; i++) {
    const x = rand() * size;
    ctx.strokeStyle = `rgba(190, 180, 158, ${0.03 + rand() * 0.05})`;
    ctx.lineWidth = 3 + rand() * 8;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + (rand() - 0.5) * 30, size);
    ctx.stroke();
  }

  const tex = toTexture(canvas, [4, 2]);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Near-black ceiling with soft mottling (hides the light track). */
export function makeCeilingTexture(): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = makeCanvas(size);
  const rand = prng(0xce11);
  ctx.fillStyle = "#191817";
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 1500; i++) {
    const shade = 20 + rand() * 12;
    ctx.fillStyle = `rgba(${shade}, ${shade}, ${shade - 2}, 0.35)`;
    ctx.fillRect(rand() * size, rand() * size, 2, 2);
  }
  const tex = toTexture(canvas, [6, 8]);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
