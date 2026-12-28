import * as T from "three";
import { archRise, lancet, Mason, seeded, type Pt } from "./kit";
import { WATER } from "./day";
import { BOARD, TICKET, height } from "./headland";
import { lamp } from "./outside";
import { balustrade, chandelier, hang, torch } from "./inside";
import type { Materials } from "./materials";
import { circuit, ket, onFloor } from "./quantum";
import { around, bookcase, type Lamp } from "./rooms";

/**
 * The rest of the castle: a stair tower, a pier on the lake and a library. Each is where one part of
 * the page is told, a sheet at a time: scrolls up the tower's wall, stone-framed notices along the pier, banners
 * in the library. The flying field, out on the lake, is built in `field.ts`. The words themselves are page content: `world.ts` lays each one exactly over its
 * sheet, in the same perspective.
 */

export type Place = "tower" | "pier" | "field" | "library" | "hall" | "desk" | "lake";
/** One sheet: where it hangs, its size on the page in pixels, whether it is on the end wall, and whether it is the golden ticket. */
export type Sheet = { place: Place; w: number; h: number; end?: boolean; gold?: boolean };
export type Spot = { at: T.Vector3; ry: number; w: number; h: number };

/** Metres across every sheet. */
const ACROSS = 1.9;
const TOWER = { r: 5.2, turn: 0.84, rise: 1.5 };
/** The pier's shore end, out on the lake, and how high its paving is. It runs straight at the castle. */
const PIER = { at: new T.Vector3(20, WATER + 1.3, 212), wide: 4.6 };
const NAVE = { wide: 6.6, spring: 3.7, k: 0.9, gap: 4.4 };
const long = (n: number) => 9 + n * NAVE.gap;

/** Where each sheet hangs, in its own place's frame. */
export function spots(sheets: Sheet[]): (Spot | null)[] {
  return sheets.map((s, i) => {
    if (s.place === "desk" || s.place === "lake") return null;
    const own = sheets.filter((o) => o.place === s.place && !o.end === !s.end);
    const n = own.indexOf(s);
    const size = { w: ACROSS, h: (ACROSS * s.h) / s.w };
    // The candles stand on this one, in the middle of the hall.
    if (s.place === "hall") return { at: new T.Vector3(0, 5.6 - size.h / 2, -26), ry: 0, ...size };
    // The ticket is a big one, and hangs in the air; the other stands on the grass on two posts.
    if (s.place === "field") {
      if (s.gold) return { at: TICKET.at.clone(), ry: TICKET.ry, w: TICKET.w, h: (TICKET.w * s.h) / s.w };
      const high = (BOARD.w * s.h) / s.w;
      return { at: new T.Vector3(BOARD.x, height(BOARD.x, BOARD.z) + 1 + high / 2, BOARD.z), ry: BOARD.ry, w: BOARD.w, h: high };
    }
    if (s.place === "tower") {
      const a = n * TOWER.turn;
      const r = TOWER.r - 0.16;
      return { at: new T.Vector3(Math.sin(a) * r, 2.3 + n * TOWER.rise, Math.cos(a) * r), ry: a + Math.PI, ...size };
    }
    if (s.place === "pier" && !s.end) {
      const side = n % 2 ? 1 : -1;
      return { at: new T.Vector3(side * 2.45, 1.95, -5 - n * NAVE.gap), ry: -side * 0.32, ...size };
    }
    if (s.end) {
      const sides = sheets.filter((o) => o.place === s.place && !o.end).length;
      return { at: new T.Vector3((n - (own.length - 1) / 2) * 2.5, 2.2, 0.4 - long(sides)), ry: 0, ...size };
    }
    const side = i % 2 ? 1 : -1;
    return { at: new T.Vector3(side * 2.35, 2.1, -5 - n * NAVE.gap), ry: -side * 0.9, ...size };
  });
}

function sheet(m: Mason, s: Spot, place: Place) {
  m.at(s.at.x, s.at.y, s.at.z, s.ry, () => {
    const [x, y] = [s.w / 2, s.h / 2];
    const face = (mat: string, dx = 0, dy = 0) => m.quad(mat, [-x - dx, -y - dy, 0], [x + dx, -y - dy, 0], [x + dx, y + dy, 0], [-x - dx, y + dy, 0], [[0.12, 0.12], [0.88, 0.12], [0.88, 0.88], [0.12, 0.88]]);
    const bar = (mat: string, r: number, wide: number, at: number, z: number) => m.add(mat, new T.CylinderGeometry(r, r, wide, 14).rotateZ(Math.PI / 2), 0, at, z);
    if (place === "tower") {
      // A scroll let down from its roller, weighted by a second one, and sealed.
      face("parchment", 0.02, 0.06);
      for (const k of [-1, 1]) {
        bar("parchment", 0.07, s.w + 0.04, k * (y + 0.09), 0.02);
        bar("wood", 0.035, s.w + 0.36, k * (y + 0.09), 0.02);
        for (const e of [-1, 1]) m.add("gilt", new T.SphereGeometry(0.06, 12, 8), e * (x + 0.2), k * (y + 0.09), 0.02);
      }
      for (const e of [-1, 1]) m.beam("cloth0", [e * x * 0.7, y + 0.12, 0], [0, y + 0.5, -0.05], 0.03);
      m.add("iron", new T.SphereGeometry(0.05, 10, 8), 0, y + 0.5, -0.03);
      m.add("cloth0", new T.CylinderGeometry(0.1, 0.11, 0.03, 20).rotateX(Math.PI / 2), x - 0.12, -y - 0.02, 0.09);
      return;
    } else if (place === "library") {
      // A house banner on a gilt rod, with a fringe.
      face("banner", 0.05, 0.05);
      bar("gilt", 0.03, s.w + 0.4, y + 0.09, 0.02);
      for (const e of [-1, 1]) m.add("gilt", new T.SphereGeometry(0.055, 12, 8), e * (x + 0.22), y + 0.09, 0.02);
      for (const e of [-1, 1]) m.box("gilt", 0.025, s.h + 0.1, 0.012, e * (x + 0.02), -y - 0.05, 0.004);
      const n = 34;
      for (let i = 0; i < n; i++) m.box("gilt", 0.022, 0.12, 0.012, ((i + 0.5) / n - 0.5) * (s.w + 0.1), -y - 0.17, 0.004);
      return;
    } else if (place === "pier") {
      face("board", 0.03, 0.03);
      return;
    } else face("parchment");
    m.frame(s.w, s.h, 0.11, 0, 0, -0.03, "gilt");
  });
}

/** An open well with a stair winding up its wall, one sheet at every turn. */
function tower(m: Mason, n: number) {
  const { r, turn, rise } = TOWER;
  const high = n * rise + 6;
  const rnd = seeded(31);
  m.at(0, 0, r, 0, () =>
    around(m, 20, r, (i, w) => {
      m.box("stone", w + 0.2, high, 0.5, 0, 0, -0.25);
      // This wall's bearing, as the stair counts it, and the height of the step beneath.
      const a = (i / 20) * Math.PI * 2;
      const foot = (a / turn) * rise;
      const near = Math.abs(a / turn - Math.round(a / turn));
      if (near > 0.3 && foot < n * rise) torch(m, 0, foot + 2.35, 0.02);
      for (let y = foot + 5; y < high - 1.4; y += 3.4) {
        if (i % 4 === 1) m.lancet(0.8, 1.7, 0, y - 0.8, 0.02, 0.5, 0.2);
        else hang(m, 0, y, w - 0.25, 1.5 + rnd(), 0.02, rnd, 1.7);
      }
    }),
  );
  m.box("floor", 2 * r + 1, 0.3, 2 * r + 1, 0, -0.3, 0);
  const steps = Math.round((n * rise) / 0.19);
  const inner = 3.6;
  let last: number[] | null = null;
  for (let i = -4; i < steps; i++) {
    const a = ((i + 0.5) / steps) * n * turn - turn * 0.1;
    const y = 0.4 + (i / steps) * n * rise;
    if (y < 0.02) continue;
    m.at(Math.sin(a) * ((r + inner) / 2), 0, Math.cos(a) * ((r + inner) / 2), a, () => {
      m.box("trim", ((n * turn) / steps) * r + 0.04, 0.08, r - inner, 0, y - 0.08, 0);
      m.box("stone", ((n * turn) / steps) * r, 0.34, r - inner - 0.1, 0, y - 0.42, 0);
    });
    const here = [Math.sin(a) * inner, y, Math.cos(a) * inner];
    if (i % 3 === 0) {
      if (last) {
        balustrade(m, last, here, "trim", 0.85, 0.3);
        // Two threads wound round the rail, never apart.
        for (const k of [0, 1]) m.beam("glow", [last[0], last[1] + 0.98 + 0.07 * k, last[2]], [here[0], here[1] + 0.98 + 0.07 * (1 - k), here[2]], 0.014);
      }
      last = here;
    }
  }
  m.at(0, 0.02, 0, 0, () => onFloor(m, 0, () => { for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; ket(m, "wire", ["0", "1", "psi"][i % 3], 0.7, Math.sin(a) * 2, Math.cos(a) * 2); } }));
  m.box("wood", 2 * r + 1, 0.3, 2 * r + 1, 0, high, 0);
  for (let i = 0; i < 4; i++) m.box("wood", 2 * r, 0.4, 0.3, 0, high - 0.4, -3.3 + i * 2.2);
  m.at(0, high - 2.6, 0, 0, () => chandelier(m, 1.3, 12, 1));
}

/** A stone causeway on low arches out in the lake, a notice in a Gothic stone frame at each step, and a landing at its end. */
function pier(m: Mason, sheets: { spot: Spot; end: boolean }[], n: number) {
  const deep = long(n);
  const { wide } = PIER;
  const quay = (z0: number, z1: number, w: number) => {
    const run = z0 - z1;
    const arches = Math.max(1, Math.round(run / 3.2));
    const each = run / arches;
    m.box("floor", w, 0.22, run, 0, -0.22, (z0 + z1) / 2);
    for (const s of [-1, 1])
      m.at((s * w) / 2, 0, (z0 + z1) / 2, (s * Math.PI) / 2, () => {
        m.slab("stone", [[-run / 2, -4], [run / 2, -4], [run / 2, -0.12], [-run / 2, -0.12]], 0.5, 0, 0, -0.5, Array.from({ length: arches }, (_, q) => lancet(each - 0.9, 0.4, 0.62, 8).map(([a, b]): Pt => [a - run / 2 + each * (q + 0.5), b * 0.62 - 2.1])));
        m.box("trim", run + 0.2, 0.2, 0.44, 0, -0.14, -0.08);
      });
    m.box("stone", w, 3.9, 0.5, 0, -4, z1 + 0.25);
  };
  quay(7, 3.6 - deep, wide);
  quay(3.6 - deep, -1.6 - deep, 9);
  /** A squat stone post with a pyramid on it, as on the viaduct. */
  const post = (x: number, z: number, lit: boolean) => {
    m.box("trim", 0.42, 0.86, 0.42, x, 0, z);
    m.box("trim", 0.54, 0.1, 0.54, x, 0.86, z);
    if (lit) lamp(m, x, 0.96, z);
    else m.faceted("trim", [[0.36, 0], [0.02, 0.4]], 4, x, 0.96, z, Math.PI / 4);
  };
  const chain = (a: number[], b: number[]) => {
    const at = (t: number) => a.map((v, q) => v + (b[q] - v) * t - (q === 1 ? Math.sin(Math.PI * t) * 0.2 : 0));
    for (let q = 0; q < 8; q++) m.beam("iron", at(q / 8), at((q + 1) / 8), q % 2 ? 0.05 : 0.03);
  };
  for (const s of [-1, 1]) {
    const x = s * (wide / 2 - 0.12);
    let last: number[] | null = null;
    let q = s > 0 ? 0 : 2;
    for (let z = 6.6; z > 4 - deep; z -= 2.2, q++) {
      // Where a notice stands there is no room for a post.
      if (sheets.some(({ spot, end }) => !end && Math.sign(spot.at.x) === s && Math.abs(spot.at.z - z) < 1.05)) { last = null; continue; }
      post(x, z, q % 4 === 1);
      if (last) chain(last, [x, 0.72, z]);
      last = [x, 0.72, z];
    }
    for (const z of [3.2 - deep, -1.3 - deep]) post(s * 4.2, z, true);
    chain([s * 4.2, 0.72, 3.2 - deep], [s * 4.2, 0.72, -1.3 - deep]);
  }
  for (const { spot } of sheets)
    m.at(spot.at.x, 0, spot.at.z, spot.ry, () => {
      const half = spot.w / 2 + 0.16;
      const [low, top] = [spot.at.y - spot.h / 2, spot.at.y + spot.h / 2];
      const eaves = top + 0.2;
      const peak = eaves + half * 1.5;
      // One steep gable, cut through by the notice, an open pointed arch above it and three lancets below.
      const [x, y] = [spot.w / 2 + 0.02, spot.h / 2 + 0.02];
      const arch = lancet(2 * half - 0.62, 0.06, 0.75, 9).map(([a, b]): Pt => [a, b + eaves + 0.02]);
      const under = low > 0.75 ? [-1, 0, 1].map((q) => lancet(0.42, Math.max(0.1, low - 0.72), 1, 6).map(([a, b]): Pt => [a + q * 0.62, b + 0.16])) : [];
      m.slab("trim", [[-half, 0], [half, 0], [half, eaves], [0, peak], [-half, eaves]], 0.32, 0, 0, -0.25, [[[-x, spot.at.y - y], [x, spot.at.y - y], [x, spot.at.y + y], [-x, spot.at.y + y]], arch, ...under]);
      m.box("trim", 2 * half + 0.1, 0.09, 0.46, 0, low - 0.14, -0.09);
      // Copings up the gable, crockets on them, and a cross-shaped finial.
      for (const s of [-1, 1]) {
        m.beam("trim", [s * (half + 0.06), eaves - 0.02, -0.09], [0, peak + 0.06, -0.09], 0.11, 0.42);
        for (const t of [0.25, 0.5, 0.75]) m.faceted("trim", [[0.02, 0], [0.09, 0.08], [0.01, 0.2]], 5, s * half * (1 - t), eaves + (peak - eaves) * t + 0.08, -0.09);
        // A buttress either side, stepped in once and drawn out to a pinnacle.
        m.box("trim", 0.34, eaves * 0.55, 0.62, s * (half + 0.13), 0, -0.09);
        m.box("trim", 0.27, eaves + 0.15, 0.46, s * (half + 0.13), 0, -0.09);
        m.box("trim", 0.36, 0.08, 0.55, s * (half + 0.13), eaves + 0.15, -0.09);
        m.faceted("trim", [[0.19, 0], [0.17, 0.12], [0.015, 0.95]], 4, s * (half + 0.13), eaves + 0.23, -0.09, Math.PI / 4);
        m.faceted("trim", [[0.01, 0], [0.07, 0.07], [0.01, 0.16]], 6, s * (half + 0.13), eaves + 1.12, -0.09);
      }
      m.faceted("trim", [[0.05, 0], [0.13, 0.12], [0.03, 0.22], [0.09, 0.32], [0.01, 0.46]], 6, 0, peak + 0.04, -0.09);
      // In the arch hangs an atom.
      for (let q = 0; q < 3; q++) m.add("glow", new T.TorusGeometry(0.3, 0.008, 5, 40).scale(1, 0.36, 1).rotateZ((q * Math.PI) / 3 + Math.PI / 2), 0, eaves + 0.46, -0.08);
      m.add("glow", new T.SphereGeometry(0.03, 10, 8), 0, eaves + 0.46, -0.08);
    });
}

/** A long vaulted room with a sheet on each pier, left and right in turn, and more on the end wall. */
function nave(m: Mason, n: number) {
  const { wide, spring, k, gap } = NAVE;
  const deep = long(n);
  m.vault("trim", wide, spring, k, 3, -deep);
  m.box("parquet", wide, 0.3, deep + 3, 0, -0.3, (3 - deep) / 2);
  m.box("cloth1", 1.9, 0.03, deep + 2, 0, 0, (2 - deep) / 2);
  for (const s of [-1, 1]) m.box("gilt", 0.05, 0.034, deep + 2, s * 0.84, 0, (2 - deep) / 2);
  onFloor(m, 0.04, () => m.with(new T.Matrix4().makeRotationZ(Math.PI / 2), () => circuit(m, "wire1", 0, deep, 0, 0.8, 0.46, [[0.1, "H"], [0.24, "cx"], [0.4, "X", 1], [0.56, "T"], [0.72, "cx"], [0.9, "M"]], 0, -Math.PI / 2)));
  for (const s of [-1, 1])
    m.at((s * wide) / 2, 0, (3 - deep) / 2, (-s * Math.PI) / 2, () => {
      const run = deep + 3;
      m.box("trim", run, spring + 0.02, 0.4, 0, 0, -0.2);
      m.box("trim", run, 0.16, 0.2, 0, spring - 0.12, 0.08);
    });
  for (let z = 0.6; z > 1 - deep; z -= gap) {
    m.slab("trim", lancet(wide + 0.1, spring, k, 12), 0.36, 0, 0, z - 0.18, [lancet(wide - 0.5, spring, k, 12).map(([a, b]): Pt => [a, Math.max(b, 0.005)])]);
    m.at(0, spring + archRise(wide, k) - 2.5, z - gap / 2, 0, () => chandelier(m, 0.75, 8, 0.6));
  }
  // The end wall, with a tall window over whatever hangs there.
  m.at(0, 0, -deep, 0, () => {
    m.box("trim", wide + 0.4, spring + archRise(wide, k) + 0.4, 0.4, 0, 0, -0.2);
    m.tracery(3, 2.4, 3, 0, 4, 0.05, 0.9, "night");
    for (const s of [-1, 1]) torch(m, s * 2.85, 2.7, 0.03);
  });
}

/** Shelves down both walls of the library: two bookcases, repeated in turn, so a phone holds only two in memory. */
function shelves(materials: Materials, n: number): T.Group {
  const all = new T.Group();
  const run = long(n) + 3;
  const each = Math.floor((run - 0.6) / 2.2);
  for (const kind of [0, 1]) {
    const m = new Mason();
    bookcase(m, 2.1, 3.1, 900 + kind);
    const at: T.Matrix4[] = [];
    for (const s of [-1, 1])
      for (let i = 0; i < each; i++) if ((i + (s > 0 ? 1 : 0)) % 2 === kind) at.push(new T.Matrix4().makeRotationY((-s * Math.PI) / 2).setPosition((s * NAVE.wide) / 2, 0, 3 - 1.4 - i * 2.2));
    for (const part of [...m.build(materials).children] as T.Mesh<T.BufferGeometry, T.Material>[]) {
      const many = new T.InstancedMesh(part.geometry, part.material, at.length);
      at.forEach((a, i) => many.setMatrixAt(i, a));
      all.add(many);
    }
  }
  return all;
}

export type Wing = { group: T.Group; places: Record<"tower" | "pier" | "library", T.Group>; lamps: Record<"tower" | "pier" | "library", Lamp[]> };

export function makeWing(materials: Materials, sheets: Sheet[], where: (Spot | null)[]): Wing {
  const group = new T.Group();
  group.position.set(900, 0, 0);
  const count = (p: Place) => sheets.filter((s) => s.place === p && !s.end).length;
  const build = (place: "tower" | "pier" | "library", x: number, work: (m: Mason) => void) => {
    const m = new Mason();
    work(m);
    sheets.forEach((s, i) => {
      const spot = where[i];
      if (s.place !== place || !spot) return;
      // On a side wall a sheet hangs on a pier turned to meet you.
      if (place === "library" && !s.end) m.at(spot.at.x, 0, spot.at.z, spot.ry, () => { m.box("trim", spot.w + 0.5, NAVE.spring, 0.5, 0, 0, -0.29); m.box("trim", spot.w + 0.7, 0.3, 0.62, 0, 0, -0.27); });
      sheet(m, spot, place);
    });
    const g = m.build(materials);
    g.position.x = x;
    group.add(g);
    return g;
  };
  const light = (x: number, y: number, z: number, power: number, reach: number, colour = "#ffbf82"): Lamp => ({ at: [x, y, z], colour, power, reach });
  const along = (colour: string) => {
    const deep = long(count("library"));
    return [light(0, 3, 0, 26, 12), light(0, 3.4, 3 - deep, 60, 13, colour), ...Array.from({ length: 3 }, (_, i) => light(0, 4, -((i + 0.5) / 3) * (deep - 5), 60, 16, colour))];
  };
  const places = {
    tower: build("tower", 0, (m) => tower(m, count("tower"))),
    pier: build("pier", 0, (m) => pier(m, sheets.flatMap((s, i) => (s.place === "pier" && where[i] ? [{ spot: where[i], end: s.end === true }] : [])), count("pier"))),
    library: build("library", 200, (m) => nave(m, count("library"))),
  };
  places.library.add(shelves(materials, count("library")));
  // The one place out of doors stands in the real lake, before the real castle.
  places.pier.position.copy(PIER.at).sub(group.position);
  group.updateMatrixWorld(true);
  const boards = sheets.flatMap((s, i) => (s.place === "pier" && !s.end && where[i] ? [where[i].at] : []));
  const landing = -long(count("pier"));
  const top = count("tower") * TOWER.rise;
  return {
    group,
    places,
    // The first lamp of each goes with the visitor.
    lamps: { tower: [light(0, 2, 0, 40, 12), ...[0.1, 0.4, 0.7, 1].map((t) => light(0, 2 + t * top, 0, 70, 13))], library: along("#ffd9a8"),
      pier: [...[-2.6, 2.6].map((x) => light(x, 2.6, landing + 3, 9, 12, "#ffc89a")), ...boards.slice(0, 5).map((b) => light(b.x * 0.45, 2.7, b.z + 2.4, 7, 9, "#ffc89a"))] },
  };
}
