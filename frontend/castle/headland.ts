import * as T from "three";
import { WATER } from "./day";

/**
 * The lie of the land at the flying field, and where a visitor stands on it. Kept apart from
 * `field.ts`, which builds what is there, so that none of that is fetched before it is needed.
 * Everything here is in the field's own frame: metres from the middle of the oval, y 0 at the lake.
 */

/** The middle of the oval: an island far out on the lake, more than two hundred metres from the pier. */
export const FIELD = new T.Vector3(-215, WATER, 205);
/** Its turn, so that whoever comes in by the gate faces the castle over the water. */
export const FACING = -0.83;
/** Half the length and breadth of the mown oval, and of the island it lies on. */
export const OVAL = { x: 46, z: 28 };
const LAND = { x: 88, z: 68 };
/** How high the turf is above the lake. */
export const TURF = 1.7;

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

/** 0 in the middle of the oval, 1 along its edge. */
export const oval = (x: number, z: number) => Math.hypot(x / OVAL.x, z / OVAL.z);

/** Metres outwards from the edge of the oval; negative on it. */
export const beyond = (x: number, z: number) => Math.hypot(x, z) * (1 - 1 / Math.max(0.01, oval(x, z)));

/** Roughly how many metres inland a point is; negative out in the lake. */
export function inland(x: number, z: number): number {
  const land = (1 - Math.hypot(x / LAND.x, z / LAND.z)) * 74;
  return land + (noise(x * 0.035 + 2, z * 0.035) - 0.5) * 9 + (noise(x * 0.09 + 5, z * 0.09) - 0.5) * 7 + (noise(x * 0.31, z * 0.31 + 9) - 0.5) * 2.4;
}

/** The ground's height above the lake. */
export function height(x: number, z: number): number {
  const d = inland(x, z);
  if (d < 0) return Math.max(-9, d * 0.32);
  const wild = smooth(1, 1.12, oval(x, z));
  // A low bank at the water, then level turf; the rough round it rolls a little.
  const bank = TURF * smooth(0, 7.5, d);
  const roll = wild * smooth(2, 9, d) * ((noise(x * 0.07, z * 0.07) - 0.4) * 1.3 + (noise(x * 0.33 + 3, z * 0.33) - 0.5) * 0.25);
  return bank + roll + (1 - wild) * (noise(x * 0.12, z * 0.12) - 0.5) * 0.12;
}

/** Where the golden ticket hangs, and the board that keeps the score. */
export const TICKET = { at: new T.Vector3(9, 8.6, 15), ry: 0.06, w: 4.8 };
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
      new T.Vector3(a.x - 14, a.y + 19, a.z + 10),
      there(118, 40, -92),
      there(108, 41, -8),
      there(70, 35, 62),
      there(20, 19, 68),
      b,
    ],
    false,
    "centripetal",
  );
  const pos = path.getPointAt(t * t * (3 - 2 * t));
  const ahead = (p: { pos: T.Vector3; look: T.Vector3 }) => p.look.clone().sub(p.pos).normalize();
  const middle = there(0, 6, 0).sub(pos).normalize();
  const dir = ahead(from).lerp(middle, smooth(0.1, 0.42, t)).normalize().lerp(ahead(to), smooth(0.68, 1, t)).normalize();
  return { pos, look: pos.clone().addScaledVector(dir, 10) };
}
