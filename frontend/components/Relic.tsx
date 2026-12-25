"use client";

import { useEffect, useRef } from "react";

const FRAMES = 24;

/** A 3D object photographed from 24 angles in one strip. It turns to follow the pointer, or the scroll on touch. */
export function Relic({ name }: { name: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const show = (part: number) => {
      const frame = Math.round(Math.min(1, Math.max(0, part)) * (FRAMES - 1));
      el.style.backgroundPositionX = `${(frame / (FRAMES - 1)) * 100}%`;
    };
    const point = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const box = el.getBoundingClientRect();
      show(0.5 + (e.clientX - box.left - box.width / 2) / window.innerWidth);
    };
    const scroll = () => {
      const box = el.getBoundingClientRect();
      show(1 - (box.top + box.height / 2) / window.innerHeight);
    };
    const touch = window.matchMedia("(hover: none)").matches;
    if (touch) window.addEventListener("scroll", scroll, { passive: true });
    else window.addEventListener("pointermove", point, { passive: true });
    return () => {
      window.removeEventListener("scroll", scroll);
      window.removeEventListener("pointermove", point);
    };
  }, []);

  return <div ref={ref} className="relic" aria-hidden="true" style={{ backgroundImage: `url(/magic/${name}.webp)`, backgroundSize: `${FRAMES * 100}% 100%` }} />;
}
