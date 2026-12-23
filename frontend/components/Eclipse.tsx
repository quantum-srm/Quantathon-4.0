"use client";

import { useEffect, useState } from "react";

/**
 * The eclipse from the poster, drawn in SVG: a black disc, an orange corona that breathes, and a
 * pale-blue orbit with a small white body travelling along it. Decorative only. With reduced
 * motion the corona is still and the body rests at its place on the poster.
 */
const FRONT = "M 38.9 300.7 A 190 62 -32 0 0 361.1 99.3";
const BACK = "M 361.1 99.3 A 190 62 -32 0 0 38.9 300.7";
const LOOP = `${FRONT} ${BACK.replace("M 361.1 99.3", "")}`;

export function Eclipse() {
  const [motion, setMotion] = useState(false);
  useEffect(() => {
    const q = window.matchMedia("(prefers-reduced-motion: reduce)");
    setMotion(!q.matches);
    const on = () => setMotion(!q.matches);
    q.addEventListener("change", on);
    return () => q.removeEventListener("change", on);
  }, []);

  return (
    <svg className={`eclipse${motion ? " live" : ""}`} viewBox="0 0 400 400" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="corona" cx="50%" cy="50%" r="50%">
          <stop offset="0.68" stopColor="#000" />
          <stop offset="0.70" stopColor="#ffe6c2" />
          <stop offset="0.735" stopColor="#ff9a4f" />
          <stop offset="0.82" stopColor="#e0481b" stopOpacity="0.55" />
          <stop offset="1" stopColor="#8a1d06" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="orbit" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#8fd3e6" stopOpacity="0.15" />
          <stop offset="0.5" stopColor="#8fd3e6" />
          <stop offset="1" stopColor="#8fd3e6" stopOpacity="0.15" />
        </linearGradient>
      </defs>
      <circle className="corona" cx="200" cy="200" r="200" fill="url(#corona)" />
      <path d={BACK} fill="none" stroke="url(#orbit)" strokeWidth="2" opacity="0.35" />
      <circle cx="200" cy="200" r="136" fill="#000" />
      <path d={FRONT} fill="none" stroke="url(#orbit)" strokeWidth="2.5" />
      <circle r="7" fill="#fff" cx={motion ? undefined : 70} cy={motion ? undefined : 304} className="body">
        {motion && <animateMotion dur="16s" repeatCount="indefinite" path={LOOP} />}
      </circle>
    </svg>
  );
}
