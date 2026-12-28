"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type UIEvent } from "react";

import type { Place, Sheet } from "@/frontend/castle/wing";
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
  daysNote: string;
  /** True while teams can register. */
  open: boolean;
  /** The event's name, date and buttons: `top` sits in the sky and `foot` over the lake. */
  top: ReactNode;
  foot: ReactNode;
  /** Read over the lake, before the first day. */
  letter: ReactNode;
  /** The rest of the page: sections marked `data-place`, each told in its own part of the castle, a sheet (`.hung`) at a time. */
  children: ReactNode;
};

/**
 * The castle the whole page takes place in. Scrolling carries the visitor over the lake, across the
 * viaduct, through the gate and into the hall, where each of four doors leads to a track's own room;
 * then on through the hall, with one stop for every other part of the page.
 *
 * The words are ordinary page content laid over the picture. Without WebGL or JavaScript the same
 * content is an illustrated list (`still`), so nothing here depends on the 3D scene running.
 */
/** Where on the walk the letter and then each day's words are up: over the lake, along the viaduct, through the gate. */
const WORDS = [
  [0.05, 0.155],
  [0.175, 0.33],
  [0.37, 0.57],
  [0.63, 0.86],
];
/** With reduced motion the walk is five pictures: where each begins on the page, and where it stands. */
const PICTURES = [
  [0, 0],
  [0.08, 0.1],
  [0.24, 0.24],
  [0.42, 0.47],
  [0.6, 0.76],
  [0.78, 1],
];
/** How far to scroll from one sheet to the next, in window heights. */
const GAP = 1.1;
/** A gate for each day: put every state in play, tie two qubits together, measure. */
const GATES = [
  <path key="h" d="M2 24h10M36 24h10M12 12h24v24H12zM19 17v14M29 17v14M19 24h10" />,
  <path key="cx" d="M2 12h44M2 34h44M24 12v29M31 34a7 7 0 1 1-14 0a7 7 0 1 1 14 0M26.5 12a2.5 2.5 0 1 1-5 0a2.5 2.5 0 1 1 5 0" />,
  <path key="m" d="M2 24h10M36 24h10M12 12h24v24H12zM16 30a8 8 0 0 1 16 0M24 30l6-12" />,
];

/** What a press belongs to instead of the view: words to be read or selected, and anything to press or fill in. */
const TAKEN = "a, button, input, select, textarea, label, summary, .hung, .castle-doors, .castle-room, .catch-steer, .catch-ride, header, dialog";

/** Drag the picture to look around. A finger does it sideways only: up and down is still the page's own scroll. Gives back a way to stop. */
function lookAround(page: HTMLElement, w: CastleWorld): () => void {
  let from: { id: number; x: number; y: number; on: boolean } | null = null;
  const { classList } = document.documentElement;
  const down = (e: PointerEvent) => {
    if (e.button !== 0 || !e.isPrimary || (e.target as Element).closest(TAKEN)) return;
    from = { id: e.pointerId, x: e.clientX, y: e.clientY, on: false };
  };
  const move = (e: PointerEvent) => {
    if (from?.id !== e.pointerId) return;
    const [x, y] = [e.clientX - from.x, e.clientY - from.y];
    // A few pixels are only an unsteady click.
    if (!from.on && Math.hypot(x, y) < 5) return;
    if (!from.on) classList.add("looking");
    w.lookAbout({ x: x / window.innerWidth, y: e.pointerType === "mouse" ? y / window.innerHeight : 0 });
    from = { id: e.pointerId, x: e.clientX, y: e.clientY, on: true };
  };
  const up = (e: PointerEvent) => {
    if (from?.id !== e.pointerId) return;
    if (from.on) w.lookAbout(null);
    from = null;
    classList.remove("looking");
  };
  page.addEventListener("pointerdown", down);
  window.addEventListener("pointermove", move, { passive: true });
  window.addEventListener("pointerup", up);
  window.addEventListener("pointercancel", up);
  return () => {
    page.removeEventListener("pointerdown", down);
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", up);
    window.removeEventListener("pointercancel", up);
    classList.remove("looking");
  };
}

export function Castle({ heading, tracks, days, daysNote, open, top, foot, letter, children }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const doors = useRef<(HTMLLIElement | null)[]>([]);
  const panels = useRef<(HTMLElement | null)[]>([]);
  const world = useRef<CastleWorld | null>(null);
  const [mode, setMode] = useState<"film" | "still">("film");
  const [ready, setReady] = useState(false);
  /** The gate stays shut, and the page still, until there is a castle to walk into. */
  const [waiting, setWaiting] = useState(true);
  const [built, setBuilt] = useState(0.04);
  const giveUp = useRef(() => {});
  /** Where the visitor is on the way in: outside, walking, or before the doors. */
  const [place, setPlace] = useState<"lake" | "way" | "hall">("lake");
  const [words, setWords] = useState(-1);
  const [door, setDoor] = useState(0);
  /** True while the visitor is at the form: the chosen house's room is then the place to fill it in. */
  const [desk, setDesk] = useState(false);
  const [room, setRoom] = useState<number | null>(null);
  const [arrived, setArrived] = useState(false);
  const roomNow = useRef<number | null>(null);
  const film = useRef(true);
  /** The door to hand the keyboard back to once the doors can be used again. */
  const backTo = useRef<number | null>(null);
  const chosen = useHouse();

  useEffect(() => {
    const el = stage.current;
    const picture = canvas.current;
    const page = root.current;
    if (!el || !picture || !page) return;
    let gone = false;
    let clean = () => {};
    const gates = document.documentElement.classList;
    gates.add("at-gate");
    const letIn = () => {
      window.clearTimeout(late);
      gates.remove("at-gate");
      setWaiting(false);
    };
    const small = window.matchMedia("(max-width: 53rem), (pointer: coarse)").matches;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const saving = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData === true;

    // Every stop after the doors, in page order: a sheet on a wall, or a part of the page that is read by scrolling.
    const stops = [...page.querySelectorAll<HTMLElement>("[data-place]:not(.castle)")].flatMap((section): { section: HTMLElement; place: Place; sheet: HTMLElement | null; k: number }[] => {
      const place = section.dataset.place as Place;
      const hung = [...section.querySelectorAll<HTMLElement>(".hung")];
      // A sheet may hang somewhere else than the rest of its section. The way there takes two stretches of scrolling of its own.
      let [k, was] = [-1, place];
      return hung.length
        ? hung.map((sheet) => {
            const here = (sheet.dataset.at as Place | undefined) ?? place;
            k += here === was ? 1 : 3;
            was = here;
            return { section, place: here, sheet, k };
          })
        : [{ section, place, sheet: null, k: 0 }];
    });
    /** Which stop the page is at. It holds still while a sheet is read, and moves between them. */
    const along = (walkEnds: number): number => {
      const tall = window.innerHeight;
      let was = { at: 1, y: walkEnds - tall + tall * 0.15 };
      for (const [n, { section, sheet, k }] of stops.entries()) {
        const box = section.getBoundingClientRect();
        const from = sheet ? box.top + (k - 0.2) * GAP * tall : box.top - tall * 0.3;
        const to = sheet ? box.top + (k + 0.25) * GAP * tall : box.bottom - tall * 0.7;
        if (from > 0) {
          const t = Math.min(1, Math.max(0, -was.y / (from - was.y)));
          return was.at + (n + 2 - was.at) * t * t * (3 - 2 * t);
        }
        was = { at: n + 2, y: Math.max(from, to) };
        if (was.y > 0) return was.at;
      }
      return was.at;
    };
    /** Reaching a sheet with the keyboard walks to it. */
    const onFocus = (e: FocusEvent) => {
      const to = stops.find(({ sheet }) => sheet?.contains(e.target as Node));
      if (world.current) world.current.gaze.reading = to !== undefined;
      if (film.current && to && !to.sheet!.style.pointerEvents) window.scrollTo({ top: window.scrollY + to.section.getBoundingClientRect().top + to.k * GAP * window.innerHeight });
    };
    page.addEventListener("focusin", onFocus);

    const onScroll = () => {
      const box = el.getBoundingClientRect();
      const far = box.height - window.innerHeight;
      const q = Math.min(1, Math.max(0, -box.top / Math.max(1, far)));
      if (!film.current) {
        setPlace(-box.top < window.innerHeight * 0.6 ? "lake" : "hall");
        return;
      }
      // The last part of the walk holds still in front of the doors.
      let way = Math.min(1, q / 0.93);
      let said = WORDS.findIndex(([from, to]) => way > from && way < to);
      if (still) {
        const n = PICTURES.findLastIndex(([from]) => q >= from);
        way = PICTURES[n][1];
        said = n > 0 && n < 5 ? n - 1 : -1;
      }
      const on = q < 1 ? way : along(box.bottom);
      const stop = still ? Math.round(on) : on;
      world.current?.setWay(q < 1 ? way : stop);
      setPlace(q < (still ? 0.08 : 0.045) ? "lake" : way > 0.965 ? "hall" : "way");
      setWords(said);
      setDesk(q === 1 && Math.abs(on - 2 - stops.findIndex((x) => x.place === "desk")) < 0.3);
      // The page is held still in a room, so if it has moved a link was followed.
      if (roomNow.current !== null && (q < 0.8 || box.bottom < window.innerHeight * 0.7)) shut();
    };

    const start = async () => {
      if (saving) throw new Error("The visitor asked to save data");
      const [T, { CastleWorld }] = await Promise.all([import("three"), import("@/frontend/castle/world")]);
      if (gone) return;
      const renderer = new T.WebGLRenderer({ canvas: picture, powerPreference: "high-performance", failIfMajorPerformanceCaveat: true });
      const w = new CastleWorld(renderer, { small, still, onFrame, onBuild: (done) => !gone && setBuilt(done) });
      clean = () => w.dispose();
      // The sheets are cut to fit their words, so the words are set in their final type first.
      await document.fonts.ready;
      w.hang(
        stops.map(({ place, sheet }): Sheet => ({ place, w: sheet?.offsetWidth ?? 1, h: sheet?.offsetHeight ?? 1, end: sheet?.hasAttribute("data-end"), gold: sheet?.classList.contains("gold") })),
      );
      await w.build();
      if (gone || !film.current) return;
      const fit = () => w.resize(picture.clientWidth, picture.clientHeight);
      fit();
      await w.first();
      if (gone || !film.current) return;
      world.current = w;
      const size = new ResizeObserver(fit);
      size.observe(picture);
      const seen = new IntersectionObserver(([e]) => (e.isIntersecting ? w.start() : w.stop()));
      seen.observe(picture);
      const point = (e: PointerEvent) => {
        if (e.pointerType !== "mouse") return;
        w.setPointer((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
        w.gaze.reading = (e.target as Element).closest?.(".hung") != null || document.activeElement?.closest(".hung") != null;
      };
      window.addEventListener("pointermove", point, { passive: true });
      const letGo = lookAround(page, w);
      const lost = (e: Event) => { e.preventDefault(); toPictures(); };
      picture.addEventListener("webglcontextlost", lost);
      clean = () => {
        size.disconnect();
        seen.disconnect();
        window.removeEventListener("pointermove", point);
        letGo();
        picture.removeEventListener("webglcontextlost", lost);
        w.dispose();
        world.current = null;
      };
      onScroll();
      if (roomNow.current !== null) w.enter(roomNow.current);
      setBuilt(1);
      setReady(true);
      letIn();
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
      f.sheets.forEach((sheet, n) => {
        const el = stops[n].sheet;
        if (!el) return;
        el.style.opacity = sheet ? String(sheet.solid) : "0";
        el.style.pointerEvents = sheet && sheet.solid > 0.8 ? "auto" : "";
        if (sheet) el.style.transform = sheet.matrix;
      });
      if (f.inRoom !== was) {
        was = f.inRoom;
        setArrived(was !== null);
      }
    };

    const toPictures = () => {
      if (!film.current) return;
      film.current = false;
      letIn();
      clean();
      clean = () => {};
      for (const { sheet } of stops) sheet?.removeAttribute("style");
      shut();
      setMode("still");
      setWords(-1);
      onScroll();
    };

    giveUp.current = toPictures;
    // Nobody is kept waiting for ever: after this long the picture version opens instead.
    const late = window.setTimeout(toPictures, 30_000);

    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    start().catch((error) => {
      if (gone || !film.current) return;
      console.warn("The castle is shown as pictures", error);
      toPictures();
    });
    // The phone's Back button leaves a room, and coming back to a room's entry opens it again.
    const onBack = () => {
      const kept: unknown = window.history.state?.room;
      if (typeof kept === "number") openRoom(kept);
      else shut();
    };
    window.addEventListener("popstate", onBack);
    if (typeof window.history.state?.room === "number") window.history.replaceState({ ...window.history.state, room: undefined }, "");
    return () => {
      gone = true;
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("popstate", onBack);
      page.removeEventListener("focusin", onFocus);
      gates.remove("in-room", "at-gate");
      window.clearTimeout(late);
      clean();
    };
  }, []);

  function openRoom(i: number) {
    const el = stage.current;
    if (film.current && el) {
      // Stand at the end of the walk and hold the page there: only the way out leads out.
      window.scrollTo({ top: el.offsetTop + el.offsetHeight - window.innerHeight * 1.05, behavior: "instant" });
      document.documentElement.classList.add("in-room");
    }
    roomNow.current = i;
    setArrived(false);
    setRoom(i);
    setDoor(i);
    world.current?.face(i);
    world.current?.enter(i);
  }
  /** Go in, leaving a step in the browser's history so that Back comes out again. */
  function enter(i: number) {
    const state = { ...window.history.state, room: i };
    if (roomNow.current === null) window.history.pushState(state, "");
    else window.history.replaceState(state, "");
    openRoom(i);
  }
  function shut() {
    document.documentElement.classList.remove("in-room");
    const from = roomNow.current;
    if (from === null) return;
    if (panels.current[from]?.contains(document.activeElement)) backTo.current = from;
    roomNow.current = null;
    setRoom(null);
    setArrived(false);
    world.current?.enter(null);
  }
  function leave() {
    if (typeof window.history.state?.room === "number") window.history.back();
    else shut();
  }

  // The form is filled in inside the chosen house's own room.
  useEffect(() => {
    if (ready && room === null) world.current?.enter(desk ? chosen : null, false);
  }, [ready, desk, chosen, room]);

  // On a narrow screen the doors are cards to swipe through, and the camera follows.
  const swipe = (e: UIEvent<HTMLUListElement>) => {
    const list = e.currentTarget;
    const card = list.firstElementChild as HTMLElement | null;
    if (!card || list.scrollWidth <= list.clientWidth) return;
    const n = Math.min(3, Math.max(0, Math.round(list.scrollLeft / (card.offsetWidth + 10))));
    setDoor(n);
    world.current?.face(n);
  };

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

  const moving = mode === "film";
  return (
    <div ref={root} className={`castle ${mode}${ready ? " ready" : ""}${waiting ? " waiting" : ""}`} data-place={place} data-room={room ?? undefined}>
      <div className="castle-view" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="castle-still" src="/castle/still-lake.webp" alt="" fetchPriority="high" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="castle-still hall" src="/castle/still-hall.webp" alt="" loading="lazy" />
        <canvas ref={canvas} />
      </div>
      {waiting && (
        <div className="castle-gate">
          <svg viewBox="-50 -50 100 100" aria-hidden="true">
            {[0, 60, 120].map((turn) => (
              <g key={turn} transform={`rotate(${turn})`}>
                <ellipse rx="44" ry="16" />
                <circle r="3.4" />
              </g>
            ))}
            <circle r="5" />
          </svg>
          <p id="gate">Opening the castle gates</p>
          <div role="progressbar" aria-labelledby="gate" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(built * 100)}>
            <i style={{ "--built": built } as CSSProperties} />
          </div>
          <button type="button" onClick={() => giveUp.current()}>
            Skip to the picture version
          </button>
        </div>
      )}
    <section
      ref={stage}
      className="castle-stage"
      aria-labelledby="title"
      onKeyDown={(e) => {
        if (e.key === "Escape" && room !== null) leave();
      }}
    >
      <noscript>
        <style>{`.castle-gate{display:none}.waiting .castle-pin{visibility:visible}.castle.film .castle-stage{height:auto}.castle-stage .castle-pin{position:static;height:auto;overflow:visible}.castle-stage .castle-room[hidden]{display:grid}.castle-stage .castle-doors{display:none}.castle-stage .castle-words{position:static;opacity:1;transform:none;margin:1rem auto}.castle-stage .castle-rooms{position:static}.castle .place{height:auto}.castle .hung{position:static;opacity:1;margin:1rem auto;background:#d9c39a}.castle :is(.catch,.catch-air){display:none}`}</style>
      </noscript>
      <div
        className="castle-pin"
        onClick={(e) => {
          if (e.target === e.currentTarget && room !== null) leave();
        }}
      >
        <div className="castle-shade" aria-hidden="true" />

        <div className="castle-top" inert={moving && place !== "lake"}>
          {top}
        </div>
        <div className="castle-foot" inert={moving && place !== "lake"}>
          {foot}
          {moving && (
            <p className="castle-hint">
              Scroll to walk in, or <a href="#tracks">skip to the four houses</a>. Drag to look around.
            </p>
          )}
        </div>

        <div className={`castle-words castle-letter${words === 0 ? " on" : ""}`}>{letter}</div>
        <ol className="castle-days" role="list" aria-label={daysNote}>
          {days.map((d, i) => (
            <li key={d.name} className={`castle-words${words === i + 1 ? " on" : ""}`}>
              <svg viewBox="0 0 48 48" aria-hidden="true">{GATES[i]}</svg>
              <p>{d.day} (tentative)</p>
              <b>{d.name}</b>
              <span>{d.text}</span>
            </li>
          ))}
        </ol>

        <div className="castle-doors" inert={place !== "hall" || room !== null}>
          <div className="castle-ask">
            <h2>{heading}</h2>
            <p className="castle-ask-long">Quantathon teams choose one of four houses. Until you open a door, you are in a superposition of all four.</p>
            <p className="castle-ask-short">Swipe to see each door. Tap to go in.</p>
            {days.length > 0 && (
              <p>
                No team? <a href="#programme">See all three days</a>, with talks and an app sprint.
              </p>
            )}
          </div>
          <ul onScroll={swipe} role="list">
            {HOUSES.map((h, i) => (
              <li key={h.house} data-near={door === i || undefined} ref={(el) => void (doors.current[i] = el)} style={{ "--house": `var(--house-${i})` } as CSSProperties}>
                <button type="button" onClick={() => enter(i)} onPointerEnter={() => world.current?.hint(i)} onPointerLeave={() => world.current?.hint(null)} onFocus={() => world.current?.hint(i)} onBlur={() => world.current?.hint(null)}>
                  <span className="castle-door-name">{h.track}</span>
                  <span className="castle-door-house">{h.house}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>

        <div className="castle-rooms">
          {!moving && <h2 className="title">{heading}</h2>}
          {HOUSES.map((h, i) => (
            <article
              key={h.house}
              ref={(el) => void (panels.current[i] = el)}
              className={`castle-room${inside && room === i ? " in" : ""}`}
              hidden={moving && room !== i}
              inert={moving && !(inside && room === i)}
              style={{ "--house": `var(--${moving ? "ink" : "house"}-${i})` } as CSSProperties}
              aria-labelledby={`house-${i}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="castle-room-still" src={`/castle/still-room${i}.webp`} alt="" loading="lazy" />
              {moving && (
                <div className="castle-out">
                  <button type="button" onClick={leave}>
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M20 12H5M11 5l-7 7 7 7" />
                    </svg>
                    Back to the hall
                  </button>
                </div>
              )}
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
                <div className="castle-room-actions">
                  <a href="#register" className="btn" data-count="register_click" onClick={() => { chooseHouse(i); shut(); }}>
                    {open ? "Register for this track" : "Registration details"}
                  </a>
                </div>
                <details open={!moving}>
                  <summary>Ideas to start from</summary>
                <ul className="castle-ideas">
                  {h.ideas.map((idea) => (
                    <li key={idea}>{idea}</li>
                  ))}
                </ul>
                <p className="castle-terms">
                  <b>Worth reading up on:</b> {h.terms.join(", ").toLowerCase().replace("qaoa", "QAOA")}.
                </p>
                </details>
                {open && chosen === i && <p className="castle-picked">This is the track on your registration form.</p>}
                {moving && (
                  <nav className="castle-others" aria-label="Other houses">
                    {HOUSES.map((o, j) =>
                      j === i ? null : (
                        <button key={o.house} type="button" onClick={() => enter(j)} style={{ "--house": `var(--ink-${j})` } as CSSProperties}>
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
      <span id="programme" className="castle-mark days" aria-hidden="true" />
      <span id="tracks" className="castle-mark" aria-hidden="true" />
    </section>
      {children}
    </div>
  );
}
