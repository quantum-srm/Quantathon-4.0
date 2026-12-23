"use client";

import { useEffect, useRef } from "react";

/**
 * Two wave sources interfering: where crests meet they brighten, where a crest meets a trough
 * they cancel. One source drifts on its own and follows the pointer; pressing collapses the
 * field toward a single bright point (superposition resolving to one outcome). Decorative only.
 * Draws at low resolution and lets the browser scale it, pauses when off screen or hidden, and
 * paints a single still frame when the visitor prefers reduced motion.
 */

const BG = [11, 18, 16] as const;
const TEAL = [94, 234, 212] as const;
const VIOLET = [167, 139, 250] as const;

export function WaveField() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let cols = 0;
    let rows = 0;
    let scale = 4;
    let image: ImageData | null = null;
    let width = 1;
    let height = 1;

    const p2 = { x: 0.7, y: 0.45 }; // the pointer-driven source, as a fraction of the canvas
    const target = { x: 0.7, y: 0.45 };
    let pointerSeen = 0;
    let focus = 0; // 0..1, how far the field has collapsed
    let pressing = false;
    let visible = true;
    let raf = 0;

    function resize() {
      const rect = canvas!.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      scale = width > 1100 ? 5 : 4;
      cols = Math.ceil(width / scale);
      rows = Math.ceil(height / scale);
      canvas!.width = cols;
      canvas!.height = rows;
      image = ctx!.createImageData(cols, rows);
    }

    function frame(t: number) {
      if (!image) return;
      const data = image.data;
      const aspect = width / height;
      // Source 1 sits left of centre and breathes a little; source 2 is the pointer's.
      const s1x = 0.28 + 0.03 * Math.sin(t * 0.0003);
      const s1y = 0.55 + 0.05 * Math.cos(t * 0.00041);
      const k = 38; // wave number in canvas-height units
      const phase = t * 0.0021;
      const sigma2 = 0.012;

      let i = 0;
      for (let y = 0; y < rows; y++) {
        const fy = y / rows;
        for (let x = 0; x < cols; x++) {
          const fx = x / cols;
          const d1 = Math.hypot((fx - s1x) * aspect, fy - s1y);
          const dx2 = (fx - p2.x) * aspect;
          const dy2 = fy - p2.y;
          const d2 = Math.hypot(dx2, dy2);
          let v = (Math.cos(k * d1 - phase) + Math.cos(k * d2 - phase)) * 0.5;
          // Collapse: pull everything toward a single glow at the pointer.
          if (focus > 0) v = v * (1 - focus * 0.85) + focus * 1.6 * Math.exp(-(dx2 * dx2 + dy2 * dy2) / sigma2);
          const up = v > 0 ? Math.min(1, v * v * v) : 0;
          const down = v < 0 ? Math.min(1, (-v) ** 3) * 0.75 : 0;
          data[i++] = BG[0] + (TEAL[0] - BG[0]) * up * 0.9 + (VIOLET[0] - BG[0]) * down;
          data[i++] = BG[1] + (TEAL[1] - BG[1]) * up * 0.9 + (VIOLET[1] - BG[1]) * down;
          data[i++] = BG[2] + (TEAL[2] - BG[2]) * up * 0.9 + (VIOLET[2] - BG[2]) * down;
          data[i++] = 255;
        }
      }
      ctx!.putImageData(image, 0, 0);
    }

    function loop(t: number) {
      raf = 0;
      if (!visible || document.hidden) return;
      // Idle: the second source wanders. Touched: it eases toward the pointer.
      if (t - pointerSeen > 2500) {
        target.x = 0.68 + 0.08 * Math.sin(t * 0.00027);
        target.y = 0.42 + 0.1 * Math.cos(t * 0.00035);
      }
      p2.x += (target.x - p2.x) * 0.06;
      p2.y += (target.y - p2.y) * 0.06;
      focus += ((pressing ? 1 : 0) - focus) * (pressing ? 0.12 : 0.05);
      frame(t);
      raf = requestAnimationFrame(loop);
    }

    function start() {
      if (!raf && !reduce) raf = requestAnimationFrame(loop);
    }

    function onMove(e: PointerEvent) {
      const rect = canvas!.getBoundingClientRect();
      if (e.clientY < rect.top || e.clientY > rect.bottom) return;
      target.x = (e.clientX - rect.left) / rect.width;
      target.y = (e.clientY - rect.top) / rect.height;
      pointerSeen = performance.now();
    }
    const onDown = () => (pressing = true);
    const onUp = () => (pressing = false);

    resize();
    if (reduce) frame(0);
    else start();

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) start();
    });
    observer.observe(canvas);
    const onResize = () => {
      resize();
      if (reduce) frame(0);
    };
    const onVisibility = () => start();

    window.addEventListener("resize", onResize);
    document.addEventListener("visibilitychange", onVisibility);
    if (!reduce) {
      window.addEventListener("pointermove", onMove, { passive: true });
      window.addEventListener("pointerdown", onDown, { passive: true });
      window.addEventListener("pointerup", onUp, { passive: true });
      window.addEventListener("pointercancel", onUp, { passive: true });
    }

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, []);

  return <canvas ref={ref} className="wave" aria-hidden="true" />;
}
