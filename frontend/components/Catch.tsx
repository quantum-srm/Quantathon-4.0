"use client";

import { useEffect, useReducer, useRef, useState, type CSSProperties, type PointerEvent } from "react";

import { ENOUGH, PAIRS, START, play, qubit } from "@/frontend/castle/qubit";

/** How long a settled qubit is shown, and how long one waits at the board before it turns up elsewhere. */
const SETTLED = 1500;
const WAITS = 8000;
const LEFT = ["ArrowLeft", "a", "A"];
const RIGHT = ["ArrowRight", "d", "D"];
const UP = ["ArrowUp", "w", "W"];
const DOWN = ["ArrowDown", "s", "S"];

/**
 * "Catch the qubit". In the 3D scene you take the broom and fly a lap of the field, steering through
 * either of the two places the atom is in; the field draws it all. Or you fly wherever you like. With reduced motion, or in the
 * picture version, nobody flies: you tap either place instead, or press the button on the board.
 * Nothing here holds a scroll: scrolling away at any moment ends the ride.
 */
export function Catch() {
  const [game, move] = useReducer(play, START);
  /** Whether the visitor is standing at the board. Always true without the 3D scene. */
  const [here, setHere] = useState(true);
  const [canFly, setCanFly] = useState(false);
  const [riding, setRiding] = useState(false);
  /** Off the course and going where they please: no game, only the flight. */
  const [roam, setRoam] = useState(false);
  const [missed, setMissed] = useState(false);
  const seen = useRef(here);
  const start = useRef<HTMLButtonElement>(null);
  const away = useRef<HTMLButtonElement>(null);
  const land = useRef<HTMLButtonElement>(null);

  const next = () => move({ do: "next" });
  const measure = () => {
    setMissed(false);
    move({ do: "measure", found: (crypto.getRandomValues(new Uint8Array(1))[0] & 1) as 0 | 1 });
  };

  useEffect(() => {
    qubit.now = game;
  }, [game]);

  useEffect(() => {
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    qubit.show = (playing) => {
      if (playing === seen.current) return;
      seen.current = playing;
      setHere(playing);
      setCanFly(!calm.matches);
      if (!playing) setRiding(false);
    };
    qubit.pass = (through) => {
      if (through) return measure();
      setMissed(true);
      next();
    };
    return () => void Object.assign(qubit, { show: null, pass: null, now: START, riding: false, roam: false, lean: 0, lift: 0 });
  }, []);

  useEffect(() => {
    if (game.is === "won") {
      if (roam) return;
      // One look at the lit ticket from the air, and down again.
      const down = window.setTimeout(() => setRiding(false), 1600);
      return () => window.clearTimeout(down);
    }
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // It moves on by itself only while someone is there to see it, never with reduced motion, and never on the ride.
    if (game.is === "both" && (!here || calm || riding)) return;
    const wait = window.setTimeout(next, game.is === "settled" ? SETTLED : WAITS);
    return () => window.clearTimeout(wait);
  }, [game, here, riding, roam]);

  // The ride: arrow keys or A and D, a mouse anywhere over the page, or a finger on either side. Off the course, up and down count too.
  useEffect(() => {
    if (!riding) return;
    Object.assign(qubit, { riding: true, roam, lean: 0, lift: 0 });
    const held = new Set<number>();
    const rise = new Set<number>();
    land.current?.focus({ preventScroll: true });
    const back = roam ? away.current : start.current;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return setRiding(false);
      const side = LEFT.includes(e.key) ? -1 : RIGHT.includes(e.key) ? 1 : 0;
      const up = !roam ? 0 : UP.includes(e.key) ? 1 : DOWN.includes(e.key) ? -1 : 0;
      if ((!side && !up) || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      const keys = up ? rise : held;
      if (e.type === "keydown") keys.add(up || side);
      else keys.delete(up || side);
      if (roam) {
        // Let go, and it flies level and straight on.
        const sum = (of: Set<number>) => [...of].reduce((a, b) => a + b, 0) * 0.8;
        [qubit.lean, qubit.lift] = [sum(held), sum(rise)];
        return;
      }
      // A side once chosen is kept, so one press is enough.
      if (held.size === 1) qubit.lean = [...held][0];
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKey);
    return () => {
      Object.assign(qubit, { riding: false, lean: 0, lift: 0 });
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKey);
      if (seen.current && document.activeElement === document.body) back?.focus({ preventScroll: true });
    };
  }, [riding, roam]);

  const steer = (e: PointerEvent) => {
    const x = (e.clientX / window.innerWidth) * 2 - 1;
    qubit.lean = Math.max(-1, Math.min(1, x * (e.pointerType === "mouse" ? 1.8 : 3)));
    if (!roam) return;
    const y = 1 - (e.clientY / window.innerHeight) * 2;
    qubit.lift = Math.max(-1, Math.min(1, y * 1.6));
  };
  const won = game.is === "won";
  const pair = game.pair % PAIRS.wide.length;
  const said = won
    ? `0 came up ${game.zeros} times, 1 came up ${ENOUGH - game.zeros}.`
    : game.is === "settled"
      ? `It settled as ${game.found}. Caught ${game.caught} of ${ENOUGH}.`
      : missed
        ? `Missed that one. Caught ${game.caught} of ${ENOUGH}.`
        : `Caught ${game.caught} of ${ENOUGH}.`;
  const tally = (
    <ol className="catch-tally" aria-hidden="true">
      {Array.from({ length: ENOUGH }, (_, i) => (
        <li key={i} data-caught={game.caught > i || undefined} />
      ))}
    </ol>
  );

  return (
    <>
      <div className="catch-air" data-here={here || undefined}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/castle/still-field.webp" alt="" width={1600} height={900} loading="lazy" />
        {riding && (
          <>
            <div className="catch-steer" data-roam={roam || undefined} onPointerMove={steer} onPointerDown={steer} />
            {!roam && game.is === "settled" && <b className="catch-found" aria-hidden="true">{game.found}</b>}
            <div className="catch-ride">
              {!roam && tally}
              <p role="status">{roam ? "The sky is yours." : won ? "Five caught. The golden ticket is alight." : said}</p>
              <p className="catch-how">{roam ? "Point where you want to go, or use the arrow keys" : "Steer with the mouse, a finger or the arrow keys"}</p>
              <button type="button" className="btn ghost" ref={land} onClick={() => setRiding(false)}>
                Land
              </button>
            </div>
          </>
        )}
        {/* The board's button does the same for the keyboard and for screen readers. */}
        {!won &&
          !riding &&
          ([0, 1] as const).map((side) => {
            const [[x, y], [ux, uy]] = [PAIRS.wide[pair][side], PAIRS.upright[pair][side]];
            const found = game.is === "settled" ? game.found === side : null;
            return (
              <button
                key={side}
                type="button"
                className="catch-place"
                tabIndex={-1}
                aria-hidden="true"
                data-found={found ?? undefined}
                style={{ "--x": x, "--y": y, "--ux": ux, "--uy": uy } as CSSProperties}
                onClick={measure}
              >
                <i />
                {found && <b>{side}</b>}
              </button>
            );
          })}
      </div>
      <div className="hung catch" data-at="field">
        <h3>Catch the qubit</h3>
        <p className="hung-over">Just for fun</p>
        <p>
          {won
            ? "Five caught, and the golden ticket is alight."
            : canFly
              ? "It is in two places at once. Fly through either one: it settles as 0 or 1."
              : "It is in two places at once. Tap either one: it settles as 0 or 1."}
        </p>
        {tally}
        <button
          type="button"
          className="btn"
          ref={start}
          aria-disabled={(!canFly && game.is === "settled") || undefined}
          onClick={() => {
            if (won) move({ do: "again" });
            if (canFly) {
              setRoam(false);
              setRiding(true);
            } else if (!won) measure();
          }}
        >
          {won ? "Play again" : canFly ? "Take the broom" : "Catch it"}
        </button>
        {/* Always there, so that the stone is cut tall enough for it before anyone can fly. */}
          <button
            type="button"
            className="btn ghost"
            data-off={!canFly || undefined}
            ref={away}
            onClick={() => {
              setRoam(true);
              setRiding(true);
            }}
          >
            Fly freely
          </button>
        <p className="hung-note" role={riding ? undefined : "status"}>
          {said}
        </p>
      </div>
    </>
  );
}
