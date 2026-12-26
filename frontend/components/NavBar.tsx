"use client";

import { useEffect, useState } from "react";

import "./navbar.css";

/** A floating bar that draws in once you leave the top of the page and marks the section you are in. */
export function NavBar({ title, links }: { title: string; links: { href: string; label: string; count?: string }[] }) {
  const [active, setActive] = useState("");
  const [small, setSmall] = useState(false);
  const ids = links.flatMap((l) => (l.href.startsWith("#") ? [l.href.slice(1)] : [])).join();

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
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [ids]);

  return (
    <header className={`nav${small ? " small" : ""}`}>
      <div className="nav-bar">
        <a href="#top" className="nav-mark" aria-label={`${title}, top of page`}>
          {title}
        </a>
        <nav className="nav-links" aria-label="Sections">
          {links.map((l) => (
            <a
              key={l.href}
              href={l.href}
              className={l.href === "#register" ? "nav-cta" : undefined}
              aria-current={l.href === `#${active}` ? "location" : undefined}
              data-count={l.count}
            >
              {l.label}
            </a>
          ))}
        </nav>
      </div>
    </header>
  );
}
