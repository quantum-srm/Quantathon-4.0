"use client";

import { useEffect, useRef, useState } from "react";

import { Quark } from "./Quark";
import "./navbar.css";

/**
 * The bar shrinks once you leave the top of the page and grows back when you reach for it.
 * A small creature hangs under it and swings to the link you point at, else the section you're in.
 */
export function NavBar({ title, links }: { title: string; links: { id: string; label: string }[] }) {
  const bar = useRef<HTMLDivElement>(null);
  const critter = useRef<HTMLSpanElement>(null);
  const [active, setActive] = useState("");
  const [hover, setHover] = useState("");
  const [small, setSmall] = useState(false);
  const target = hover || active || "top";
  const ids = links.map((l) => l.id).join();

  useEffect(() => {
    const onScroll = () => {
      let current = "";
      for (const id of ids.split(",")) {
        const box = document.getElementById(id)?.getBoundingClientRect();
        if (box && box.top < window.innerHeight * 0.4 && box.bottom > window.innerHeight * 0.4) current = id;
      }
      setActive(current);
      setSmall(window.scrollY > 80);
    };
    const look = (e: PointerEvent) => {
      const box = critter.current?.getBoundingClientRect();
      if (!box) return;
      const dx = e.clientX - (box.left + box.width / 2);
      const dy = e.clientY - (box.top + box.height / 2);
      const far = Math.hypot(dx, dy) || 1;
      critter.current?.style.setProperty("--look-x", `${(dx / far) * 2}px`);
      critter.current?.style.setProperty("--look-y", `${(dy / far) * 2}px`);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pointermove", look, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pointermove", look);
    };
  }, [ids]);

  // Keep the creature under its link, also while the bar is growing or shrinking.
  useEffect(() => {
    const el = bar.current;
    if (!el) return;
    const move = () => {
      let link = el.querySelector<HTMLElement>(`[data-id="${target}"]`);
      // A link hidden on narrow screens has no width, so the creature goes home to the logo.
      if (!link?.offsetWidth) link = el.querySelector<HTMLElement>('[data-id="top"]');
      if (!link || !critter.current) return;
      const x = link.getBoundingClientRect().left - el.getBoundingClientRect().left + link.offsetWidth / 2;
      critter.current.style.translate = `${x}px`;
    };
    move();
    const watch = new ResizeObserver(move);
    watch.observe(el);
    el.addEventListener("transitionend", move);
    return () => {
      watch.disconnect();
      el.removeEventListener("transitionend", move);
    };
  }, [target, small]);

  const reach = (id: string) => ({
    "data-id": id,
    onPointerEnter: () => setHover(id),
    onFocus: () => setHover(id),
    onBlur: () => setHover(""),
  });

  return (
    <header className={`nav${small ? " small" : ""}`}>
      <div ref={bar} className="nav-bar" onPointerLeave={() => setHover("")}>
        <a href="#top" className="nav-mark" aria-label={`${title}, top of page`} {...reach("top")}>
          {title.split("").map((c, i) => (
            <span key={i} aria-hidden="true" style={{ "--i": i } as React.CSSProperties}>
              {c === " " ? "\u00a0" : c}
            </span>
          ))}
        </a>
        <nav className="nav-links" aria-label="Sections">
          {links.map((l) => (
            <a
              key={l.id}
              href={`#${l.id}`}
              className={l.id === "register" ? "nav-cta" : undefined}
              aria-current={active === l.id ? "location" : undefined}
              {...reach(l.id)}
            >
              {l.label}
            </a>
          ))}
        </nav>

        <span ref={critter} className="critter" aria-hidden="true">
          {/* The key restarts the swing each time it arrives somewhere new. */}
          <Quark key={target} />
        </span>
      </div>
    </header>
  );
}
