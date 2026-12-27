import * as T from "three";
import { archRise, lancet, Mason, seeded, type Pt } from "./kit";
import { balustrade, chandelier, hang, torch } from "./inside";
import type { Materials } from "./materials";
import { circuit, ket, onFloor } from "./quantum";
import { around, bookcase, type Lamp } from "./rooms";

/**
 * The rest of the castle: a stair tower, a picture gallery and a library. Each is where one part of
 * the page is told, a sheet at a time, on parchments that hang on its walls. The words themselves are
 * page content: `world.ts` lays each one exactly over its sheet, in the same perspective.
 */

export type Place = "tower" | "gallery" | "library" | "hall" | "desk" | "lake";
/** One sheet: where it hangs, its size on the page in pixels, and whether it is on the end wall. */
export type Sheet = { place: Place; w: number; h: number; end?: boolean; gold?: boolean };
export type Spot = { at: T.Vector3; ry: number; w: number; h: number };

/** Metres across every sheet. */
const ACROSS = 1.9;
const TOWER = { r: 5.2, turn: 0.84, rise: 1.5 };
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
    if (s.place === "tower") {
      const a = n * TOWER.turn;
      const r = TOWER.r - 0.16;
      return { at: new T.Vector3(Math.sin(a) * r, 2.3 + n * TOWER.rise, Math.cos(a) * r), ry: a + Math.PI, ...size };
    }
    if (s.end) {
      const sides = sheets.filter((o) => o.place === s.place && !o.end).length;
      return { at: new T.Vector3((n - (own.length - 1) / 2) * 2.5, 2.2, 0.4 - long(sides)), ry: 0, ...size };
    }
    const side = i % 2 ? 1 : -1;
    return { at: new T.Vector3(side * 2.35, 2.1, -5 - n * NAVE.gap), ry: -side * 0.9, ...size };
  });
}

function sheet(m: Mason, s: Spot, gold: boolean) {
  m.at(s.at.x, s.at.y, s.at.z, s.ry, () => {
    const [x, y] = [s.w / 2, s.h / 2];
    m.quad(gold ? "ticket" : "parchment", [-x, -y, 0], [x, -y, 0], [x, y, 0], [-x, y, 0], [[0.12, 0.12], [0.88, 0.12], [0.88, 0.88], [0.12, 0.88]]);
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

/** A long vaulted room with a sheet on each pier, left and right in turn, and more on the end wall. */
function nave(m: Mason, n: number, books: boolean) {
  const { wide, spring, k, gap } = NAVE;
  const deep = long(n);
  const wall = books ? "trim" : "stone";
  const cloth = books ? "cloth1" : "cloth0";
  m.vault(wall, wide, spring, k, 3, -deep);
  m.box(books ? "parquet" : "floor", wide, 0.3, deep + 3, 0, -0.3, (3 - deep) / 2);
  m.box(cloth, 1.9, 0.03, deep + 2, 0, 0, (2 - deep) / 2);
  for (const s of [-1, 1]) m.box("gilt", 0.05, 0.034, deep + 2, s * 0.84, 0, (2 - deep) / 2);
  onFloor(m, 0.04, () => m.with(new T.Matrix4().makeRotationZ(Math.PI / 2), () => circuit(m, books ? "wire1" : "wire0", 0, deep, 0, 0.8, 0.46, [[0.1, "H"], [0.24, "cx"], [0.4, "X", 1], [0.56, "T"], [0.72, "cx"], [0.9, "M"]], 0, -Math.PI / 2)));
  const rnd = seeded(books ? 71 : 72);
  for (const s of [-1, 1])
    m.at((s * wide) / 2, 0, (3 - deep) / 2, (-s * Math.PI) / 2, () => {
      const run = deep + 3;
      m.box(wall, run, spring + 0.02, 0.4, 0, 0, -0.2);
      m.box("trim", run, 0.16, 0.2, 0, spring - 0.12, 0.08);
      if (!books) {
        m.box("wood", run, 0.95, 0.07, 0, 0, 0.035);
        m.box("gilt", run, 0.05, 0.1, 0, 0.95, 0.05);
        hang(m, 0, 2.3, run - 0.4, 2.4, 0.02, rnd, 1.7);
      }
    });
  for (let z = 0.6; z > 1 - deep; z -= gap) {
    m.slab("trim", lancet(wide + 0.1, spring, k, 12), 0.36, 0, 0, z - 0.18, [lancet(wide - 0.5, spring, k, 12).map(([a, b]): Pt => [a, Math.max(b, 0.005)])]);
    m.at(0, spring + archRise(wide, k) - 2.5, z - gap / 2, 0, () => chandelier(m, 0.75, 8, 0.6));
  }
  // The end wall, with a tall window over whatever hangs there.
  m.at(0, 0, -deep, 0, () => {
    m.box(wall, wide + 0.4, spring + archRise(wide, k) + 0.4, 0.4, 0, 0, -0.2);
    m.tracery(3, 2.4, 3, 0, 4, 0.05, 0.9, books ? "night" : "glass");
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

export type Wing = { group: T.Group; places: Record<"tower" | "gallery" | "library", T.Group>; lamps: Record<"tower" | "gallery" | "library", Lamp[]> };

export function makeWing(materials: Materials, sheets: Sheet[], where: (Spot | null)[]): Wing {
  const group = new T.Group();
  group.position.set(900, 0, 0);
  const count = (p: Place) => sheets.filter((s) => s.place === p && !s.end).length;
  const build = (place: "tower" | "gallery" | "library", x: number, work: (m: Mason) => void) => {
    const m = new Mason();
    work(m);
    sheets.forEach((s, i) => {
      const spot = where[i];
      if (s.place !== place || !spot) return;
      // On a side wall a sheet hangs on a pier turned to meet you.
      if (place !== "tower" && !s.end) m.at(spot.at.x, 0, spot.at.z, spot.ry, () => { m.box("trim", spot.w + 0.5, NAVE.spring, 0.5, 0, 0, -0.29); m.box("trim", spot.w + 0.7, 0.3, 0.62, 0, 0, -0.27); });
      sheet(m, spot, s.gold === true);
    });
    const g = m.build(materials);
    g.position.x = x;
    group.add(g);
    return g;
  };
  const lamp = (x: number, y: number, z: number, power: number, reach: number, colour = "#ffbf82"): Lamp => ({ at: [x, y, z], colour, power, reach });
  const along = (p: "gallery" | "library", colour?: string) => {
    const deep = long(count(p));
    return [lamp(0, 3, 0, 26, 12), lamp(0, 3.4, 3 - deep, 60, 13, colour), ...Array.from({ length: 3 }, (_, i) => lamp(0, 4, -((i + 0.5) / 3) * (deep - 5), 60, 16, colour))];
  };
  const places = {
    tower: build("tower", 0, (m) => tower(m, count("tower"))),
    gallery: build("gallery", 100, (m) => nave(m, count("gallery"), false)),
    library: build("library", 200, (m) => nave(m, count("library"), true)),
  };
  places.library.add(shelves(materials, count("library")));
  group.updateMatrixWorld(true);
  const top = count("tower") * TOWER.rise;
  return {
    group,
    places,
    // The first lamp of each goes with the visitor.
    lamps: { tower: [lamp(0, 2, 0, 40, 12), ...[0.1, 0.4, 0.7, 1].map((t) => lamp(0, 2 + t * top, 0, 70, 13))], gallery: along("gallery"), library: along("library", "#ffd9a8") },
  };
}
