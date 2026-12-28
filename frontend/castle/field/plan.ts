import { OVAL } from "../headland";

/** The measurements of the stadium. Change a size, a height or a place here, and everything built on it follows. */

/** Where the hoops stand, how wide each is, how high its middle is over the turf, and which way it is turned. */
export const RINGS = [
  { x: -38, z: -5, tall: 7.6, up: 15, ry: 0.95 },
  { x: -23, z: -17, tall: 8.4, up: 21, ry: 0.5 },
  { x: 2, z: -22, tall: 9.4, up: 13.5, ry: -0.12 },
  { x: 25, z: -16, tall: 8.4, up: 22, ry: -0.55 },
  { x: 39, z: -4, tall: 7.6, up: 16, ry: -0.95 },
];

/** A place on the ring that lies `out` metres outside the oval, `a` degrees round it: 0 at the right end, 90 at the gate. */
export function round(a: number, out: number): [x: number, z: number, ry: number] {
  const t = (a * Math.PI) / 180;
  const [x, z] = [Math.cos(t) * (OVAL.x + out), Math.sin(t) * (OVAL.z + out)];
  // Turned to face outwards, square to the ring.
  return [x, z, Math.atan2(Math.cos(t) * (OVAL.z + out), Math.sin(t) * (OVAL.x + out))];
}

/**
 * The towers in order round the ring, from one side of the gate to the other, four to a house. They
 * climb to the two ends and drop away in the middle, where the castle stands behind them.
 * `half` is half a tower's width, `sides` how many its roof has, `lean` how far the years have tipped it.
 */
export const TOWERS = [
  { a: 118, tall: 38, half: 2.5, sides: 4, lean: 0.012 }, { a: 137, tall: 47, half: 2.9, sides: 8, lean: -0.008 },
  { a: 156, tall: 41, half: 2.3, sides: 4, lean: 0.015 }, { a: 175, tall: 52, half: 3, sides: 8, lean: -0.006 },
  { a: 194, tall: 43, half: 2.6, sides: 4, lean: 0.01 }, { a: 213, tall: 33, half: 2.4, sides: 8, lean: -0.014 },
  { a: 232, tall: 23, half: 2.7, sides: 4, lean: 0.009 }, { a: 252, tall: 16.5, half: 2.3, sides: 4, lean: -0.01 },
  { a: 288, tall: 15.5, half: 2.6, sides: 4, lean: 0.012 }, { a: 308, tall: 24, half: 2.3, sides: 8, lean: -0.009 },
  { a: 327, tall: 32, half: 2.8, sides: 4, lean: 0.008 }, { a: 346, tall: 45, half: 2.4, sides: 4, lean: -0.012 },
  { a: 365, tall: 50, half: 3, sides: 8, lean: 0.007 }, { a: 384, tall: 42, half: 2.5, sides: 4, lean: -0.015 },
  { a: 403, tall: 48, half: 2.8, sides: 8, lean: 0.009 }, { a: 422, tall: 37, half: 2.4, sides: 4, lean: -0.01 },
].map((t, i) => ({ ...t, house: i >> 2 }));
export type Tower = (typeof TOWERS)[number];
/** How far outside the oval the towers' middles are. */
export const TOWER_OUT = 15.6;
export const houseAt = (a: number) => TOWERS.reduce((best, t) => (Math.abs(t.a - a) < Math.abs(best.a - a) ? t : best)).house;

/** The stands: rows of benches from `first` metres outside the oval, `deep` metres apart. */
export const STAND = { rows: 6, first: 6.2, deep: 1.05, from: TOWERS[0].a - 3, to: TOWERS[TOWERS.length - 1].a + 3, bays: 72 };
/** How much higher each bench is than the one before it: steep at the two ends, low before the castle. */
export function riseAt(a: number): number {
  const k = Math.min(1, Math.max(0, (Math.abs(Math.cos((a * Math.PI) / 180)) - 0.3) / 0.6));
  return 0.74 + 0.8 * k * k * (3 - 2 * k);
}
/** How high the bench `k` is over the turf, and the rail behind the last one. */
export const benchAt = (a: number, k: number) => 1.35 + k * riseAt(a);
export const railAt = (a: number) => benchAt(a, STAND.rows - 1) + 1.7;

/** Fire baskets: two at the gate, on stone piers, and more along the top of the stands. `y` is over the turf. */
export const GATE_PIERS = [[-14.5, 30.5], [15.5, 30.2]] as const;
export const FIRES = [
  ...GATE_PIERS.map(([x, z]) => ({ x, z, y: 3.1 })),
  ...[128, 166, 204, 336, 374, 412].map((a) => {
    const [x, z] = round(a, 12.2);
    return { x, z, y: railAt(a) + 0.9 };
  }),
];
