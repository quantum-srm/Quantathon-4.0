import * as T from "three";
import { WATER } from "./day";

/**
 * The lie of the land at the flying field, and where a visitor stands on it. Kept apart from
 * `field/`, which builds what is there, so that none of that is fetched before it is needed.
 * Everything here is in the field's own frame: metres from the middle of the oval, y 0 at the lake.
 */

/** The middle of the oval: an island far out on the lake, more than two hundred metres from the pier. */
export const FIELD = new T.Vector3(-215, WATER, 205);
/** Its turn, so that whoever comes in by the gate faces the castle over the water. */
export const FACING = -0.83;
/** Half the length and breadth of the mown oval, and of the island it lies on. */
export const OVAL = { x: 46, z: 28 };
const LAND = { x: 92, z: 72 };
/** How high the turf is above the lake: the island is a table of rock with cliffs all round. */
export const TURF = 14;
/** The two crags the island runs up into, outside the stadium: middle, reach and height over the turf. Neither stands before the castle. */
export const CRAGS = [
  { x: -108, z: -30, r: 50, tall: 58 },
  { x: 104, z: -58, r: 38, tall: 34 },
];

/** As low over the lake as anything flies. */
export const WATER_EDGE = 0.55;

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const hash = (x: number, y: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
function noise(x: number, y: number) {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [f, g] = [x - i, y - j];
  const [u, v] = [f * f * (3 - 2 * f), g * g * (3 - 2 * g)];
  return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v;
}

/** Sharp ridges, each layer finer than the last and strongest along the crests of the one before. */
function ridged(x: number, y: number, layers: number): number {
  let [sum, amp, keep] = [0, 0.5, 1];
  for (let i = 0; i < layers; i++) {
    const n = (1 - Math.abs(noise(x, y) * 2 - 1)) ** 2;
    sum += n * amp * keep;
    keep = Math.min(1, n * 1.7);
    amp *= 0.5;
    [x, y] = [x * 1.7 + y * 1.1 + 3.1, y * 1.7 - x * 1.1 + 7.7];
  }
  return sum;
}

/** 0 in the middle of the oval, 1 along its edge. */
export const oval = (x: number, z: number) => Math.hypot(x / OVAL.x, z / OVAL.z);

/** Metres outwards from the edge of the oval; negative on it. */
export const beyond = (x: number, z: number) => Math.hypot(x, z) * (1 - 1 / Math.max(0.01, oval(x, z)));

/** Roughly how many metres inland a point is; negative out in the lake. */
export function inland(x: number, z: number): number {
  let land = (1 - Math.hypot(x / LAND.x, z / LAND.z)) * 74;
  for (const c of CRAGS) land = Math.max(land, c.r - Math.hypot(x - c.x, z - c.z));
  return land + (noise(x * 0.035 + 2, z * 0.035) - 0.5) * 9 + (noise(x * 0.09 + 5, z * 0.09) - 0.5) * 7 + (noise(x * 0.31, z * 0.31 + 9) - 0.5) * 2.4;
}

/** The ground's height above the lake. */
export function height(x: number, z: number): number {
  const d = inland(x, z);
  if (d < 0) return Math.max(-9, d * 0.5);
  const wild = smooth(1, 1.12, oval(x, z));
  // The cliff: up from a skirt of fallen rock, by ledges, to the turf. Buttresses stand out and gullies cut in.
  const cut = ridged(x * 0.06 + 9, z * 0.06, 3);
  const t = (d - 1.5 + (cut - 0.35) * 7) / 8.5;
  const step = t * 3.2 + noise(x * 0.12, z * 0.12) * 1.4;
  const ledge = (Math.floor(step) + smooth(0.45, 1, step - Math.floor(step)) - noise(x * 0.12, z * 0.12) * 1.4) / 3.2;
  const cliff = Math.min(1, Math.max(0, t * 0.45 + ledge * 0.55));
  const skirt = 2.6 * smooth(0, 5, d) * ridged(x * 0.16, z * 0.16 + 4, 2) * 1.6;
  let y = Math.max(skirt * (1 - cliff), TURF * cliff);
  // Level turf inside; the rough round it rolls a little.
  y += wild * cliff * smooth(6, 14, d) * ((noise(x * 0.07, z * 0.07) - 0.4) * 1.3 + (noise(x * 0.33 + 3, z * 0.33) - 0.5) * 0.25);
  y += (1 - wild) * (noise(x * 0.12, z * 0.12) - 0.5) * 0.12;
  // Mountains: pushed up out of the same ground, well clear of the towers.
  const clear = smooth(20, 34, beyond(x, z)) * smooth(0, 9, d);
  if (clear > 0)
    for (const c of CRAGS) {
      const q = 1 - Math.hypot(x - c.x, z - c.z) / c.r;
      if (q > 0) y += clear * smooth(0, 0.95, q) * c.tall * (0.3 + 1.0 * ridged(x * 0.03 + c.x, z * 0.03, 6));
    }
  return y;
}

/** How steep the ground is: 0 on the level, 1 at half a right angle. */
export const steep = (x: number, z: number) => Math.hypot(height(x + 0.8, z) - height(x - 0.8, z), height(x, z + 0.8) - height(x, z - 0.8)) / 1.6;

/** Where the golden ticket hangs, and the board that keeps the score. */
export const TICKET = { at: new T.Vector3(9, TURF + 6.9, 15), ry: 0.06, w: 4.8 };
export const BOARD = { x: -6.5, z: 29.2, ry: 0.12, w: 3 };

/** Standing at the ticket, or at the board, on a wide screen or an upright one. `away` is how far off its words can be read. */
export function stand(ticket: boolean, spot: { at: T.Vector3; ry: number; w: number; h: number }, away: number, upright: boolean, aspect: number): { pos: T.Vector3; look: T.Vector3 } {
  const { x, y, z } = spot.at;
  const [sin, cos] = [Math.sin(spot.ry), Math.cos(spot.ry)];
  // Sideways, as a share of the picture's half width, and up, as a share of its half height.
  const half = away * Math.tan((25 * Math.PI) / 180);
  const [aside, up] = ticket ? (upright ? [0, 0.16] : [-0.42 * half * aspect, 0.3 * half]) : upright ? [0, 0.56 * half] : [0.45 * half * aspect, 0.34 * half];
  const eye = ticket ? 0.2 : upright ? 0.9 : 0.75;
  return {
    pos: new T.Vector3(x + sin * away, y + eye, z + cos * away),
    look: new T.Vector3(x + cos * aside, y + up, z - sin * aside),
  };
}

/** A place given in the field's own frame, in the world's. */
const there = (x: number, y: number, z: number) => new T.Vector3(x, y, z).applyAxisAngle(new T.Vector3(0, 1, 0), FACING).add(FIELD);

/**
 * From the end of the pier, up over the open lake, round the outside of the stadium and in by its gate.
 * The eye turns to the stadium early and stays on it, so that the castle comes up behind it at the end.
 */
export function flight(from: { pos: T.Vector3; look: T.Vector3 }, to: { pos: T.Vector3; look: T.Vector3 }, t: number): { pos: T.Vector3; look: T.Vector3 } {
  const [a, b] = [from.pos, to.pos];
  const path = new T.CatmullRomCurve3(
    [
      a,
      // Straight up first, clear of the stonework.
      new T.Vector3(a.x + 0.4, a.y + 6, a.z + 3),
      new T.Vector3(a.x - 14, a.y + 24, a.z + 10),
      there(118, 66, -92),
      there(112, 69, -8),
      there(74, 60, 62),
      there(18, 36, 74),
      b,
    ],
    false,
    "centripetal",
  );
  const pos = path.getPointAt(t * t * (3 - 2 * t));
  const ahead = (p: { pos: T.Vector3; look: T.Vector3 }) => p.look.clone().sub(p.pos).normalize();
  const middle = there(0, TURF + 8, 0).sub(pos).normalize();
  const dir = ahead(from).lerp(middle, smooth(0.1, 0.42, t)).normalize().lerp(ahead(to), smooth(0.68, 1, t)).normalize();
  return { pos, look: pos.clone().addScaledVector(dir, 10) };
}
