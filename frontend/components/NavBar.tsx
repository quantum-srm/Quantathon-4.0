"use client";

import { useEffect, useState } from "react";

import "./navbar.css";

/** A floating bar that draws in once you leave the top of the page and marks the section you are in. */
export function NavBar({ title, links }: { title: string; links: { id: string; label: string }[] }) {
  const [active, setActive] = useState("");
  const [small, setSmall] = useState(false);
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
            <a key={l.id} href={`#${l.id}`} className={l.id === "register" ? "nav-cta" : undefined} aria-current={active === l.id ? "location" : undefined}>
              {l.label}
            </a>
          ))}
        </nav>
      </div>
    </header>
  );
}
