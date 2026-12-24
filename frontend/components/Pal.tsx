"use client";

import { useEffect, useId, useRef } from "react";
import "./pals.css";

/**
 * The page's cast, one per idea: a photon, a pair of entangled twins, an atom, a cat in a box
 * (superposition) and a ghost that tunnels. All original drawings, shaded to look 3D, all decorative.
 */
export type PalKind = "photon" | "twins" | "atom" | "cat" | "tunnel";

// Light, body and shade of each material.
const CLAY = {
  yellow: ["#fff3b0", "#ffcb2b", "#e58a00"],
  coral: ["#ffc7ab", "#ff7f4d", "#d0461a"],
  teal: ["#b9f3ea", "#35c7b5", "#0f8276"],
  pink: ["#ffd3e8", "#ff82bd", "#cf3f86"],
  lilac: ["#e3dbff", "#9e86ff", "#5f45d1"],
  blue: ["#d6e4ff", "#6f9bff", "#345fd0"],
  wood: ["#ffdcae", "#dd9a58", "#a86428"],
};

function Eyes({ x, y, gap = 16 }: { x: number; y: number; gap?: number }) {
  return (
    <g className="pal-eyes" style={{ transformOrigin: `${x}px ${y}px` }}>
      {[x - gap / 2, x + gap / 2].map((cx) => (
        <g key={cx}>
          <circle className="white" cx={cx} cy={y} r="7" />
          <circle className="pupil" cx={cx} cy={y} r="3.6" />
          <circle className="glint" cx={cx + 1.4} cy={y - 1.6} r="1.3" />
        </g>
      ))}
    </g>
  );
}

function art(kind: PalKind, clay: (name: keyof typeof CLAY) => string): React.ReactNode {
  switch (kind) {
    case "photon":
      return (
        <>
          <path className="thin" d="M2 30 h14 M0 46 h9 M6 72 h12" />
          <path fill={clay("yellow")} stroke={clay("yellow")} strokeWidth="6" d="M56 8 C62 33 71 43 94 50 C71 57 62 67 56 92 C50 67 41 57 18 50 C41 43 50 33 56 8 Z" />
          <Eyes x={56} y={47} />
          <path className="thin" d="M50 60 q6 6 12 0" />
        </>
      );
    case "twins":
      return (
        <>
          <path className="thin" d="M54 50 q6.5 -14 13 0 t13 0 t13 0 t13 0" />
          <g className="twin">
            <circle fill={clay("coral")} cx="32" cy="50" r="25" />
            <Eyes x={32} y={45} />
            <path className="thin" d="M26 60 q6 6 12 0" />
          </g>
          <g className="twin other">
            <circle fill={clay("teal")} cx="128" cy="50" r="25" />
            <Eyes x={128} y={45} />
            <path className="thin" d="M122 60 q6 6 12 0" />
          </g>
        </>
      );
    case "atom":
      return (
        <>
          <ellipse className="thin" cx="50" cy="52" rx="47" ry="17" transform="rotate(-24 50 52)" />
          <circle fill={clay("pink")} cx="50" cy="52" r="28" />
          <Eyes x={50} y={47} />
          <circle className="ink" cx="50" cy="65" r="4" />
          <g className="electron">
            <circle fill={clay("lilac")} cx="92" cy="33" r="8" />
          </g>
        </>
      );
    case "cat":
      return (
        <>
          <g className="kitten">
            <path fill={clay("lilac")} stroke={clay("lilac")} strokeWidth="5" d="M27 62 L25 22 L42 33 Q50 30 58 33 L75 22 L73 62 Z" />
            <Eyes x={50} y={46} gap={18} />
            <path className="thin" d="M46 57 q4 4 8 0 M30 54 h-14 M31 60 l-13 4 M70 54 h14 M69 60 l13 4" />
          </g>
          <rect fill={clay("wood")} x="17" y="62" width="66" height="32" rx="6" />
          <path fill={clay("wood")} stroke={clay("wood")} strokeWidth="3" d="M17 63 l-11 12 h24 l8 -12 Z M83 63 l11 12 h-24 l-8 -12 Z" />
        </>
      );
    case "tunnel":
      return (
        <>
          <g className="ghost">
            <path fill={clay("blue")} d="M20 90 V46 a30 30 0 0 1 60 0 V90 l-10 -8 l-10 8 l-10 -8 l-10 8 l-10 -8 Z" />
            <Eyes x={50} y={45} gap={18} />
            <ellipse className="ink" cx="50" cy="62" rx="5" ry="6" />
          </g>
          <path className="thin wall" d="M90 8 V96" />
        </>
      );
  }
}

export function Pal({ kind, className = "" }: { kind: PalKind; className?: string }) {
  const ref = useRef<SVGSVGElement>(null);
  const id = useId();

  // The eyes follow the pointer.
  useEffect(() => {
    const look = (e: PointerEvent) => {
      const el = ref.current;
      if (!el) return;
      const box = el.getBoundingClientRect();
      const x = e.clientX - (box.left + box.width / 2);
      const y = e.clientY - (box.top + box.height / 2);
      const far = Math.hypot(x, y) || 1;
      el.style.setProperty("--look-x", `${(x / far) * 3}px`);
      el.style.setProperty("--look-y", `${(y / far) * 3}px`);
    };
    window.addEventListener("pointermove", look, { passive: true });
    return () => window.removeEventListener("pointermove", look);
  }, []);

  return (
    <svg
      ref={ref}
      className={`pal pal-${kind} ${className}`}
      viewBox={kind === "twins" ? "0 0 160 100" : "0 0 100 100"}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        {Object.entries(CLAY).map(([name, [light, body, shade]]) => (
          <radialGradient key={name} id={`${id}-${name}`} cx="35%" cy="28%" r="80%">
            <stop offset="0" stopColor={light} />
            <stop offset="0.45" stopColor={body} />
            <stop offset="1" stopColor={shade} />
          </radialGradient>
        ))}
      </defs>
      {art(kind, (name) => `url(#${id}-${name})`)}
    </svg>
  );
}
