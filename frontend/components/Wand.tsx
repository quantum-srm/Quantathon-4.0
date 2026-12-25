"use client";

import { useEffect, useRef } from "react";

/** Moves the hero's light with the pointer and leaves sparks behind it. Until then the light wanders by itself. */
export function Wand() {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const hero = ref.current?.parentElement;
    if (!hero) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let last = 0;
    const move = (e: PointerEvent) => {
      const box = hero.getBoundingClientRect();
      const x = e.clientX - box.left;
      const y = e.clientY - box.top;
      hero.classList.add("held");
      hero.style.setProperty("--mx", `${x}px`);
      hero.style.setProperty("--my", `${y}px`);
      if (still.matches || e.timeStamp - last < 45) return;
      last = e.timeStamp;
      const spark = document.createElement("i");
      spark.className = "spark";
      spark.style.left = `${x}px`;
      spark.style.top = `${y}px`;
      hero.append(spark);
      spark
        .animate(
          [
            { transform: "translate(-50%, -50%) scale(1)", opacity: 1 },
            { transform: `translate(${Math.random() * 40 - 20}px, ${20 + Math.random() * 30}px) scale(0)`, opacity: 0 },
          ],
          { duration: 800, easing: "ease-out" },
        )
        .finished.finally(() => spark.remove());
    };
    hero.addEventListener("pointermove", move);
    return () => hero.removeEventListener("pointermove", move);
  }, []);

  return <span ref={ref} hidden />;
}
