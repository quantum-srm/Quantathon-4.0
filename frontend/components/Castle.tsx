"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

import type { CastleWorld, Frame } from "@/frontend/castle/world";
import { HOUSES, chooseHouse, useHouse } from "@/frontend/houses";

import "./castle.css";
import { Sigil } from "./Sigil";

type Props = {
  heading: string;
  /** What each track is about, by track name. */
  tracks: { name: string; text: string }[];
  /** The three days, met one by one on the walk in. */
  days: { day: string; name: string; text: string }[];
  /** True while teams can register. */
  open: boolean;
  /** The event's name, date and buttons: `top` sits in the sky and `foot` over the lake. */
  top: ReactNode;
  foot: ReactNode;
};

/**
 * The top of the page. Scrolling carries the visitor over the lake, across the viaduct, through the
 * gate and into the hall, where each of four doors leads to a track's own room.
 *
 * The words are ordinary page content laid over the picture. Without WebGL or JavaScript the same
 * content is an illustrated list (`still`), so nothing here depends on the 3D scene running.
 */
/** Where on the walk each day's words are up: over the lake, along the viaduct, through the gate. */
const STOPS = [
  [0.1, 0.31],
  [0.36, 0.56],
  [0.62, 0.86],
];
/** A gate for each day: put every state in play, tie two qubits together, measure. */
const GATES = [
  <path key="h" d="M2 24h10M36 24h10M12 12h24v24H12zM19 17v14M29 17v14M19 24h10" />,
  <path key="cx" d="M2 12h44M2 34h44M24 12v29M31 34a7 7 0 1 1-14 0a7 7 0 1 1 14 0M26.5 12a2.5 2.5 0 1 1-5 0a2.5 2.5 0 1 1 5 0" />,
  <path key="m" d="M2 24h10M36 24h10M12 12h24v24H12zM16 30a8 8 0 0 1 16 0M24 30l6-12" />,
];

export function Castle({ heading, tracks, days, open, top, foot }: Props) {
  const stage = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const doors = useRef<(HTMLLIElement | null)[]>([]);
  const panels = useRef<(HTMLElement | null)[]>([]);
  const world = useRef<CastleWorld | null>(null);
  const [mode, setMode] = useState<"film" | "still">("film");
  const [ready, setReady] = useState(false);
  /** Where the visitor is on the way in: outside, walking, or before the doors. */
  const [place, setPlace] = useState<"lake" | "way" | "hall">("lake");
  const [day, setDay] = useState(-1);
  const [room, setRoom] = useState<number | null>(null);
  const [arrived, setArrived] = useState(false);
  const roomNow = useRef<number | null>(null);
  /** The door to hand the keyboard back to once the doors can be used again. */
  const backTo = useRef<number | null>(null);
  const chosen = useHouse();

  useEffect(() => {
    const el = stage.current;
    const picture = canvas.current;
    if (!el || !picture) return;
    let gone = false;
    let clean = () => {};
    const small = window.matchMedia("(max-width: 53rem), (pointer: coarse)").matches;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const saving = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData === true;

    const onScroll = () => {
      const box = el.getBoundingClientRect();
      const far = box.height - window.innerHeight;
      if (far <= 0) return;
      const q = Math.min(1, Math.max(0, -box.top / far));
      // The last part of the scroll holds still in front of the doors.
      const way = Math.min(1, q / 0.93);
      world.current?.setWay(still ? (way < 0.35 ? 0 : 1) : way);
      setPlace(still ? (way < 0.35 ? "lake" : "hall") : q < 0.045 ? "lake" : way > 0.965 ? "hall" : "way");
      setDay(still ? -1 : STOPS.findIndex(([from, to]) => way > from && way < to));
      if (roomNow.current !== null && (still ? way < 0.35 : q < 0.8)) leave();
    };

    const start = async () => {
      if (saving) throw new Error("The visitor asked to save data");
      const [T, { CastleWorld }] = await Promise.all([import("three"), import("@/frontend/castle/world")]);
      if (gone) return;
      const renderer = new T.WebGLRenderer({ canvas: picture, powerPreference: "high-performance", failIfMajorPerformanceCaveat: true });
      const w = new CastleWorld(renderer, { small, still, onFrame });
      clean = () => w.dispose();
      await w.build();
      if (gone) return;
      world.current = w;
      const fit = () => w.resize(picture.clientWidth, picture.clientHeight);
      fit();
      const size = new ResizeObserver(fit);
      size.observe(picture);
      const seen = new IntersectionObserver(([e]) => (e.isIntersecting ? w.start() : w.stop()));
      seen.observe(el);
      const point = (e: PointerEvent) => e.pointerType === "mouse" && w.setPointer((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
      window.addEventListener("pointermove", point, { passive: true });
      const lost = (e: Event) => { e.preventDefault(); setMode("still"); };
      picture.addEventListener("webglcontextlost", lost);
      clean = () => {
        size.disconnect();
        seen.disconnect();
        window.removeEventListener("pointermove", point);
        picture.removeEventListener("webglcontextlost", lost);
        w.dispose();
        world.current = null;
      };
      onScroll();
      if (roomNow.current !== null) w.enter(roomNow.current);
      setReady(true);
    };

    let was: Frame["inRoom"] = null;
    const onFrame = (f: Frame) => {
      f.doors.forEach((d, i) => {
        const li = doors.current[i];
        if (!li) return;
        if (d) {
          li.style.setProperty("--x", `${d.x.toFixed(1)}px`);
          li.style.setProperty("--y", `${d.y.toFixed(1)}px`);
          li.style.setProperty("--tall", `${d.tall.toFixed(1)}px`);
        }
      });
      if (f.inRoom !== was) {
        was = f.inRoom;
        setArrived(was !== null);
      }
    };

    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    start().catch((error) => {
      if (gone) return;
      console.warn("The castle is shown as pictures", error);
      setMode("still");
    });
    return () => {
      gone = true;
      window.removeEventListener("scroll", onScroll);
      clean();
    };
  }, []);

  function enter(i: number) {
    const el = stage.current;
    roomNow.current = i;
    setArrived(false);
    setRoom(i);
    world.current?.enter(i);
    // Settle well inside the hall's stretch, so a small scroll either way does not leave the room.
    if (el) window.scrollTo({ top: el.offsetTop + el.offsetHeight - window.innerHeight * 1.17 });
  }
  function leave() {
    const from = roomNow.current;
    if (from !== null && panels.current[from]?.contains(document.activeElement)) backTo.current = from;
    roomNow.current = null;
    setRoom(null);
    setArrived(false);
    world.current?.enter(null);
  }

  // Once inside, move to the panel: at once if there is no 3D room to walk into.
  const inside = room !== null && (arrived || !ready);
  useEffect(() => {
    if (inside && room !== null) panels.current[room]?.querySelector("h3")?.focus({ preventScroll: true });
  }, [inside, room]);

  useEffect(() => {
    if (room !== null || backTo.current === null) return;
    doors.current[backTo.current]?.querySelector("button")?.focus({ preventScroll: true });
    backTo.current = null;
  }, [room]);

  const film = mode === "film";
  return (
    <section
      ref={stage}
      className={`castle-stage ${mode}${ready ? " ready" : ""}`}
      data-place={place}
      data-room={room ?? undefined}
      aria-labelledby="title"
      onKeyDown={(e) => {
        if (e.key === "Escape" && room !== null) leave();
      }}
    >
      <noscript>
        <style>{`.castle-stage.film{height:auto}.castle-stage .castle-pin{position:static;height:auto;overflow:visible}.castle-stage .castle-room[hidden]{display:grid}.castle-stage .castle-doors,.castle-stage .castle-days,.castle-stage canvas{display:none}.castle-stage .castle-rooms{position:static}`}</style>
      </noscript>
      <div className="castle-pin">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="castle-still" src="/castle/still-lake.webp" alt="" fetchPriority="high" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {film && <img className="castle-still hall" src="/castle/still-hall.webp" alt="" loading="lazy" />}
        <canvas ref={canvas} aria-hidden="true" />
        <div className="castle-shade" aria-hidden="true" />

        <div className="castle-top" inert={film && place !== "lake"}>
          {top}
        </div>
        <div className="castle-foot" inert={film && place !== "lake"}>
          {foot}
          {film && (
            <p className="castle-hint">
              Scroll to walk in, or <a href="#tracks">go straight to the four houses</a>
            </p>
          )}
        </div>

        {/* The same words are in the programme further down, so they are not read out twice. */}
        <ol className="castle-days" aria-hidden="true">
          {days.map((d, i) => (
            <li key={d.name} className={i === day ? "on" : undefined}>
              <svg viewBox="0 0 48 48">{GATES[i]}</svg>
              <p>{d.day}</p>
              <b>{d.name}</b>
              <span>{d.text}</span>
            </li>
          ))}
        </ol>

        <div className="castle-doors" inert={place !== "hall" || room !== null}>
          <div className="castle-ask">
            <h2>{heading}</h2>
            <p>Quantathon teams choose one of four houses. Until you open a door, you are in a superposition of all four.</p>
            {days.length > 0 && (
              <p>
                No team? <a href="#programme">See all three days</a>, with talks and an app sprint.
              </p>
            )}
          </div>
          <ul>
            {HOUSES.map((h, i) => (
              <li key={h.house} ref={(el) => void (doors.current[i] = el)} style={{ "--house": `var(--house-${i})` } as CSSProperties}>
                <button type="button" onClick={() => enter(i)} onPointerEnter={() => world.current?.hint(i)} onPointerLeave={() => world.current?.hint(null)} onFocus={() => world.current?.hint(i)} onBlur={() => world.current?.hint(null)}>
                  <span className="castle-door-name">{h.track}</span>
                  <span className="castle-door-house">{h.house}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>

        <div className="castle-rooms">
          {!film && <h2 className="title">{heading}</h2>}
          {HOUSES.map((h, i) => (
            <article
              key={h.house}
              ref={(el) => void (panels.current[i] = el)}
              className={`castle-room${inside && room === i ? " in" : ""}`}
              hidden={film && room !== i}
              inert={film && !(inside && room === i)}
              style={{ "--house": `var(--house-${i})` } as CSSProperties}
              aria-labelledby={`house-${i}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="castle-room-still" src={`/castle/still-room${i}.webp`} alt="" loading="lazy" />
              <div className="castle-room-words">
                <header>
                  <Sigil n={i} />
                  <div>
                    <h3 id={`house-${i}`} tabIndex={-1}>
                      {h.track}
                    </h3>
                    <p>
                      {h.house}, {h.room.toLowerCase()}
                    </p>
                  </div>
                </header>
                <p className="castle-room-lead">{tracks.find((t) => t.name === h.track)?.text}</p>
                <h4>Ideas to start from</h4>
                <ul className="castle-ideas">
                  {h.ideas.map((idea) => (
                    <li key={idea}>{idea}</li>
                  ))}
                </ul>
                <p className="castle-terms">
                  <b>Worth reading up on:</b> {h.terms.join(", ").toLowerCase().replace("qaoa", "QAOA")}.
                </p>
                <div className="castle-room-actions">
                  <a href="#register" className="btn" data-count="register_click" onClick={() => chooseHouse(i)}>
                    {open ? "Register for this track" : "Registration details"}
                  </a>
                  {film && (
                    <button type="button" className="btn ghost" onClick={leave}>
                      Back to the hall
                    </button>
                  )}
                </div>
                {open && chosen === i && <p className="castle-picked">This is the track on your registration form.</p>}
                {film && (
                  <nav className="castle-others" aria-label="Other houses">
                    {HOUSES.map((o, j) =>
                      j === i ? null : (
                        <button key={o.house} type="button" onClick={() => enter(j)} style={{ "--house": `var(--house-${j})` } as CSSProperties}>
                          <Sigil n={j} />
                          {o.track}
                        </button>
                      ),
                    )}
                  </nav>
                )}
              </div>
            </article>
          ))}
        </div>
      </div>
      <span id="tracks" className="castle-mark" aria-hidden="true" />
    </section>
  );
}
