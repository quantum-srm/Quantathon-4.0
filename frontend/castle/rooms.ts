import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { DOOR, banner, candle, chandelier, drawing, emblem, painting, torch } from "./inside";
import { Mason, archRise, lancet, seeded, type Pt } from "./kit";
import { carpet, type Materials } from "./materials";
import { circuit, instrument, ket, trace } from "./quantum";

/**
 * The four sitting rooms. Each is built from its own door sill: the sill is the origin and the room
 * lies towards -z. Furniture is loaded only when the visitor reaches the hall.
 */

export type Lamp = { at: [number, number, number]; colour: string; power: number; reach: number; flicker?: boolean };
/** A piece of furniture: file, position, turn, scale, and which part of the file if it holds several. */
type Prop = [file: string, x: number, y: number, z: number, ry?: number, scale?: number, part?: string];
export type Room = {
  group: T.Group;
  lamps: Lamp[];
  /** Where you stand and what you look at. */
  eye: [number, number, number];
  look: [number, number, number];
  exposure: number;
  furnish(): Promise<void>;
  live(time: number): void;
};

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

/** A many-sided room: `work` runs once per wall in a frame facing inward, wall 0 being the door's. */
export function around(m: Mason, sides: number, r: number, work: (i: number, w: number) => void) {
  const w = 2 * r * Math.tan(Math.PI / sides);
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2;
    m.at(Math.sin(a) * r, 0, -r + Math.cos(a) * r, a + Math.PI, () => work(i, w));
  }
}

const rect = (w: number, h: number): Pt[] => [[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]];
const lift = (pts: Pt[], y: number) => pts.map(([a, b]): Pt => [a, b + y]);

/** The inside of the door you came through. */
function doorWall(m: Mason, w: number, h: number, mat: string) {
  m.slab(mat, rect(Math.max(w, 4.6), h), 0.5, 0, 0, -0.5, [lift(lancet(DOOR.wide, DOOR.spring, DOOR.k, 14), 0.002)]);
  m.voussoirs(DOOR.wide, DOOR.spring, DOOR.k, 0.34, 0.14, 0, 0, 0, 8);
}

export function bookcase(m: Mason, w: number, h: number, seed: number, deep = 0.34) {
  const rnd = seeded(seed);
  for (const s of [-1, 1]) m.box("wood", 0.07, h, deep, s * (w / 2 - 0.035), 0, deep / 2);
  m.box("wood", w, h, 0.04, 0, 0, 0.02);
  m.box("wood", w + 0.1, 0.12, deep + 0.08, 0, h, deep / 2);
  m.box("wood", w + 0.18, 0.06, deep + 0.14, 0, h + 0.12, deep / 2);
  m.box("wood", w, 0.14, deep, 0, 0, deep / 2);
  const palette = ["#5d1c17", "#6b3a1c", "#243c2c", "#1f2c4a", "#3b2417", "#7a5a2c", "#40201f", "#8a7b5c", "#2c2a28"].map((c) => new T.Color(c));
  for (let y = 0.14; y + 0.38 < h; y += 0.41) {
    m.box("wood", w - 0.1, 0.035, deep - 0.02, 0, y + 0.375, deep / 2);
    for (let x = -w / 2 + 0.09; x < w / 2 - 0.13; ) {
      if (rnd() < 0.05) { x += 0.05 + rnd() * 0.1; continue; }
      const [t, tall, d] = [0.026 + rnd() * 0.04, 0.22 + rnd() * 0.12, 0.17 + rnd() * 0.07];
      const colour = palette[Math.floor(rnd() * palette.length)].clone().multiplyScalar(0.8 + rnd() * 0.5);
      // Sets stand together in one binding.
      const run = rnd() < 0.2 ? 5 : 1;
      for (let k = 0; k < run && x + t < w / 2 - 0.08; k++) {
        m.tinted("leather", t * 0.94, tall, d, x + t / 2, y, deep - 0.04 - d / 2, colour);
        if (t > 0.04) for (const q of [0.18, 0.78]) m.box("gilt", t * 0.95, 0.007, 0.002, x + t / 2, y + tall * q, deep - 0.039);
        x += t + 0.002;
      }
    }
  }
}

/** A stone fireplace on a wall facing +z. */
function fireplace(m: Mason, w: number, h: number, house: number, stone = "stone") {
  const deep = 0.75;
  const mouth = lancet(w * 0.58, 0.72, 0.62, 10);
  const mantel = 0.72 + archRise(w * 0.58, 0.62) + 0.42;
  m.slab(stone, rect(w, mantel), deep, 0, 0, 0, [lift(mouth, 0.06)]);
  m.voussoirs(w * 0.58, 0.74, 0.62, 0.2, 0.07, 0, 0.06, deep, 7);
  m.box("rubble", w * 0.7, mantel, 0.05, 0, 0, 0.03);
  m.box("trim", w + 0.36, 0.09, deep + 0.3, 0, mantel, deep / 2 + 0.06);
  m.box("trim", w + 0.2, 0.1, deep + 0.18, 0, mantel - 0.1, deep / 2 + 0.03);
  m.box(stone, w * 0.86, h - mantel, deep * 0.72, 0, mantel + 0.09, deep * 0.36);
  m.box("trim", w * 1.05, 0.08, 0.7, 0, 0, deep + 0.35);
  // Grate, logs and fire.
  for (let i = 0; i < 7; i++) m.beam("iron", [(-0.4 + i * 0.13) * w * 0.5, 0.12, 0.5], [(-0.4 + i * 0.13) * w * 0.5, 0.36, 0.56], 0.022);
  m.beam("iron", [-w * 0.24, 0.3, 0.55], [w * 0.24, 0.3, 0.55], 0.03);
  for (const [a, b, y] of [[-0.42, 0.36, 0.17], [-0.3, 0.42, 0.2], [-0.36, 0.28, 0.32]] as const) m.beam("wood", [a * w * 0.5, y, 0.28 + y * 0.3], [b * w * 0.5, y + 0.05, 0.4], 0.11);
  for (const [z, s, x] of [[0.3, 1, 0], [0.4, 0.75, -0.14], [0.46, 0.66, 0.16]] as const) {
    const g = new T.PlaneGeometry(w * 0.52 * s, 0.95 * s);
    m.add("fire", g, x * w * 0.5, 0.18 + 0.47 * s, z);
  }
  emblem(m, house, 0.3, 0, mantel - 0.22, deep + 0.01);
  return mantel + 0.09;
}

/** An open book lying at (x, y, z). */
function openBook(m: Mason, x: number, y: number, z: number, ry: number) {
  m.at(x, y, z, ry, () => {
    m.tinted("leather", 0.46, 0.015, 0.31, 0, 0, 0, new T.Color("#4a1f16"));
    for (const s of [-1, 1]) m.box("wax", 0.2, 0.022, 0.28, s * 0.105, 0.015, 0);
  });
}

function beamsCeiling(m: Mason, sides: number, r: number, h: number) {
  const g = new T.CircleGeometry(r * 1.05, sides).rotateX(Math.PI / 2);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * r * 2, uv.getY(i) * r * 2);
  m.add("wood", g, 0, h, -r);
  for (let i = 0; i < sides; i++) {
    const a = ((i + 0.5) / sides) * Math.PI * 2;
    m.beam("wood", [Math.sin(a) * 0.5, h - 0.14, -r + Math.cos(a) * 0.5], [Math.sin(a) * r, h - 0.14, -r + Math.cos(a) * r], 0.2, 0.26);
    m.beam("wood", [Math.sin(a) * r * 0.99, h - 1.2, -r + Math.cos(a) * r * 0.99], [Math.sin(a) * r * 0.8, h - 0.24, -r + Math.cos(a) * r * 0.8], 0.15, 0.16);
  }
  m.lathe("wood", [[0.02, -0.5], [0.4, -0.42], [0.62, -0.1], [0.62, 0]], 16, 0, h, -r);
}

type Build = { /** Where the house's quantum instrument hangs, and how big. */ shows: [number, number, number, number]; props: Prop[]; lamps: Lamp[]; eye: Room["eye"]; look: Room["look"]; exposure: number; rug: { round: boolean; size: number; at: [number, number]; field: string; border: string; turn?: number }[] };

/** Compass: a round tower room in red, a big fire and deep chairs, a compass on the table. */
function compassRoom(m: Mason): Build {
  const [n, r, h] = [12, 6.6, 5.2];
  around(m, n, r, (i, w) => {
    if (i === 0) return doorWall(m, w, h, "stone");
    const lit = i === 4 || i === 8;
    const open = lift(lancet(1.5, 1.5, 0.9, 8), 1.15);
    m.slab("stone", rect(w + 0.3, h), 0.6, 0, 0, -0.6, lit ? [open] : []);
    if (lit) {
      m.tracery(1.5, 1.5 + archRise(1.5, 0.9), 2, 0, 1.15, -0.4, 0.8, "night");
      for (const s of [-1, 1]) {
        const g = new T.PlaneGeometry(0.62, 3.3, 14, 1);
        const p = g.attributes.position;
        for (let q = 0; q < p.count; q++) p.setZ(q, Math.sin(p.getX(q) * 48) * 0.05);
        g.computeVertexNormals();
        m.add("cloth0", g, s * 1.12, 1.98, 0.14);
      }
      m.beam("gilt", [-1.6, 3.68, 0.16], [1.6, 3.68, 0.16], 0.05);
      m.box("wood", w * 0.92, 0.42, 0.5, 0, 0, 0.25);
      m.box("cloth0", w * 0.88, 0.12, 0.46, 0, 0.42, 0.25);
      return;
    }
    m.box("paper0", w, 2.4, 0.03, 0, 1.1, 0.015);
    m.box("wood", w, 1.1, 0.06, 0, 0, 0.03);
    for (let q = 0; q < 4; q++) m.frame(w / 4 - 0.22, 0.72, 0.06, -w / 2 + (w / 4) * (q + 0.5), 0.58, 0.06, "wood");
    m.box("wood", w, 0.08, 0.15, 0, 1.08, 0.075);
    m.box("wood", w, 0.1, 0.12, 0, 3.5, 0.06);
    circuit(m, "wire0", -w / 2, w / 2, 4.1, 0.34, 0.2, [[0.2, "H"], [0.45, "cx"], [0.7, "X", 1], [0.85, "T"]], 0.02);
    if (i === 6) {
      const top = fireplace(m, 2.7, h, 0);
      drawing(m, 0, 1.15, 1.45, 0, top + 1.05, 0.56);
      for (const x of [-1.05, -0.8, 0.86, 1.1]) candle(m, x, top, 0.52, 0.2 + Math.abs(x) * 0.08);
    } else if (i === 5 || i === 7) {
      banner(m, 0, 0.95, 2.5, i === 5 ? -0.9 : 0.9, 4.3, 0.04);
      painting(m, 0.8, 1.0, i === 5 ? 0.55 : -0.55, 2.4, 0.05);
      torch(m, i === 5 ? 1.25 : -1.25, 2.05, 0.04);
    } else if (i === 3 || i === 9) bookcase(m, 2.5, 3.1, 300 + i);
    else {
      drawing(m, i, 1, 1.25, -0.75, 2.35, 0.05);
      painting(m, 1.2, 0.8, 0.7, 2.5, 0.05);
      painting(m, 0.5, 0.62, 0.7, 1.65, 0.05);
    }
  });
  m.box("wood", 15, 0.2, 15, 0, -0.2, -r);
  beamsCeiling(m, n, r, h);
  m.at(0, 3.35, -r + 0.4, 0, () => chandelier(m, 0.85, 10, 0.1));
  const top = 0.52;
  candle(m, 0.5, top, -7.62, 0.2, 0.03);
  openBook(m, -0.36, top, -7.05, 0.35);
  // A chart under the compass.
  m.box("wax", 0.95, 0.006, 0.66, 0.05, top, -7.2, 0.12);
  return {
    shows: [0, 1.42, -7.2, 1],
    props: [
      ["gothic_coffee_table", 0, 0, -7.2, 0, 0.92], ["seadogs_compass", 0.12, top + 0.01, -7.12, 0.5, 2.6],
      ["sofa_02", -2.15, 0, -7.5, Math.PI / 2, 1.1], ["gallinera_chair", 2.0, 0, -6.4, -1.9, 1.05], ["gallinera_chair", 1.85, 0, -8.6, -1.2, 1.05],
      ["horse_statue_01", 3.0, 0.42, -10.65, -0.7, 1.4], ["book_encyclopedia_set_01", 0.45, top, -6.88, 0.9, 0.9],
      ["brass_candleholders", 1.25, 1.62, -12.72, 0, 1, "brass_candleholder_01"], ["round_wooden_table_01", -4.3, 0, -4.9, 0, 0.8],
    ],
    lamps: [
      { at: [0, 0.9, -11.7], colour: "#ff7a2c", power: 34, reach: 11, flicker: true }, { at: [0, 3.4, -6.2], colour: "#ffbe7d", power: 34, reach: 12 },
      { at: [-3.4, 2.4, -11.2], colour: "#ffa75a", power: 12, reach: 7, flicker: true }, { at: [3.4, 2.4, -11.2], colour: "#ffa75a", power: 12, reach: 7, flicker: true },
      { at: [-5.1, 2.6, -9.2], colour: "#5f86e0", power: 9, reach: 6 }, { at: [5.1, 2.6, -9.2], colour: "#5f86e0", power: 9, reach: 6 },
      { at: [0.4, 1.0, -7.4], colour: "#ffb566", power: 2.4, reach: 4, flicker: true },
    ],
    eye: [0.5, 1.75, -2.5], look: [-0.1, 1.55, -9], exposure: 1.15,
    rug: [{ round: true, size: 6.6, at: [0, -7.3], field: "#6d1420", border: "#2a1512" }],
  };
}

/** Book: a tall blue round library under a painted night sky. */
function bookRoom(m: Mason): Build {
  const [n, r, h] = [12, 7.2, 6.2];
  const w = 2 * r * Math.tan(Math.PI / n);
  around(m, n, r, (i) => {
    if (i === 0) return doorWall(m, w, h, "trim");
    const lit = i === 5 || i === 7 || i === 3 || i === 9;
    const open = lift(lancet(2.0, 2.9, 0.75, 10), 1.1);
    m.slab("trim", rect(w + 0.3, h), 0.7, 0, 0, -0.7, lit ? [open] : []);
    m.box("trim", w, 0.3, 0.12, 0, 0, 0.06);
    m.box("trim", w + 0.1, 0.22, 0.3, 0, h - 0.2, 0.13);
    m.box("gilt", w + 0.1, 0.05, 0.34, 0, h - 0.26, 0.15);
    circuit(m, "wire1", -w / 2, w / 2, h - 0.62, 0.3, 0.19, [[0.2, "Y"], [0.4, "cx"], [0.6, "Y", 1], [0.8, "cx", 1]], 0.02);
    if (lit) {
      m.tracery(2.0, 2.9 + archRise(2, 0.75), 2, 0, 1.1, -0.5, 1, "night");
      for (const s of [-1, 1]) {
        const g = new T.PlaneGeometry(0.66, 4.6, 16, 1);
        const p = g.attributes.position;
        for (let q = 0; q < p.count; q++) p.setZ(q, Math.sin(p.getX(q) * 44) * 0.055);
        g.computeVertexNormals();
        m.add("cloth1", g, s * 1.42, 2.75, 0.16);
      }
      m.beam("gilt", [-1.85, 5.1, 0.18], [1.85, 5.1, 0.18], 0.06);
      m.box("wood", w * 0.7, 0.45, 0.5, 0, 0, 0.3);
      m.box("cloth1", w * 0.67, 0.1, 0.48, 0, 0.45, 0.3);
    } else if (i === 6) {
      // A niche between two tall cases, with a bust on a pillar.
      for (const s of [-1, 1]) m.at(s * 1.32, 0, 0.02, 0, () => bookcase(m, 1.15, 4.3, 410 + s));
      m.slab("trim", lift(lancet(1.5, 2.9, 0.8, 10), 0), 0.12, 0, 0, 0, [lift(lancet(1.24, 2.9, 0.8, 10), 0.03)]);
      m.glaze(lancet(1.24, 2.9, 0.8, 10), 0, 0, 0.02, 0.012, "night");
      m.lathe("trim", [[0.4, 0], [0.4, 0.14], [0.3, 0.2], [0.26, 0.3], [0.24, 1.08], [0.32, 1.16], [0.36, 1.2], [0.36, 1.27], [0.01, 1.27]], 24, 0, 0, 0.52);
      emblem(m, 1, 0.75, 0, 4.85, 0.06);
      for (const s of [-1, 1]) torch(m, s * 0.68, 3.1, 0.12);
    } else {
      bookcase(m, w * 0.86, 4.5, 400 + i);
      if (i === 4 || i === 8) banner(m, 1, 0.8, 1.4, 0, 6.0, 0.4);
    }
  });
  const floor = new T.CircleGeometry(r * 1.06, 48).rotateX(-Math.PI / 2);
  const uv = floor.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * r * 2, uv.getY(i) * r * 2);
  m.add("floor", floor, 0, 0, -r);
  // The dome: ribs, and gilt stars on blue.
  const R = r * 1.04;
  const dome = (a: number, b: number, q = 1): [number, number, number] => [Math.cos(b) * Math.sin(a) * R * q, h + Math.sin(b) * R * 0.52 * q, -r + Math.cos(b) * Math.cos(a) * R * q];
  const shell = new T.SphereGeometry(R, 48, 16, 0, Math.PI * 2, 0, Math.PI / 2).scale(-1, 0.52, 1);
  m.add("cloth1", shell, 0, h, -r);
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * Math.PI * 2;
    for (let q = 0; q < 12; q++) m.beam("trim", dome(a, (q / 12) * 1.5, 0.99), dome(a, ((q + 1) / 12) * 1.5, 0.99), 0.16, 0.16);
  }
  m.lathe("gilt", [[0.02, -0.4], [0.3, -0.3], [0.55, -0.05], [0.6, 0.1]], 24, 0, h + R * 0.52, -r);
  const rnd = seeded(21);
  for (let i = 0; i < 240; i++) {
    const [a, b] = [rnd() * 6.283, 0.05 + rnd() * 1.2];
    const p = dome(a, b, 0.985);
    m.add("flame", new T.OctahedronGeometry(0.012 + rnd() ** 4 * 0.03), ...p);
  }
  // Some of the stars are joined up, as a net is.
  const knots = Array.from({ length: 34 }, (_, i) => dome(i * 2.399, 0.35 + ((i * 0.618) % 1) * 0.95, 0.975));
  knots.forEach((p, i) => knots.slice(i + 1).forEach((q) => { if (Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < 2.5) m.beam("shell1", p, q, 0.014); }));
  for (const p of knots) m.add("glow1", new T.SphereGeometry(0.045, 10, 8), ...p);
  m.at(0, 4.5, -r, 0, () => chandelier(m, 1.05, 12, 4));
  const top = 0.8;
  openBook(m, 0.24, top, -7.05, -0.4);
  candle(m, -0.38, top, -7.5, 0.2, 0.03);
  return {
    shows: [0, 1.72, -7.3, 1],
    props: [
      ["round_wooden_table_01", 0, 0, -7.3, 0, 0.79], ["marble_bust_01", 0, 1.27, -13.86, 0, 1.4], ["book_encyclopedia_set_01", -0.3, top, -7.12, 0.5, 1],
      ["gallinera_chair", -1.55, 0, -7.0, 1.7, 1.05], ["gallinera_chair", 1.5, 0, -7.7, -1.4, 1.05], ["sofa_02", 3.6, 0, -9.7, -0.9, 1.1],
      ["potted_plant_02", -3.1, 0, -12.1, 0, 1], ["potted_plant_02", 3.2, 0, -12.3, 2, 1], ["chess_set", -4.35, 0.395, -9.1, 1.0, 0.8], ["gothic_coffee_table", -4.35, 0, -9.1, 1.0, 0.7],
    ],
    lamps: [
      { at: [0, 4.3, -7.2], colour: "#ffd3a0", power: 70, reach: 16 }, { at: [0, 3.2, -13.0], colour: "#ffb46a", power: 16, reach: 8, flicker: true },
      { at: [-3.6, 3.2, -12.2], colour: "#7fa6ff", power: 20, reach: 9 }, { at: [3.6, 3.2, -12.2], colour: "#7fa6ff", power: 20, reach: 9 },
      { at: [-6.1, 3, -7.2], colour: "#7fa6ff", power: 16, reach: 8 }, { at: [6.1, 3, -7.2], colour: "#7fa6ff", power: 16, reach: 8 },
      { at: [-0.3, 1.3, -7.3], colour: "#ffb566", power: 2.4, reach: 4, flicker: true }, { at: [0, 7.6, -7.2], colour: "#8fb0ff", power: 34, reach: 12 },
    ],
    eye: [0.6, 1.8, -2.4], look: [0, 2.35, -10], exposure: 1.1,
    rug: [{ round: true, size: 5.6, at: [0, -7.3], field: "#1d3a78", border: "#101a36" }],
  };
}

/** Vault: long, low and rib-vaulted, under the lake, with green water in the windows. */
function vaultRoom(m: Mason): Build {
  const [w, long, spring, k] = [8.6, 13.5, 2.1, 0.62];
  const rise = archRise(w, k);
  const front = (z: number, ry: number, holes: Pt[][]) => m.at(0, 0, z, ry, () => m.slab("rubble", rect(w + 0.8, spring + rise + 0.6), 0.7, 0, 0, -0.7, holes));
  m.at(0, 0, 0, Math.PI, () => doorWall(m, w + 0.8, spring + rise + 0.6, "rubble"));
  m.vault("rubble", w, spring, k, 0, -long, 12);
  m.box("floor", w, 0.3, long, 0, -0.3, -long / 2);
  const bays = 4;
  const bay = long / bays;
  const height = (x: number) => {
    const R = w * k;
    return spring + Math.sqrt(Math.max(0, R * R - (Math.abs(x) + R - w / 2) ** 2));
  };
  for (let i = 0; i <= bays; i++) {
    const z = -i * bay;
    m.slab("trim", lancet(w + 0.1, spring, k, 16), 0.42, 0, 0, z - 0.21, [lancet(w - 0.55, spring, k, 16).map(([a, b]): Pt => [a, Math.max(b, 0.005)])]);
    for (const s of [-1, 1]) m.lathe("trim", [[0.36, 0], [0.36, 0.25], [0.24, 0.4], [0.2, 0.5], [0.2, spring - 0.4], [0.36, spring - 0.05], [0.36, spring + 0.05]], 14, s * (w / 2 - 0.25), 0, z);
    if (i === bays) break;
    for (const s of [-1, 1]) {
      let last: number[] | null = null;
      for (let q = 0; q <= 20; q++) {
        const x = -w / 2 + (w * q) / 20;
        const here = [x, height(x) - 0.06, z - bay / 2 + ((s * bay) / w) * x];
        if (last) m.beam("trim", last, here, 0.2, 0.22);
        last = here;
      }
    }
    m.lathe("gilt", [[0.02, -0.2], [0.22, -0.12], [0.3, 0], [0.24, 0.1]], 12, 0, height(0) - 0.14, z - bay / 2);
    for (const s of [-1, 1])
      m.at((s * w) / 2, 0, z - bay / 2, (-s * Math.PI) / 2, () => {
        // Low windows onto the water.
        const o = lift(lancet(1.5, 0.4, 0.62, 8), 0.72);
        const deep = i !== 0;
        m.slab("rubble", rect(bay, spring + 0.05), 0.6, 0, 0, -0.6, deep ? [o] : []);
        if (deep) {
          m.voussoirs(1.5, 0.4, 0.62, 0.2, 0.06, 0, 0.72, 0, 6);
          m.glaze(lancet(1.5, 0.4, 0.62, 8), 0, 0.72, -0.45, 0.9, "deep");
          for (const x of [-0.25, 0.25]) m.box("iron", 0.04, 1.2, 0.05, x, 0.72, -0.38);
          m.box("iron", 1.5, 0.04, 0.05, 0, 1.15, -0.38);
        } else bookcase(m, 2, 1.9, 500 + s);
      });
    // Lamps of green glass on chains.
    for (const s of [-1, 1]) {
      const x = s * 1.9;
      const y = 2.55;
      m.beam("iron", [x, y + 0.42, z - bay / 2], [x, height(x) - 0.1, z - bay / 2], 0.02);
      m.faceted("iron", [[0.2, 0], [0.03, 0.2], [0.02, 0.3]], 8, x, y + 0.2, z - bay / 2);
      m.at(x, y - 0.2, z - bay / 2, 0, () => { for (let q = 0; q < 8; q++) m.at(0, 0, 0, (q / 8) * 6.2832, () => { m.glaze(rect(0.13, 0.4), 0, 0, 0.16, 2.6, "deep"); m.box("iron", 0.02, 0.4, 0.02, 0.066, 0, 0.16); }); });
      m.lathe("iron", [[0.02, -0.12], [0.12, -0.03], [0.19, 0]], 8, x, y - 0.2, z - bay / 2);
    }
  }
  front(-long, 0, []);
  // A key being shared: single photons cross the room between two filters.
  for (const s of [-1, 1]) m.at(s * 3.2, 0, -7, 0, () => {
    m.lathe("trim", [[0.3, 0], [0.3, 0.12], [0.16, 0.24], [0.14, 1.2], [0.26, 1.36], [0.26, 1.42], [0.01, 1.42]], 16);
    m.add("gold", new T.TorusGeometry(0.2, 0.028, 8, 32).rotateY(Math.PI / 2), 0, 1.66, 0);
    for (let i = -3; i <= 3; i++) m.beam("gold", [0, 1.66 - Math.sqrt(0.034 - (i * 0.05) ** 2), i * 0.05], [0, 1.66 + Math.sqrt(0.034 - (i * 0.05) ** 2), i * 0.05], 0.008);
  });
  m.at(0, 1.66, -7, 0, () => trace(m, "wire2", [[-3.2, 0], [3.2, 0]], 0.022));
  m.at(0, 0, -long, 0, () => {
    const top = fireplace(m, 2.9, 3.4, 2, "rubble");
    drawing(m, 5, 1.0, 1.25, 0, top + 0.85, 0.56);
    for (const x of [-1.15, -0.9, 0.9, 1.18]) candle(m, x, top, 0.5, 0.18 + (x * 7 % 1) * 0.06);
    for (const s of [-1, 1]) {
      m.tracery(1.1, 2.5, 2, s * 2.5, 0.8, 0.02, 1, "deep");
      banner(m, 2, 0.62, 1.7, s * 3.55, 2.95, 0.03);
    }
  });
  const top = 0.52;
  candle(m, -0.4, top, -9.0, 0.26, 0.032);
  candle(m, -0.28, top, -8.9, 0.16, 0.032);
  return {
    shows: [0, 1.62, -8.9, 1.15],
    props: [
      ["sofa_02", -2.05, 0, -8.9, Math.PI / 2, 1.15], ["sofa_02", 2.05, 0, -8.9, -Math.PI / 2, 1.15], ["gothic_coffee_table", 0, 0, -8.9, 0, 0.92],
      ["treasure_chest", 2.5, 0, -5.2, -0.75, 1.05], ["brass_goblets", 0.3, top, -8.75, 0.4, 1], ["gallinera_chair", -2.3, 0, -5.6, 1.1, 1.05],
      ["gothic_statue", 3.2, 0, -12.6, -0.5, 0.9], ["vintage_wooden_drawer_01", -3.65, 0, -11.9, Math.PI / 2, 1], ["wooden_lantern_01", -3.6, 1.09, -11.9, 0.4, 0.9], ["chess_set", 0.1, top, -9.25, 0.1, 0.62],
    ],
    lamps: [
      { at: [0, 0.9, -12.2], colour: "#ff8a3c", power: 34, reach: 10, flicker: true }, { at: [0, 2.7, -9], colour: "#7dffc0", power: 13, reach: 9 }, { at: [0, 2.7, -4.6], colour: "#7dffc0", power: 13, reach: 9 },
      { at: [-3.4, 1.7, -8.4], colour: "#36e39a", power: 9, reach: 6 }, { at: [3.4, 1.7, -8.4], colour: "#36e39a", power: 9, reach: 6 },
      { at: [-0.3, 1.0, -8.8], colour: "#ffb566", power: 4, reach: 5, flicker: true }, { at: [2.4, 2.2, -12.4], colour: "#36e39a", power: 7, reach: 5 }, { at: [-2.4, 2.2, -12.4], colour: "#36e39a", power: 7, reach: 5 },
    ],
    eye: [0.5, 1.7, -2.4], look: [0, 1.5, -10], exposure: 1.35,
    rug: [{ round: false, size: 5.4, at: [0, -8.9], field: "#14523a", border: "#0b2219", turn: Math.PI / 2 }],
  };
}

/** Hour: low, round and warm, timber and plaster, round windows, plants, and clocks everywhere. */
function hourRoom(m: Mason): Build {
  const [n, r, h] = [12, 6.3, 2.75];
  const circle = (q: number, y: number, c = 26): Pt[] => Array.from({ length: c }, (_, i): Pt => [Math.cos((i / c) * 6.2832) * q, y + Math.sin((i / c) * 6.2832) * q]);
  around(m, n, r, (i, w) => {
    m.box("wood", 0.26, h + 0.9, 0.26, -w / 2, 0, 0.02, 0.26);
    if (i === 0) return doorWall(m, w, 6, "plaster");
    const lit = i === 4 || i === 8 || i === 2 || i === 10;
    m.slab("plaster", rect(w + 0.3, h + 0.9), 0.55, 0, 0, -0.55, lit ? [circle(0.78, 1.75)] : []);
    m.box("wood", w, 0.85, 0.05, 0, 0, 0.025);
    for (let q = 0; q < 6; q++) m.box("wood", 0.05, 0.78, 0.04, -w / 2 + (w / 6) * (q + 0.5), 0, 0.06);
    m.box("wood", w, 0.07, 0.14, 0, 0.85, 0.07);
    m.box("wood", w + 0.1, 0.26, 0.24, 0, h - 0.1, 0.1);
    ket(m, "wire3", ["0", "1", "psi"][i % 3], 0.17, -w * 0.25, h + 0.03, 0.225);
    ket(m, "wire3", ["psi", "0", "1"][i % 3], 0.17, w * 0.25, h + 0.03, 0.225);
    if (lit) {
      m.glaze(circle(0.78, 1.75), 0, 0, -0.4, 0.8, "night");
      m.add("wood", new T.TorusGeometry(0.84, 0.09, 8, 36), 0, 1.75, 0.02);
      m.box("wood", 0.06, 1.56, 0.08, 0, 0.97, -0.34);
      m.box("wood", 1.56, 0.06, 0.08, 0, 1.72, -0.34);
      m.box("wood", 1.9, 0.06, 0.36, 0, 0.87, 0.16);
    } else if (i === 6) {
      const top = fireplace(m, 2.5, h + 0.6, 3, "stone");
      for (const x of [-1, 0.98]) candle(m, x, top, 0.5, 0.22);
      drawing(m, 6, 0.72, 0.9, 0, top + 0.82, 0.55);
    } else if (i === 5 || i === 7) {
      bookcase(m, 1.5, 2.2, 600 + i);
      banner(m, 3, 0.6, 1.5, i === 5 ? 1.2 : -1.2, 2.6, 0.04);
    } else {
      // A wall of old clocks, all telling a different time.
      const rnd = seeded(70 + i);
      for (const [x, y, q] of [[-0.9, 1.95, 0.32], [-0.15, 2.15, 0.22], [0.5, 1.75, 0.38], [1.12, 2.2, 0.2], [-0.3, 1.5, 0.2], [1.2, 1.45, 0.17]]) {
        m.add("wood", new T.TorusGeometry(q * 1.08, q * 0.13, 8, 28), x, y, 0.08);
        m.add("wax", new T.CircleGeometry(q, 26), x, y, 0.06);
        for (let t = 0; t < 12; t++) m.with(new T.Matrix4().makeRotationZ((t * Math.PI) / 6).setPosition(x, y, 0.066), () => m.box("dark", q * 0.05, q * 0.14, 0.004, 0, q * 0.78, 0));
        for (const [l, t] of [[0.5, 0.07], [0.74, 0.045]]) m.with(new T.Matrix4().makeRotationZ(rnd() * 6.28).setPosition(x, y, 0.074), () => m.box("dark", q * t, q * l, 0.006, 0, 0, 0));
      }
    }
  });
  const floor = new T.CircleGeometry(r * 1.06, 48).rotateX(-Math.PI / 2);
  const uv = floor.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * r * 2, uv.getY(i) * r * 2);
  m.add("parquet", floor, 0, 0, -r);
  // A shallow timbered dome, like the inside of a barrel.
  const rib = (a: number, t: number): [number, number, number] => { const q = Math.cos(t * 1.45) * r; return [Math.sin(a) * q, h + 0.1 + Math.sin(t * 1.45) * 1.55, -r + Math.cos(a) * q]; };
  const lid = new T.SphereGeometry(r * 1.04, 36, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(-1, 0.27, 1);
  const lay = lid.attributes;
  for (let i = 0; i < lay.uv.count; i++) {
    lay.uv.setXY(i, lay.position.getX(i), lay.position.getZ(i));
    lay.normal.setXYZ(i, -lay.normal.getX(i), -lay.normal.getY(i), -lay.normal.getZ(i));
  }
  m.add("wood", lid, 0, h + 0.12, -r);
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * Math.PI * 2;
    for (let q = 0; q < 8; q++) m.beam("wood", rib(a, q / 8), rib(a, (q + 1) / 8), 0.17, 0.2);
  }
  m.lathe("wood", [[0.02, -0.3], [0.5, -0.24], [0.85, 0], [0.85, 0.1]], 20, 0, h + 1.6, -r);
  // Plants hanging from the ribs.
  const rnd = seeded(33);
  for (let i = 0; i < 7; i++) {
    const a = ((i + 0.5) / n) * Math.PI * 2 + 1.6;
    const [x, y, z] = rib(a, 0.42);
    m.beam("iron", [x, y, z], [x, y - 0.62, z], 0.012);
    m.lathe("gilt", [[0.02, -0.16], [0.15, -0.1], [0.19, 0.04], [0.17, 0.05]], 12, x, y - 0.72, z);
    for (let q = 0; q < 26; q++) {
      const [t, l] = [rnd() * 6.28, 0.18 + rnd() * 0.35];
      const colour = new T.Color(0.12 + rnd() * 0.1, 0.26 + rnd() * 0.16, 0.07);
      const tip: [number, number, number] = [x + Math.cos(t) * (0.12 + l * 0.5), y - 0.68 - l * rnd() * 1.4, z + Math.sin(t) * (0.12 + l * 0.5)];
      for (const [px, py, pz] of [tip, [(x + tip[0]) / 2, y - 0.66 - rnd() * 0.12, (z + tip[2]) / 2], [(x + tip[0] * 3) / 4, (y - 0.68 + tip[1]) / 2, (z + tip[2] * 3) / 4]]) {
        const g = new T.ShapeGeometry(new T.Shape([[0, 0.02], [0.028, -0.02], [0.022, -0.06], [0, -0.115], [-0.022, -0.06], [-0.028, -0.02]].map(([a, b]) => new T.Vector2(a, b))));
        g.setAttribute("color", new T.Float32BufferAttribute(Array.from({ length: 6 }, () => colour.toArray()).flat(), 3));
        g.rotateX(-0.5 + rnd() * 0.7).rotateY(rnd() * 6.28);
        m.add("leather", g, px, py, pz);
      }
    }
  }
  m.at(0, 2.75, -r, 0, () => chandelier(m, 0.72, 9, 0));
  const top = 0.76;
  candle(m, 0.36, top, -7.3, 0.18, 0.03);
  return {
    shows: [0, 1.36, -7, 1.1],
    props: [
      ["sofa_03", -2.3, 0, -7.6, Math.PI / 2 - 0.15, 0.92], ["gallinera_chair", 2.0, 0, -7.0, -1.75, 1.05], ["round_wooden_table_01", 0, 0, -7.0, 0, 0.75],
      ["vintage_pocket_watch", -0.1, top + 0.005, -6.85, 0.3, 2.2], ["mantel_clock_01", 0, 1.62, -12.05, 0, 1], ["vintage_grandfather_clock_01", 3.15, 0, -11.1, -0.65, 1],
      ["fern_02", -3.3, 0, -11.1, 0, 1.1], ["potted_plant_02", 4.4, 0, -9.3, 1, 0.9], ["fern_02", 4.9, 0.9, -8.0, 0, 0.5], ["fern_02", -5.0, 0.9, -7.9, 2, 0.5], ["book_encyclopedia_set_01", -0.25, top, -7.15, -0.4, 0.9],
    ],
    lamps: [
      { at: [0, 0.9, -11.3], colour: "#ff8230", power: 32, reach: 10, flicker: true }, { at: [0, 2.9, -6.3], colour: "#ffc88a", power: 34, reach: 11 },
      { at: [-4.7, 1.9, -8.8], colour: "#7fa0e8", power: 7, reach: 5 }, { at: [4.7, 1.9, -8.8], colour: "#7fa0e8", power: 7, reach: 5 },
      { at: [0.3, 1.1, -6.9], colour: "#ffb566", power: 2.6, reach: 4, flicker: true }, { at: [-3.2, 1.9, -10.6], colour: "#ffb060", power: 7, reach: 5 }, { at: [3, 2.2, -10.4], colour: "#ffb060", power: 7, reach: 5 },
    ],
    eye: [0.5, 1.7, -2.3], look: [0, 1.5, -9], exposure: 1.15,
    rug: [{ round: true, size: 5, at: [0, -7.2], field: "#9c5e16", border: "#3c2410" }],
  };
}

const BUILDERS = [compassRoom, bookRoom, vaultRoom, hourRoom];

export function makeRoom(house: number, materials: Materials, onLoad: () => void): Room {
  const m = new Mason();
  const b = BUILDERS[house](m);
  const group = m.build(materials);
  const own: { dispose(): void }[] = [];
  for (const { round, size, at, field, border, turn } of b.rug) {
    const map = carpet(field, border, round);
    const g = round ? new T.CircleGeometry(size / 2, 64) : new T.PlaneGeometry(size, size * 0.69);
    const mesh = new T.Mesh(g.rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ map, roughness: 0.95 }));
    mesh.position.set(at[0], 0.018, at[1]);
    mesh.rotation.y = turn ?? 0;
    group.add(mesh);
    own.push(map, g, mesh.material);
  }
  const show = instrument(house, materials);
  const [sx, sy, sz, size] = b.shows;
  show.group.position.set(sx, sy, sz);
  show.group.scale.setScalar(size);
  group.add(show.group);
  let asked: Promise<void> | undefined;
  return {
    group,
    lamps: b.lamps,
    eye: b.eye,
    look: b.look,
    exposure: b.exposure,
    live: (time) => { show.live(time); show.group.position.y = sy + Math.sin(time * 0.8) * 0.02; },
    furnish: () =>
      (asked ??= (async () => {
        const files = [...new Set(b.props.map((p) => p[0]))];
        const got = new Map(await Promise.all(files.map(async (f) => [f, await load(f)] as const)));
        for (const [file, x, y, z, ry = 0, scale = 1, part] of b.props) {
          const whole = got.get(file);
          const source = part ? whole?.getObjectByName(part) : whole;
          if (!source) continue;
          const piece = source.clone();
          if (part) piece.position.set(0, 0, 0);
          const holder = new T.Group();
          holder.add(piece);
          holder.position.set(x, y, z);
          holder.rotation.y = ry;
          holder.scale.setScalar(scale);
          group.add(holder);
        }
        onLoad();
      })()),
  };
}

const kept = new Map<string, Promise<T.Object3D | undefined>>();
/** A missing piece of furniture leaves a gap in a room, never a broken page. */
function load(file: string) {
  let p = kept.get(file);
  if (!p) kept.set(file, (p = loader.loadAsync(`/castle/props/${file}.glb`).then((g) => g.scene, () => undefined)));
  return p;
}
