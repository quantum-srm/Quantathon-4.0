import * as T from "three";
import { Mason, archRise, lancet, rest, seeded, type Pt } from "./kit";
import type { Materials } from "./materials";
import { blochSphere, circuit, cryostat, ket, onFloor, orbits, plate, trace } from "./quantum";

/**
 * Inside the gate. Everything here is in the gate's own frame: the sill is the origin and you walk
 * towards -z, through a vaulted passage and into the staircase hall, where four doors wait.
 */

export const PASSAGE = { from: -2.2, to: -17, wide: 5.6, spring: 3.8 };
export const HALL = { from: -17, to: -46, half: 15, high: 46 };

/** The four house doors, in track order: where each stands and which way it faces. */
export const DOORS = [
  { x: -12.25, z: -42.75, ry: 0.868 },
  { x: -4.75, z: -46, ry: 0 },
  { x: 4.75, z: -46, ry: 0 },
  { x: 12.25, z: -42.75, ry: -0.868 },
] as const;
export const DOOR = { wide: 3.2, spring: 2.7, k: 1 };

/** Where on the sheet of paintings each one is, as [u0, v0, u1, v1, width over height]. */
const PAINTINGS = [
  ...Array.from({ length: 24 }, (_, i) => {
    const [c, r] = [i % 6, Math.floor(i / 6)];
    return [c / 6, 1 - ((r + 1) * 320) / 1536, (c + 1) / 6, 1 - (r * 320) / 1536, 0.8];
  }),
  ...Array.from({ length: 4 }, (_, i) => [i / 4, 0, (i + 1) / 4, 256 / 1536, 1.5]),
];
let next = 0;
let hung = 0;

/** A framed quantum drawing, centred on (x, y). */
export function drawing(m: Mason, which: number, w: number, h: number, x: number, y: number, z: number, mat = "gilt") {
  m.with(new T.Matrix4().makeRotationX(0.035).setPosition(x, y, z + 0.03), () => {
    plate(m, which % 8, w, h, 0, 0, 0.02);
    m.frame(w, h, Math.min(0.2, 0.05 + Math.min(w, h) * 0.075), 0, 0, 0, mat);
  });
}

/** One painting in a gilt or dark frame, centred on (x, y), leaning out from the wall a little. */
export function painting(m: Mason, w: number, h: number, x: number, y: number, z: number, which?: number, mat = "gilt") {
  // About one frame in four holds a drawing from a quantum notebook in place of a face.
  if (which === undefined && w / h < 1.1 && ++hung % 4 === 0) return drawing(m, hung / 4, w, h, x, y, z, mat);
  const wide = w / h > 1.1;
  const i = which ?? (wide ? 24 + (next++ % 4) : (next++ * 7) % 24);
  const [u0, v0, u1, v1, shape] = PAINTINGS[i];
  // Fill the frame, trimming whichever side is too long.
  const [cu, cv] = w / h > shape ? [1, shape / (w / h)] : [w / h / shape, 1];
  const [mu, mv] = [((u1 - u0) * (1 - cu * 0.97)) / 2, ((v1 - v0) * (1 - cv * 0.97)) / 2];
  m.with(new T.Matrix4().makeRotationX(0.035).setPosition(x, y, z + 0.03), () => {
    m.quad("pictures", [-w / 2, -h / 2, 0.02], [w / 2, -h / 2, 0.02], [w / 2, h / 2, 0.02], [-w / 2, h / 2, 0.02], [[u0 + mu, v0 + mv], [u1 - mu, v0 + mv], [u1 - mu, v1 - mv], [u0 + mu, v1 - mv]]);
    m.frame(w, h, Math.min(0.2, 0.05 + Math.min(w, h) * 0.075), 0, 0, 0, mat);
  });
}

/**
 * Hang a wall frame to frame. The wall is cut in two again and again until each piece suits one
 * picture, which gives the crowded, fitted look of an old staircase with no two rows alike.
 */
export function hang(m: Mason, x: number, y: number, w: number, h: number, z: number, rnd: () => number, biggest = 3) {
  const small = 1.05;
  if (w < 0.8 || h < 0.8) return;
  const shape = w / h;
  const big = Math.max(w, h);
  const stop = big < biggest * (0.55 + rnd() * 0.45) && shape > 0.6 && shape < 1.75;
  if (stop || (w < small * 2 && h < small * 2)) {
    const [fw, fh] = [w - 0.42, h - 0.42];
    if (fw < 0.35 || fh < 0.35) return;
    const f = fw / fh;
    const keep = f > 1.1 ? Math.min(f, 1.7) : f > 0.95 ? 0.86 : Math.max(f, 0.68);
    const [pw, ph] = keep < f ? [fh * keep, fh] : [fw, fw / keep];
    painting(m, pw, ph, x + (rnd() - 0.5) * 0.06, y + (rnd() - 0.5) * 0.06, z, undefined, rnd() < 0.24 ? "wood" : "gilt");
    return;
  }
  const t = 0.36 + rnd() * 0.28;
  if (shape > 0.95) {
    hang(m, x - (w * (1 - t)) / 2, y, w * t, h, z, rnd, biggest);
    hang(m, x + (w * t) / 2, y, w * (1 - t), h, z, rnd, biggest);
  } else {
    hang(m, x, y - (h * (1 - t)) / 2, w, h * t, z, rnd, biggest);
    hang(m, x, y + (h * t) / 2, w, h * (1 - t), z, rnd, biggest);
  }
}

/** A row of turned stone or timber balusters under a handrail, from a to b. */
export function balustrade(m: Mason, a: number[], b: number[], mat = "trim", high = 1.05, gap = 0.46) {
  const long = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const n = Math.max(1, Math.round(long / gap));
  const at = (t: number, up: number) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + up, a[2] + (b[2] - a[2]) * t];
  for (let i = 0; i < n; i++) {
    const [x, y, z] = at((i + 0.5) / n, 0);
    m.lathe(mat, [[0.075, 0], [0.075, 0.12], [0.045, 0.2], [0.085, 0.4], [0.04, 0.68], [0.07, high - 0.08], [0.07, high]], 6, x, y, z);
  }
  m.beam(mat, at(0, high + 0.05), at(1, high + 0.05), 0.24, 0.14);
  m.beam(mat, at(0, 0.03), at(1, 0.03), 0.22, 0.1);
}

function newel(m: Mason, x: number, y: number, z: number, mat = "trim") {
  m.box(mat, 0.36, 1.35, 0.36, x, y, z);
  m.box(mat, 0.46, 0.1, 0.46, x, y + 1.35, z);
  m.lathe(mat, [[0.08, 0], [0.19, 0.12], [0.21, 0.24], [0.14, 0.38], [0.01, 0.46]], 10, x, y + 1.45, z);
}

/** A flight of steps from the origin up along +x: `run` long, `rise` high. */
function flight(m: Mason, run: number, rise: number, wide = 2.5) {
  const n = Math.round(rise / 0.2);
  for (let i = 0; i < n; i++) {
    m.box("trim", run / n + 0.05, 0.09, wide - 0.1, (run * (i + 0.5)) / n, (rise * (i + 1)) / n - 0.09, 0);
    m.box("stone", run / n, rise / n + 0.1, wide - 0.3, (run * (i + 0.5)) / n, (rise * i) / n - 0.1, 0);
  }
  for (const s of [-1, 1]) {
    const z = (s * wide) / 2;
    m.slab("stone", [[0, -0.55], [run, rise - 0.55], [run, rise + 0.12], [0, 0.12]], 0.2, 0, 0, z - 0.1);
    m.slab("trim", [[0, -0.7], [run, rise - 0.7], [run, rise - 0.52], [0, -0.52]], 0.34, 0, 0, z - 0.17);
    balustrade(m, [0.2, 0.16, z], [run - 0.2, rise + 0.16, z]);
    newel(m, 0, 0, z);
    newel(m, run, rise, z);
  }
  // The soffit, and the arch ribs that carry it.
  const slope = Math.hypot(run, rise);
  m.quad("stone", [0, -0.6, wide / 2], [0, -0.6, -wide / 2], [run, rise - 0.6, -wide / 2], [run, rise - 0.6, wide / 2], [[0, 0], [wide, 0], [wide, slope], [0, slope]]);
  for (const s of [-1, 0, 1]) m.beam("trim", [0, -0.72, s * wide * 0.36], [run, rise - 0.72, s * wide * 0.36], 0.2, 0.26);
}

/** A candle with its flame, standing on y. */
export function candle(m: Mason, x: number, y: number, z: number, h = 0.3, r = 0.028) {
  m.lathe("wax", [[r, 0], [r, h], [r * 0.6, h + 0.005], [0.001, h]], 7, x, y, z);
  flame(m, x, y + h + 0.01, z, 0.085);
}
export function flame(m: Mason, x: number, y: number, z: number, h: number) {
  m.lathe("flame", [[0.001, 0], [h * 0.17, h * 0.2], [h * 0.15, h * 0.42], [0.001, h]], 6, x, y, z);
}

/** An iron ring of candles on chains. */
export function chandelier(m: Mason, r: number, n: number, chain: number) {
  m.add("iron", new T.TorusGeometry(r, 0.045, 6, 48).rotateX(Math.PI / 2));
  m.add("iron", new T.TorusGeometry(r * 0.55, 0.035, 6, 32).rotateX(Math.PI / 2), 0, 0.5, 0);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
    m.lathe("iron", [[0.02, 0], [0.09, 0.05], [0.09, 0.07], [0.03, 0.07]], 8, x, 0.03, z);
    candle(m, x, 0.09, z, 0.24);
    if (i % 2 === 0) candle(m, x * 0.55, 0.55, z * 0.55, 0.24);
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    m.beam("iron", [Math.cos(a) * r, 0, Math.sin(a) * r], [Math.cos(a) * r * 0.55, 0.5, Math.sin(a) * r * 0.55], 0.035);
    m.beam("iron", [Math.cos(a) * r * 0.55, 0.5, Math.sin(a) * r * 0.55], [0, 1.7, 0], 0.025);
  }
  m.beam("iron", [0, 1.7, 0], [0, 1.7 + chain, 0], 0.05);
}

/** A torch in an iron basket on a wall facing +z. */
export function torch(m: Mason, x: number, y: number, z: number) {
  m.box("iron", 0.16, 0.5, 0.05, x, y - 0.35, z + 0.03);
  m.beam("iron", [x, y - 0.2, z + 0.04], [x, y - 0.05, z + 0.34], 0.05);
  m.faceted("iron", [[0.05, -0.28], [0.13, 0], [0.17, 0.16], [0.15, 0.18]], 8, x, y, z + 0.36);
  for (const [dx, dz, h] of [[0, 0, 0.42], [-0.06, 0.04, 0.28], [0.07, -0.03, 0.3]]) flame(m, x + dx, y + 0.1, z + 0.36 + dz, h);
}

/** A house's sign, cut in gilt, about 1 across, facing +z: compass, book, key, hourglass. */
export function emblem(m: Mason, house: number, s: number, x: number, y: number, z: number, mat = "gilt") {
  const d = 0.05 * s;
  const cut = (pts: Pt[], holes: Pt[][] = [], up = 0) => m.slab(mat, pts.map(([a, b]): Pt => [a * s, b * s]), d, x, y, z + up * s, holes.map((h) => h.map(([a, b]): Pt => [a * s, b * s])));
  const circle = (r: number, cx = 0, cy = 0, n = 28): Pt[] => Array.from({ length: n }, (_, i) => [cx + Math.cos((i / n) * 6.2832) * r, cy + Math.sin((i / n) * 6.2832) * r]);
  if (house === 0) {
    cut(circle(0.42), [circle(0.36)]);
    for (const [r, thin, turn] of [[0.33, 0.05, Math.PI / 4], [0.56, 0.085, 0]] as const)
      cut(Array.from({ length: 8 }, (_, i): Pt => { const a = (i * Math.PI) / 4 + turn; const q = i % 2 ? thin * 1.4 : r; return [Math.cos(a) * q, Math.sin(a) * q]; }), [], thin * 0.4);
  } else if (house === 1) {
    for (const k of [-1, 1]) {
      const page: Pt[] = [[0.03, -0.26], [0.25, -0.2], [0.52, -0.26], [0.52, 0.22], [0.25, 0.28], [0.03, 0.2]];
      cut(k > 0 ? page : page.map(([a, b]): Pt => [-a, b]).reverse());
      for (let i = 0; i < 3; i++) { const l: Pt[] = [[0.1, 0.1 - i * 0.12], [0.43, 0.13 - i * 0.12], [0.43, 0.155 - i * 0.12], [0.1, 0.125 - i * 0.12]]; m.slab("dark", (k > 0 ? l : l.map(([a, b]): Pt => [-a, b]).reverse()).map(([a, b]): Pt => [a * s, b * s]), 0.01, x, y, z + d); }
    }
    cut(Array.from({ length: 10 }, (_, i): Pt => { const a = (i * Math.PI) / 5 + Math.PI / 2; const q = i % 2 ? 0.05 : 0.13; return [Math.cos(a) * q, 0.45 + Math.sin(a) * q]; }));
  } else if (house === 2) {
    cut(circle(0.2, 0, 0.32), [circle(0.11, 0, 0.32)]);
    cut([[-0.045, -0.5], [0.045, -0.5], [0.045, 0.14], [-0.045, 0.14]]);
    cut([[0.045, -0.5], [0.24, -0.5], [0.24, -0.4], [0.16, -0.4], [0.16, -0.34], [0.24, -0.34], [0.24, -0.24], [0.045, -0.24]]);
    cut([[-0.13, 0.08], [0.13, 0.08], [0.13, 0.13], [-0.13, 0.13]], [], 0.02);
  } else {
    for (const k of [-1, 1]) cut(k > 0 ? [[-0.3, 0.44], [0.3, 0.44], [0.3, 0.52], [-0.3, 0.52]] : [[-0.3, -0.52], [0.3, -0.52], [0.3, -0.44], [-0.3, -0.44]]);
    cut([[-0.22, -0.44], [0.22, -0.44], [0.2, -0.24], [0.03, 0], [0.2, 0.24], [0.22, 0.44], [-0.22, 0.44], [-0.2, 0.24], [-0.03, 0], [-0.2, -0.24]], [[[-0.16, 0.38], [0.16, 0.38], [0.14, 0.27], [0, 0.07], [-0.14, 0.27]]]);
    for (const k of [-1, 1]) cut([[k * 0.27 - 0.02, -0.44], [k * 0.27 + 0.02, -0.44], [k * 0.27 + 0.02, 0.44], [k * 0.27 - 0.02, 0.44]]);
  }
}

/** A hanging in a house's cloth, with its sign, facing +z. The top edge is at y. */
export function banner(m: Mason, house: number, w: number, h: number, x: number, y: number, z: number) {
  const n = 14;
  // Soft folds, deeper towards the foot.
  const g = new T.PlaneGeometry(w, h, n * 2, 12);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [px, py] = [p.getX(i), p.getY(i)];
    const down = 0.5 - py / h;
    p.setZ(i, Math.sin(px * (12 / w) + house) * 0.055 * (0.3 + down) + 0.09);
    if (down > 0.93) p.setY(i, py - (0.5 - Math.abs(Math.abs(px / w) - 0.0)) * w * 0.55);
  }
  g.computeVertexNormals();
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * h);
  m.add(`cloth${house}`, g, x, y - h / 2, z);
  m.beam("gilt", [x - w / 2 - 0.12, y + 0.02, z + 0.1], [x + w / 2 + 0.12, y + 0.02, z + 0.1], 0.06);
  for (const s of [-1, 1]) {
    m.add("gilt", new T.SphereGeometry(0.075, 10, 8), x + s * (w / 2 + 0.15), y + 0.02, z + 0.1);
    m.box("gilt", 0.045, h * 0.92, 0.02, x + s * (w / 2 - 0.09), y - h * 0.93, z + 0.17);
  }
  emblem(m, house, w * 0.72, x, y - h * 0.44, z + 0.17);
}

/** One leaf of a pointed double door, hinged at the origin and closing towards +x (side 1) or -x. */
export function doorLeaf(materials: Materials, w: number, hs: number, k: number, side: 1 | -1, house?: number): T.Group {
  const m = new Mason();
  const half = lancet(w, hs, k, 12).filter(([a]) => a >= -1e-6);
  half.unshift([0, 0]);
  if (half[1][0] === 0) half.splice(1, 1);
  // Mirror so that the hinge is at 0 and the meeting edge at w/2.
  const leaf = half.map(([a, b]): Pt => [side * (w / 2 - a), b]);
  if (side > 0) leaf.reverse();
  m.slab("door", leaf, 0.12, 0, 0, -0.06);
  const top = hs + archRise(w, k);
  for (const y of [hs * 0.2, hs * 0.62, hs * 1.02]) {
    for (const z of [0.075, -0.075]) {
      const reach = w * 0.4;
      m.box("iron", reach, 0.1, 0.03, side * (reach / 2), y, z);
      for (const c of [-1, 1]) m.beam("iron", [side * reach * 0.78, y + 0.05, z], [side * reach * 1.02, y + 0.05 + c * 0.16, z], 0.05, 0.03);
      for (let i = 0; i < 6; i++) m.add("iron", new T.SphereGeometry(0.032, 6, 5), side * (0.1 + (i * reach) / 6.3), y + 0.05, z + Math.sign(z) * 0.018);
    }
  }
  for (const z of [0.1, -0.1]) {
    m.add("iron", new T.TorusGeometry(0.12, 0.022, 6, 18), side * (w / 2 - 0.26), 1.15, z);
    m.box("iron", 0.14, 0.26, 0.03, side * (w / 2 - 0.26), 1.12, z * 0.7);
  }
  // A cover strip where the leaves meet.
  if (side > 0) m.box("wood", 0.1, top * 0.93, 0.05, w / 2, 0, 0.08);
  if (house !== undefined) m.box("gilt", 0.02, 0.02, 0.02, side * 0.1, 0.1, 0.06);
  return m.build(materials);
}

function passage(m: Mason) {
  const { from, to, wide, spring } = PASSAGE;
  const k = 0.95;
  const bays = 4;
  const bay = (from - to) / bays;
  m.vault("stone", wide, spring, k, from, to);
  m.box("floor", wide, 0.3, from - to + 2.4, 0, -0.3, (from + to) / 2 + 1.2);
  for (const s of [-1, 1])
    m.at((s * wide) / 2, 0, (from + to) / 2, (-s * Math.PI) / 2, () => {
      const long = from - to;
      m.box("stone", long, spring + 0.02, 0.5, 0, 0, -0.25);
      m.box("trim", long, 0.55, 0.16, 0, 0, 0.06);
      m.box("trim", long, 0.16, 0.2, 0, spring - 0.1, 0.06);
    });
  onFloor(m, 0.012, () => m.with(new T.Matrix4().makeRotationZ(Math.PI / 2), () => circuit(m, "wire", -2, 27.4, 0, 1.5, 0.8, [[0.12, "H"], [0.26, "cx"], [0.4, "Z", 1], [0.52, "X"]], 0, -Math.PI / 2)));
  const height = (x: number) => {
    const R = wide * k;
    return spring + Math.sqrt(Math.max(0, R * R - (Math.abs(x) + R - wide / 2) ** 2));
  };
  for (let i = 0; i <= bays; i++) {
    const z = from - i * bay;
    const inner = lancet(wide - 0.5, spring, k, 12);
    m.slab("trim", lancet(wide + 0.1, spring, k, 12), 0.42, 0, 0, z - 0.21, [inner.map(([a, b]): Pt => [a, Math.max(b, 0.005)])]);
    for (const s of [-1, 1]) {
      const x = s * (wide / 2 - 0.3);
      m.lathe("trim", [[0.24, 0], [0.24, 0.3], [0.16, 0.42], [0.13, 0.5], [0.13, spring - 0.4], [0.17, spring - 0.34], [0.27, spring - 0.05], [0.27, spring + 0.06]], 12, x, 0, z);
    }
    if (i === bays) break;
    // Cross ribs, meeting at a carved boss.
    for (const s of [-1, 1]) {
      let last: number[] | null = null;
      for (let q = 0; q <= 16; q++) {
        const x = -wide / 2 + (wide * q) / 16;
        const here = [x, height(x) - 0.05, z - bay / 2 + ((s * bay) / wide) * x];
        if (last) m.beam("trim", last, here, 0.17, 0.2);
        last = here;
      }
    }
    m.lathe("gilt", [[0.02, -0.16], [0.2, -0.1], [0.26, 0], [0.2, 0.1]], 12, 0, height(0) - 0.12, z - bay / 2);
    m.beam("trim", [0, height(0) - 0.04, z], [0, height(0) - 0.04, z - bay], 0.15, 0.16);
    for (const s of [-1, 1])
      m.at((s * wide) / 2, 0, z - bay / 2, (-s * Math.PI) / 2, () => {
        if (i % 2 === (s > 0 ? 1 : 0)) {
          torch(m, 0, 2.5, 0.02);
          for (const c of [-1, 1]) painting(m, 0.62, 0.8, c * 1.05, 2.05, 0.02);
        } else {
          // A niche for a statue.
          m.slab("trim", lancet(1.65, 2.05, 0.9, 8), 0.12, 0, 0.55, 0, [lancet(1.3, 2.05, 0.9, 8).map(([a, b]): Pt => [a, b + 0.02])]);
          m.box("trim", 1.3, 0.6, 0.5, 0, 0, 0.2);
        }
      });
  }
}

/** A gallery on brackets along a wall of length w, facing +z, its floor at y. */
function gallery(m: Mason, w: number, y: number, deep = 2.2) {
  m.box("trim", w, 0.28, deep, 0, y - 0.28, deep / 2);
  m.box("wood", w - 0.1, 0.03, deep - 0.1, 0, y, deep / 2);
  m.corbels(w - 0.8, 0, y - 0.56, 0, deep * 0.42, 0.85);
  balustrade(m, [-w / 2, y + 0.03, deep - 0.14], [w / 2, y + 0.03, deep - 0.14]);
}

/** A doorway to somewhere else in the castle: dark, or lit from beyond. */
function archway(m: Mason, x: number, y: number, z: number, glow: number) {
  m.voussoirs(1.7, 1.9, 1, 0.26, 0.12, x, y, z, 6);
  m.glaze(lancet(1.7, 1.9, 1), x, y, z + 0.015, glow, glow < 0.1 ? "deep" : "glass");
}

const LEVELS = [10, 19, 28];

/** One wall of the hall, facing +z: plinth, panelling, pictures, galleries, then windows. */
function hallWall(m: Mason, w: number, seed: number, from: number, o: { panel?: boolean } = {}) {
  const rnd = seeded(seed);
  if (o.panel !== false) {
    m.box("trim", w, 0.35, 0.3, 0, 0, 0.12);
    const n = Math.round(w / 0.95);
    m.box("wood", w, 2.3, 0.1, 0, 0.35, 0.05);
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + (w / n) * (i + 0.5);
      m.slab("wood", [[-w / n / 2 + 0.06, 0], [w / n / 2 - 0.06, 0], [w / n / 2 - 0.06, 2], [-w / n / 2 + 0.06, 2]], 0.06, x, 0.5, 0.1, [lancet(w / n - 0.3, 1.25, 0.9, 5).map(([a, b]): Pt => [a, b + 0.12])]);
    }
    m.box("wood", w, 0.13, 0.26, 0, 2.62, 0.13);
  }
  let y = from;
  for (const level of LEVELS) {
    hang(m, 0, (y + level - 1.7) / 2, w - 0.7, level - 1.7 - y, 0.02, rnd, 3.1);
    y = level + 3.4;
    gallery(m, w, level);
    const n = Math.max(1, Math.floor(w / 7.5));
    for (let i = 0; i < n; i++) archway(m, -w / 2 + (w / n) * (i + 0.5), level, 0, rnd() < 0.55 ? 0.35 + rnd() * 0.3 : 0.02);
    // Small frames between the doorways, at the eye level of whoever walks there.
    for (let x = -w / 2 + 0.7; x < w / 2 - 0.6; x += 1.1 + rnd() * 0.3) {
      const clear = Array.from({ length: n }, (_, i) => Math.abs(x - (-w / 2 + (w / n) * (i + 0.5)))).every((d) => d > 1.75);
      if (clear) painting(m, 0.62 + rnd() * 0.16, 0.85 + rnd() * 0.2, x, level + 1.95 + rnd() * 0.12, 0.02);
    }
  }
  hang(m, 0, 34.5, w - 0.7, 5.6, 0.02, rnd, 3.1);
  const n = Math.max(1, Math.round(w / 4.6));
  for (let i = 0; i < n; i++) m.lancet(1.6, 5.4, -w / 2 + (w / n) * (i + 0.5), 38.6, 0.02, 0.03 + rnd() * 0.02, 0.3);
}

/** Clustered shafts in a corner, floor to roof. */
function pier(m: Mason, x: number, z: number, high: number) {
  for (const [dx, dz, r] of [[0, 0, 0.42], [0.42, 0.1, 0.17], [-0.42, 0.1, 0.17], [0.1, 0.42, 0.17], [0.1, -0.42, 0.17]]) {
    const p: Pt[] = [[r * 1.7, 0], [r * 1.7, 0.4], [r * 1.25, 0.62], [r, 0.7]];
    for (const y of LEVELS) p.push([r, y - 0.4], [r * 1.35, y - 0.3], [r * 1.35, y - 0.05], [r, y]);
    m.lathe("trim", [...p, [r, high]], 12, x + dx, 0, z + dz);
  }
}

function hall(m: Mason) {
  const { from, to, half, high } = HALL;
  const long = 22.5;
  const corner = from - long;
  // Shell: two long walls, two angled, the far wall, and the wall you come in through.
  for (const s of [-1, 1]) {
    m.at(s * half, 0, from - long / 2, (-s * Math.PI) / 2, () => {
      m.box("stone", long, high, 0.8, 0, 0, -0.4);
      hallWall(m, long, 40 + s, 3.1);
      for (const x of [-7, 0, 7]) torch(m, x, 3.35, 0.1);
    });
  }
  const door = lancet(DOOR.wide, DOOR.spring, DOOR.k, 14).map(([a, b]): Pt => [a, b + 0.002]);
  const surround = (house: number) => {
    m.voussoirs(DOOR.wide, DOOR.spring, DOOR.k, 0.46, 0.3, 0, 0, 0, 9, "trim", 60 + house);
    m.slab("trim", lancet(DOOR.wide + 0.05, DOOR.spring, DOOR.k, 14), 0.24, 0, 0, -0.5, [lancet(DOOR.wide - 0.24, DOOR.spring, DOOR.k, 14).map(([a, b]): Pt => [a, Math.max(b, 0.004)])]);
    for (const s of [-1, 1]) {
      m.lathe("trim", [[0.2, 0], [0.2, 0.2], [0.11, 0.32], [0.11, DOOR.spring - 0.3], [0.2, DOOR.spring - 0.05], [0.2, DOOR.spring + 0.06]], 10, s * (DOOR.wide / 2 + 0.12), 0, 0.3);
      torch(m, s * 2.55, 2.75, 0.02);
    }
    // The house's sign in a stone roundel over the arch.
    m.add("trim", new T.TorusGeometry(0.86, 0.12, 8, 36), 0, 7.35, 0.1);
    m.add(`cloth${house}`, new T.CircleGeometry(0.82, 32), 0, 7.35, 0.05);
    emblem(m, house, 1.12, 0, 7.35, 0.08);
  };
  m.at(0, 0, to, 0, () => {
    m.slab("stone", [[-9.5, 0], [9.5, 0], [9.5, high], [-9.5, high]], 0.8, 0, 0, -0.8, [-4.75, 4.75].map((x) => door.map(([a, b]): Pt => [a + x, b])));
    for (const h of [1, 2] as const) m.at(DOORS[h].x, 0, 0, 0, () => surround(h));
    hallWall(m, 19, 77, 9.99, { panel: false });
    // Between the two doors, the arms of the whole hall in four colours.
    banner(m, 1, 1.05, 4.3, -7.98, 7.9, 0.02);
    banner(m, 2, 1.05, 4.3, 7.98, 7.9, 0.02);
    painting(m, 1.7, 2.15, 0, 3.6, 0.03, 9);
    painting(m, 0.8, 1, -1.35, 5.7, 0.03);
    painting(m, 0.8, 1, 1.35, 5.7, 0.03);
    painting(m, 1.35, 0.9, 0, 5.75, 0.03);
    painting(m, 0.75, 0.95, -1.45, 1.75, 0.03);
    painting(m, 0.75, 0.95, 1.45, 1.75, 0.03);
    painting(m, 1.2, 0.8, 0, 1.55, 0.03);
  });
  for (const h of [0, 3] as const)
    m.at(DOORS[h].x, 0, DOORS[h].z, DOORS[h].ry, () => {
      m.slab("stone", [[-4.4, 0], [4.4, 0], [4.4, high], [-4.4, high]], 0.8, 0, 0, -0.8, [door]);
      surround(h);
      hallWall(m, 8.4, 90 + h, 9.99, { panel: false });
      for (const s of [-1, 1]) banner(m, h, 1.05, 4.3, s * 3.15, 7.9, 0.02);
    });
  m.at(0, 0, from, Math.PI, () => {
    m.slab("stone", [[-half, 0], [half, 0], [half, high], [-half, high]], 0.8, 0, 0, -0.8, [lancet(PASSAGE.wide - 0.3, PASSAGE.spring, 0.95, 12).map(([a, b]): Pt => [a, b + 0.002])]);
    m.voussoirs(PASSAGE.wide - 0.3, PASSAGE.spring, 0.95, 0.5, 0.25, 0, 0, 0, 10);
    const rnd = seeded(5);
    for (const s of [-1, 1]) hang(m, s * 9.2, 9, 10, 11.5, 0.02, rnd);
    hang(m, 0, 24, 27, 14, 0.02, rnd);
  });
  for (const s of [-1, 1]) {
    pier(m, s * (half - 0.2), corner, high);
    pier(m, s * 9.4, to + 0.3, high);
    pier(m, s * (half - 0.3), from - 0.4, high);
  }
  // The floor: great flags, a star in the middle, and a carpet from it to each door.
  m.box("floor", 2 * half, 0.4, from - to, 0, -0.4, (from + to) / 2);
  // Round the star, the four states; and from it a wire to every door. Choosing is the measurement.
  m.at(0, 0.03, -31, 0, () => onFloor(m, 0, () => {
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      m.with(new T.Matrix4().makeRotationZ(a).setPosition(Math.sin(a) * 4.1, -Math.cos(a) * 4.1, 0), () => ket(m, "wire", ["0", "1", "psi"][i % 3], 0.62, 0, 0));
    }
    for (const r of [3.62, 4.62]) trace(m, "wire", Array.from({ length: 73 }, (_, i): Pt => [Math.cos((i / 72) * 6.2832) * r, Math.sin((i / 72) * 6.2832) * r]), 0.045);
  }));
  m.at(0, 0.012, -31, 0, () => {
    const star = (r: number, q: number, n: number, mat: string, y: number) => {
      const g = new T.ShapeGeometry(new T.Shape(Array.from({ length: n * 2 }, (_, i) => new T.Vector2(Math.cos((i * Math.PI) / n) * (i % 2 ? q : r), Math.sin((i * Math.PI) / n) * (i % 2 ? q : r)))));
      m.add(mat, g.rotateX(-Math.PI / 2), 0, y, 0);
    };
    m.add("trim", new T.RingGeometry(3.1, 3.5, 56).rotateX(-Math.PI / 2));
    m.add("gilt", new T.RingGeometry(3.0, 3.08, 56).rotateX(-Math.PI / 2));
    star(2.9, 0.9, 8, "trim", 0.004);
    star(2.2, 0.55, 4, "gilt", 0.008);
  });
  DOORS.forEach((d, h) => {
    const [dx, dz] = [d.x - 0, d.z + 31];
    const len = Math.hypot(dx, dz);
    const a = Math.atan2(dx, dz);
    m.at((dx * (len + 3.6)) / len / 2, 0, -31 + (dz * (len + 3.6)) / len / 2, a, () => {
      m.box(`cloth${h}`, 1.7, 0.025, len - 3.6 - 0.2, 0, 0, 0);
      for (const s of [-1, 1]) m.box("gilt", 0.06, 0.03, len - 3.9, s * 0.72, 0, 0);
      onFloor(m, 0.034, () => m.with(new T.Matrix4().makeRotationZ(-Math.PI / 2), () => circuit(m, `wire${h}`, 5.2 - len / 2, len / 2 - 1.9, 0, 0.7, 0.42, [[0.12, "H"], [0.34, "cx"], [0.58, ["X", "T", "Z", "Y"][h], 1], [0.9, "M"], [0.9, "M", 1]], 0, -Math.PI / 2)));
    });
  });
  // The roof: deep crossing beams, lost in the dark.
  m.box("wood", 2 * half, 0.4, from - to, 0, high, (from + to) / 2);
  for (let i = 0; i < 6; i++) m.box("wood", 2 * half, 0.9, 0.7, 0, high - 0.9, from - 2.5 - i * 5);
  for (let i = 0; i < 5; i++) m.box("wood", 0.6, 0.7, from - to, -12 + i * 6, high - 0.7, (from + to) / 2);
}

/** A cloud of candles that hang in the air. */
function floating(materials: Materials): T.Group {
  const rnd = seeded(8);
  const one = new Mason();
  candle(one, 0, 0, 0, 0.36, 0.036);
  const parts = one.build(materials);
  const spots: T.Matrix4[] = [];
  while (spots.length < 230) {
    const [x, z] = [(rnd() * 2 - 1) * 12, -19 - rnd() * 24];
    const y = 7.5 + rnd() ** 1.5 * 25;
    if (Math.abs(x) > 9 && y < 10) continue;
    spots.push(new T.Matrix4().makeTranslation(x, y, z).scale(new T.Vector3(1, 0.7 + rnd() * 0.8, 1)));
  }
  const group = new T.Group();
  for (const part of parts.children as T.Mesh[]) {
    const mesh = new T.InstancedMesh(part.geometry, part.material, spots.length);
    spots.forEach((s, i) => mesh.setMatrixAt(i, s));
    mesh.frustumCulled = false;
    group.add(mesh);
  }
  return group;
}

export type Inside = {
  group: T.Group;
  gate: [T.Object3D, T.Object3D];
  doors: [T.Object3D, T.Object3D][];
  /** Move everything that moves by itself. */
  live(time: number): void;
  /** Two candles that hang apart from the rest: undecided until measured, then both lit or both out. */
  /** Hang the sheet the two candles stand on, and show or hide the three together. */
  sheet(spot: { at: T.Vector3; w: number; h: number }): void;
  show(on: boolean): void;
  candles(state: "unknown" | "lit" | "out", time: number): void;
};

export async function makeInside(materials: Materials): Promise<Inside> {
  next = hung = 0;
  const group = new T.Group();
  const m = new Mason();
  passage(m);
  await rest();
  hall(m);
  await rest();
  for (const [x, z, y] of [[-6.5, -35, 16], [6.5, -35, 16]]) m.at(x, y, z, 0, () => chandelier(m, 1.9, 16, HALL.high - y - 2));
  m.at(0, 16.2, -39.5, 0, () => cryostat(m, 1.75, HALL.high - 16));

  // Flights that stand still, from gallery to gallery: [x, y, z] to [x, z] nine metres up.
  const edge = HALL.half - 2.4;
  const reach = (ax: number, ay: number, az: number, bx: number, bz: number) => {
    const run = Math.hypot(bx - ax, bz - az);
    m.at(ax, ay, az, Math.atan2(-(bz - az), bx - ax), () => flight(m, run, 9));
  };
  reach(edge, LEVELS[0], -21, -edge, -27);
  reach(-edge, LEVELS[1], -21, edge, -25);
  reach(edge, LEVELS[1], -37, -edge, -33);
  group.add(await m.buildSlowly(materials));

  // Two that never settle.
  const f = new Mason();
  flight(f, 25.5, 9);
  const loose = f.build(materials);
  const swing = [
    { at: [-edge, LEVELS[0], -36.5], from: 0.0, by: 0.3 },
    { at: [edge, LEVELS[2] - 9, -29.5], from: Math.PI, by: -0.26 },
  ].map(({ at, from, by }) => {
    const g = loose.clone();
    g.position.set(at[0], at[1], at[2]);
    group.add(g);
    return { g, from, by };
  });

  // The state of the whole hall, over the star in the floor.
  const sphere = blochSphere(materials, 1.5);
  sphere.group.position.set(0, 9.3, -31);
  const rings = orbits(materials, 2.7, 0.014, [[0.35, 0.25], [-0.4, 0.45], [0.05, -0.6]]);
  sphere.group.add(rings.group);
  group.add(sphere.group);

  let page: T.Group | undefined;
  let shown = false;
  const twins = [-1, 1].map((s) => {
    const [body, fire] = [new Mason(), new Mason()];
    body.lathe("wax", [[0.075, 0], [0.075, 0.62], [0.05, 0.635], [0.001, 0.625]], 16, 0, 0, 0);
    flame(fire, 0, 0.64, 0, 0.24);
    const g = new T.Group();
    const lit = fire.build(materials);
    g.add(body.build(materials), lit);
    g.position.set(s * 0.72, 5.72, -26);
    group.add(g);
    return { g, lit };
  });
  const tie = new Mason();
  for (const turn of [0, Math.PI]) trace(tie, "wire", Array.from({ length: 49 }, (_, i): Pt => [-0.6 + i * 0.025, Math.sin((i / 48) * Math.PI * 3 + turn) * 0.16]), 0.022);
  const link = tie.build(materials);
  link.position.set(0, 6.1, -26);
  group.add(link);

  const candles = floating(materials);
  group.add(candles);

  const hinge = (x: number, z: number, ry: number, w: number, hs: number, k: number, house?: number): [T.Object3D, T.Object3D] => {
    const frame = new T.Group();
    frame.position.set(x, 0, z);
    frame.rotation.y = ry;
    group.add(frame);
    const leaf = (side: 1 | -1) => {
      const g = doorLeaf(materials, w, hs, k, side, house);
      g.position.x = (-side * w) / 2;
      frame.add(g);
      return g;
    };
    return [leaf(1), leaf(-1)];
  };
  const gate = hinge(0, -1.6, 0, 4.58, 4, 1);
  const doors = DOORS.map((d, h) => hinge(d.x - Math.sin(d.ry) * 0.38, d.z - Math.cos(d.ry) * 0.38, d.ry, DOOR.wide - 0.02, DOOR.spring, DOOR.k, h));
  group.traverse((o) => { if (o instanceof T.Mesh) o.receiveShadow = false; });

  return {
    group,
    gate,
    doors,
    live(time) {
      swing.forEach(({ g, from, by }, i) => {
        // Rest, turn, rest, turn back.
        const t = (time / 9 + i * 0.45) % 4;
        const e = (q: number) => q * q * (3 - 2 * q);
        g.rotation.y = from + by * (t < 1 ? 0 : t < 2 ? e(t - 1) : t < 3 ? 1 : 1 - e(t - 3));
      });
      candles.position.y = Math.sin(time * 0.6) * 0.12;
      sphere.live(time);
      rings.live(time);
      sphere.group.position.y = 9.3 + Math.sin(time * 0.5) * 0.1;
    },
    sheet({ at, w, h }) {
      const s = new Mason();
      s.quad("parchment", [-w / 2, -h / 2, 0], [w / 2, -h / 2, 0], [w / 2, h / 2, 0], [-w / 2, h / 2, 0], [[0.12, 0.12], [0.88, 0.12], [0.88, 0.88], [0.12, 0.88]]);
      s.frame(w, h, 0.11, 0, 0, -0.03, "gilt");
      page = s.build(materials);
      page.position.copy(at);
      page.visible = shown;
      group.add(page);
    },
    show(on) {
      shown = on;
      if (page) page.visible = on;
      for (const { g } of twins) g.visible = on;
    },
    candles(state, time) {
      link.visible = shown && state === "unknown";
      twins.forEach(({ lit }) => {
                lit.visible = state !== "out";
        // Undecided: neither one thing nor the other, and always in step.
        const much = state === "unknown" ? 0.45 + 0.35 * Math.sin(time * 6) : 1;
        lit.scale.setScalar(much);
        lit.position.y = 0.64 * (1 - much);
      });
    },
  };
}
