/**
 * "Catch the qubit", the small game at the flying field. The rules are here, with no page and no
 * picture in them; `Catch.tsx` is what a visitor plays with and `field/atom.ts` draws the atom.
 */

/** Catches needed to light the ticket. */
export const ENOUGH = 5;

export type Game = {
  /** `both`: in two places at once. `settled`: measured, and found in one of them. */
  is: "both" | "settled" | "won";
  /** Which pair of places it is in, of `PAIRS`. */
  pair: number;
  /** What it settled as. */
  found: 0 | 1 | null;
  caught: number;
  zeros: number;
};

export const START: Game = { is: "both", pair: 0, found: null, caught: 0, zeros: 0 };

/** `next` also moves on from one that got away. */
export type Move = { do: "measure"; found: 0 | 1 } | { do: "next" } | { do: "again" };

export function play(g: Game, move: Move): Game {
  switch (move.do) {
    case "measure":
      // A measured qubit keeps its answer: looking again changes nothing.
      if (g.is !== "both") return g;
      return { ...g, is: "settled", found: move.found, caught: g.caught + 1, zeros: g.zeros + (move.found === 0 ? 1 : 0) };
    case "next":
      if (g.is === "won") return g;
      if (g.caught >= ENOUGH) return { ...g, is: "won" };
      return { ...g, is: "both", found: null, pair: g.pair + 1 };
    case "again":
      return { ...START, pair: g.pair + 1 };
  }
}

/**
 * The places it can be, as shares of the picture from its top left: 0 is always the left of the two.
 * Clear of the board, the menu and the ticket.
 */
type Pair = [[number, number], [number, number]];
export const PAIRS: { wide: Pair[]; upright: Pair[] } = {
  wide: [
    [[0.5, 0.62], [0.84, 0.6]],
    [[0.56, 0.34], [0.9, 0.56]],
    [[0.48, 0.46], [0.74, 0.7]],
    [[0.6, 0.68], [0.91, 0.36]],
    [[0.52, 0.28], [0.8, 0.52]],
  ],
  upright: [
    [[0.24, 0.42], [0.76, 0.38]],
    [[0.2, 0.3], [0.7, 0.44]],
    [[0.3, 0.45], [0.8, 0.26]],
    [[0.22, 0.24], [0.6, 0.4]],
    [[0.4, 0.42], [0.8, 0.45]],
  ],
};

/** What the page and the picture tell each other. */
export const qubit: {
  /** The game as it stands. */
  now: Game;
  /** Whether the visitor is up on the broom, and how far they lean: -1 to the left, 1 to the right. */
  riding: boolean;
  lean: number;
  /** Whether they fly where they like instead of round the course, and how far they pull up: -1 to dive, 1 to climb. */
  roam: boolean;
  lift: number;
  /** Told whether the visitor is where the game is played. Only the 3D scene calls it. */
  show: ((playing: boolean) => void) | null;
  /** Told when the broom has passed a pair of places, and whether it went through one of them. */
  pass: ((through: boolean) => void) | null;
} = { now: START, riding: false, lean: 0, roam: false, lift: 0, show: null, pass: null };
