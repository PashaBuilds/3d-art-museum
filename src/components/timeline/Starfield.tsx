"use client";

import { useEffect, useRef } from "react";
import type { NavState } from "./useCanvasNav";
import { seededRandom } from "./laneLayout";

type Star = { x: number; y: number; r: number; phase: number; layer: number };

const LAYER_PARALLAX = [0.08, 0.22];

export function Starfield({
  navRef,
}: {
  navRef: React.RefObject<NavState>;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d")!;
    let raf = 0;
    let stars: Star[] = [];

    const resize = () => {
      canvas.width = canvas.clientWidth * devicePixelRatio;
      canvas.height = canvas.clientHeight * devicePixelRatio;
      const rand = seededRandom("cosmos");
      const count = Math.round((canvas.width * canvas.height) / 14000);
      stars = Array.from({ length: count }, () => ({
        x: rand(),
        y: rand(),
        r: 0.4 + rand() * 1.3,
        phase: rand() * Math.PI * 2,
        layer: rand() > 0.5 ? 1 : 0,
      }));
    };
    resize();
    window.addEventListener("resize", resize);

    const draw = (t: number) => {
      const { width: w, height: h } = canvas;
      ctx.clearRect(0, 0, w, h);
      const nav = navRef.current;
      for (const s of stars) {
        const pf = LAYER_PARALLAX[s.layer];
        const span = w + 200;
        const sx = (((s.x * span + nav.tx * pf * devicePixelRatio) % span) + span) % span - 100;
        const sy = (((s.y * (h + 200) + nav.ty * pf * 0.5 * devicePixelRatio) % (h + 200)) + (h + 200)) % (h + 200) - 100;
        const twinkle = 0.55 + 0.45 * Math.sin(t / 1400 + s.phase);
        ctx.globalAlpha = (s.layer === 1 ? 0.75 : 0.4) * twinkle;
        ctx.fillStyle = "#dfe6ff";
        ctx.beginPath();
        ctx.arc(sx, sy, s.r * devicePixelRatio, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, [navRef]);

  return <canvas ref={canvasRef} className="starfield" aria-hidden />;
}
