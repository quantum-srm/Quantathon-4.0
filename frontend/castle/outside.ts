import * as T from "three";
import { Mason, archRise, lancet, rest, seeded, type Pt } from "./kit";
import { AIR, DAY, WATER, day } from "./day";
import type { Materials } from "./materials";
import { bake, forest, garden, mountains, type Land } from "./nature";
import { NOISE } from "./noise";
import { circuit, constellation, onFloor, orbits, type Moving } from "./quantum";

/**
 * The castle from the lake. Metres; y is 0 on the terrace and the viaduct's deck. From left to right
 * as you arrive: the great hall, the drum tower, the viaduct over the gorge, the paired round
 * turrets, the tall tower behind, the spired central tower, the long nave and the twin west towers.
 */

/** Where the viaduct meets the gate. The way in runs from here towards -x. */
export const GATE = new T.Vector3(-17, 0, 10);
/** The deck's height at the crown and its right-hand end. */
export const DECK = { from: -17, to: 31, z: 10, wide: 6.4 };

const rnd = seeded(11);
/** How bright a window is: most rooms are lit, some are dark. */
const lit = () => (rnd() < 0.3 ? 0.03 + rnd() * 0.05 : 0.4 + rnd() * 0.6);

/** Small plain windows around a round tower, floor by floor. */
function towerWindows(m: Mason, r: number, floors: number[], n: number, w: number, h: number, shift = 0) {
  floors.forEach((y, k) => {
    for (let i = 0; i < n; i++) m.at(0, y, 0, ((i + (k % 2) * shift) / n) * Math.PI * 2, () => m.lancet(w, h, 0, 0, r - 0.02, lit(), 0.16));
  });
}

/** A round turret with a flared, corbelled head and a tall cone. */
function turret(m: Mason, r: number, body: number, cone: number, o: { foot?: number; head?: number; floors?: number; around?: number } = {}) {
  const { foot = 0, head = r * 0.16, floors = Math.max(1, Math.floor(body / 8)), around = 7 } = o;
  const seg = r > 5 ? 48 : 28;
  const headFrom = body * 0.84;
  m.lathe("stone", [[r * 1.12, -foot], [r * 1.03, -foot * 0.55], [r, 0], [r, headFrom]], seg);
  if (head > 0) {
    m.corbelRing(r, headFrom + head, head + 0.15, Math.round(r * 5));
    m.lathe("stone", [[r + head, headFrom], [r + head, body]], seg);
    m.lathe("trim", [[r - 0.1, headFrom], [r + head + 0.1, headFrom + 0.02], [r + head + 0.1, headFrom + 0.35], [r + head, headFrom + 0.4]], seg);
  } else m.lathe("stone", [[r, headFrom], [r, body]], seg);
  for (let i = 1; i < floors; i++) m.band(r, (headFrom * i) / floors, 0.22, 0.35, seg);
  const each = Array.from({ length: floors }, (_, i) => (headFrom * (i + 0.45)) / floors);
  towerWindows(m, r, each, around, 0.8, 1.9, 0.5);
  if (head > 0) towerWindows(m, r + head, [headFrom + (body - headFrom) * 0.4], around, 0.6, (body - headFrom) * 0.4);
  m.cone(r + head + 0.35, cone, body, seg);
}

/** A square tower in stages, corner buttresses and pinnacles, and an eight-sided spire. */
function spired(m: Mason, w: number, stages: number[], spire: number, windows: number) {
  let y = 0;
  stages.forEach((h, s) => {
    const side = w - s * 0.5;
    m.box("stone", side, h, side, 0, y, 0);
    for (let f = 0; f < 4; f++) {
      m.at(0, y, 0, (f * Math.PI) / 2, () => {
        const top = s === stages.length - 1;
        const n = top ? 2 : windows;
        for (let i = 0; i < n; i++) {
          const x = (i - (n - 1) / 2) * (side / (n + 0.6));
          if (top) m.lancet(side * 0.16, h * 0.62, x, h * 0.16, side / 2, lit(), 0.35);
          else {
            m.lancet(0.9, Math.min(3.4, h * 0.26), x, h * 0.16, side / 2, lit());
            if (h > 11) m.lancet(0.9, Math.min(3.4, h * 0.26), x, h * 0.58, side / 2, lit());
          }
        }
        // A blind arcade under each string course.
        if (h > 9) for (let i = 0; i < Math.round(side / 1.3); i++) m.slab("trim", lancet(1.05, 1.1, 0.8, 4), 0.14, -side / 2 + 0.75 + i * 1.3, h - 2.5, side / 2, [lancet(0.72, 1.05, 0.8, 4).map(([a, b]): Pt => [a, b + 0.03])]);
        for (const c of [-1, 1]) {
          m.box("trim", 1.5, h, 0.7, c * (side / 2 - 0.55), 0, side / 2 + 0.3);
          m.quad("trim", [c * (side / 2 - 0.55) - 0.75, h, side / 2 + 0.65], [c * (side / 2 - 0.55) + 0.75, h, side / 2 + 0.65], [c * (side / 2 - 0.55) + 0.75, h + 1.1, side / 2], [c * (side / 2 - 0.55) - 0.75, h + 1.1, side / 2], [[0, 0], [1.5, 0], [1.5, 1.3], [0, 1.3]]);
        }
        m.box("trim", side + 0.9, 0.5, 0.5, 0, h - 0.25, side / 2 + 0.15);
      });
    }
    y += h;
  });
  const last = w - (stages.length - 1) * 0.5;
  for (let f = 0; f < 4; f++) m.at(0, y, 0, (f * Math.PI) / 2, () => m.battlements(last - 2, 0, 0, last / 2 - 0.3, 0.5, 0.9, 1));
  for (const cx of [-1, 1])
    for (const cz of [-1, 1]) {
      const [x, z] = [cx * (last / 2 - 0.5), cz * (last / 2 - 0.5)];
      m.faceted("trim", [[1.15, 0], [1.15, 4.4], [1.35, 4.4], [1.35, 4.8]], 8, x, y - 0.4, z, Math.PI / 8);
      m.faceted("slate", [[1.4, 0], [0.04, spire * 0.24]], 8, x, y + 4.4, z, Math.PI / 8);
      m.finial(1.6, y + 4.2 + spire * 0.24, x, z);
    }
  // The spire, with tall gabled lights at its foot.
  const r = last * 0.49;
  m.faceted("slate", [[r, 0], [r * 0.82, spire * 0.1], [r * 0.6, spire * 0.34], [0.12, spire]], 8, 0, y + 0.4, 0, Math.PI / 8);
  m.finial(6, y + spire - 0.4);
  for (let f = 0; f < 4; f++)
    m.at(0, y + 0.4, 0, (f * Math.PI) / 2, () => {
      const [gw, gh] = [last * 0.27, spire * 0.17];
      m.box("trim", gw, gh, r * 0.6, 0, 0, r * 0.62);
      m.gable("trim", gw + 0.3, gw * 1.3, 0.5, 0, gh, r * 0.92 - 0.45);
      m.with(new T.Matrix4().makeRotationY(Math.PI / 2).setPosition(0, gh, r * 0.4), () => m.roof(r * 1.05, gw, gw * 1.25, 0, 0, 0, 0.12));
      m.lancet(gw * 0.42, gh * 0.8, 0, gh * 0.12, r * 0.925, lit());
      const s = 0.42;
      m.box("trim", gw * 0.5, gh * 0.4, r * 0.5, 0, spire * s, r * 0.32);
      m.gable("slate", gw * 0.66, gw * 0.6, r * 0.5, 0, spire * s + gh * 0.4, r * 0.1);
      m.pane(gw * 0.2, gh * 0.26, 0, spire * s + 0.2, r * 0.575, lit());
    });
}

function greatHall(m: Mason) {
  const [L, W, H, rise] = [45, 15, 23, 14];
  m.box("stone", L, H + 14, W, 0, -14, 0);
  m.roof(L, W, rise, 0, H, 0, 0.3);
  const bays = 9;
  const bay = L / bays;
  for (const s of [0, Math.PI])
    m.at(0, 0, 0, s, () => {
      for (let i = 0; i < bays; i++) {
        const x = -L / 2 + bay * (i + 0.5);
        m.tracery(2.7, 15.5, 2, x, 5, W / 2, 0.75 + rnd() * 0.25);
        // Lucarnes in two rows up the great roof.
        for (const t of [0.22, 0.55]) {
          const z = (W / 2) * (1 - t);
          m.box("trim", 0.8, 0.95, 1.6, x, H + rise * t, z - 0.3);
          m.gable("slate", 1.25, 0.9, 1.7, x, H + rise * t + 0.95, z - 1.1);
          m.pane(0.45, 0.6, x, H + rise * t + 0.2, z + 0.51, lit());
        }
      }
      for (let i = 0; i <= bays; i++) {
        const x = -L / 2 + bay * i;
        m.box("trim", 1.25, 14, 3, x, -14, W / 2 + 1.5);
        m.box("trim", 1.2, 11, 2.7, x, 0, W / 2 + 1.35);
        m.box("trim", 1.05, 7, 1.9, x, 11, W / 2 + 0.95);
        m.box("trim", 0.95, 7.5, 1.2, x, 18, W / 2 + 0.6);
        m.faceted("trim", [[0.85, 0], [0.8, 0.5], [0.05, 4.6]], 4, x, 25.5, W / 2 + 0.6, Math.PI / 4);
        m.finial(1.1, 29.8, x, W / 2 + 0.6);
      }
      m.box("trim", L, 0.5, 0.6, 0, H - 0.4, W / 2 + 0.2);
      m.battlements(L - 1, 0, H, W / 2 + 0.15, 0.45, 0.8, 0.95);
      m.box("trim", L, 0.45, 0.5, 0, 3.6, W / 2 + 0.2);
    });
  for (const s of [-1, 1])
    m.at((s * L) / 2, 0, 0, (s * Math.PI) / 2, () => {
      m.gable("stone", W, rise, 0.9, 0, H, -0.7);
      m.tracery(6.4, 17, 4, 0, 6, 0, 1);
      m.lancet(1.2, 3.4, 0, H + 4.4, 0.21, lit());
      for (const c of [-1, 1]) {
        m.at(c * (W / 2 + 0.2), 0, 0, 0, () => {
          m.faceted("trim", [[1.7, -14], [1.6, 0], [1.6, 31], [1.85, 31.2], [1.85, 31.9]], 8, 0, 0, 0, Math.PI / 8);
          m.faceted("slate", [[1.95, 0], [0.05, 10.5]], 8, 0, 31.9, 0, Math.PI / 8);
          m.finial(2.4, 42);
          for (const y of [9, 17, 25]) m.pane(0.4, 1.7, 0, y, 1.5, lit());
        });
      }
    });
  // The flèche on the ridge.
  m.at(0, H + rise - 1.5, 0, 0, () => {
    m.faceted("trim", [[1.7, 0], [1.7, 5.4], [2, 5.6], [2, 6]], 8, 0, 0, 0, Math.PI / 8);
    m.faceted("slate", [[2.1, 0], [0.9, 5], [0.05, 17]], 8, 0, 6, 0, Math.PI / 8);
    m.finial(3, 22.6);
    for (let i = 0; i < 8; i++) m.at(0, 2, 0, (i / 8) * Math.PI * 2, () => m.pane(0.5, 2.6, 0, 0, 1.59, 0.8));
  });
}

/** The clock at the great hall's near end. */
function clockHouse(m: Mason) {
  m.box("stone", 9, 38, 9, 0, -14, 0);
  for (let f = 0; f < 2; f++)
    m.at(0, 0, 0, (f * Math.PI) / 2, () => {
      m.voussoirs(3, 4, 1, 0.5, 0.35, 0, 0, 4.5, 6);
      m.glaze(lancet(3, 4, 1), 0, 0, 4.52, 0.25);
      m.lancet(1, 3, -2.4, 9, 4.5, lit());
      m.lancet(1, 3, 2.4, 9, 4.5, lit());
      m.add("trim", new T.TorusGeometry(2.2, 0.28, 8, 40), 0, 18.2, 4.55);
      const face = new T.CircleGeometry(2.1, 36);
      face.setAttribute("color", new T.Float32BufferAttribute(new Float32Array(38 * 3).fill(0.5), 3));
      m.add("glass", face, 0, 18.2, 4.6);
      for (let i = 0; i < 12; i++) m.with(new T.Matrix4().makeRotationZ((i * Math.PI) / 6).setPosition(0, 18.2, 4.72), () => m.box("iron", 0.12, 0.45, 0.06, 0, 1.45, 0));
      m.with(new T.Matrix4().makeRotationZ(-0.6).setPosition(0, 18.2, 4.75), () => m.box("iron", 0.16, 1.7, 0.06, 0, -0.2, 0));
      m.with(new T.Matrix4().makeRotationZ(1.1).setPosition(0, 18.2, 4.75), () => m.box("iron", 0.2, 1.2, 0.06, 0, -0.2, 0));
      m.gable("stone", 9, 7, 0.8, 0, 24, 3.7);
    });
  m.gable("stone", 9, 7, 0.8, 0, 24, -4.5);
  m.roof(9, 9, 7, 0, 24, 0, 0.2);
  m.with(new T.Matrix4().makeRotationY(Math.PI / 2), () => m.roof(9, 9, 7, 0, 24, 0, 0.2));
  for (const cx of [-1, 1]) for (const cz of [-1, 1]) {
    m.faceted("trim", [[1, -14], [0.9, 0], [0.9, 27], [1.1, 27.2], [1.1, 27.7]], 8, cx * 4.5, 0, cz * 4.5, Math.PI / 8);
    m.faceted("slate", [[1.2, 0], [0.04, 7]], 8, cx * 4.5, 27.7, cz * 4.5, Math.PI / 8);
  }
}

/** The largest tower: a plain drum of small windows under a wide head and an enormous cone. */
function drumTower(m: Mason) {
  const r = 12;
  m.lathe("stone", [[r * 1.1, -22], [r * 1.03, -4], [r, 0], [r, 46]], 72);
  m.band(r, 0.5, 0.5, 0.8, 72);
  m.band(r, 20, 0.45, 0.6, 72);
  towerWindows(m, r, [5, 10.5, 15.5], 18, 0.7, 1.7);
  towerWindows(m, r, [23, 27.6, 32.2, 36.8, 41.2], 18, 0.7, 1.5);
  m.corbelRing(r, 47.2, 1.35, 46);
  m.lathe("trim", [[r, 46], [r + 1.35, 47.1], [r + 1.35, 47.6]], 72);
  m.lathe("stone", [[r + 1.2, 47.4], [r + 1.2, 55]], 72);
  towerWindows(m, r + 1.2, [50], 18, 0.6, 1.4);
  m.band(r + 1.2, 54.6, 0.5, 0.7, 72);
  m.cone(r + 2, 48, 55, 72);
  m.lucarnes(r + 2, 48, 55, [0.05, 0.15, 0.25, 0.35, 0.45, 0.55], 18, 0.85);
}

/** The wall between the drum tower and the gorge, with its great open arch. */
function curtain(m: Mason) {
  const [w, h, d] = [32, 24, 12];
  const open = lancet(7.5, 9, 0.85, 12).map(([a, b]): Pt => [a + 4, b + 3.4]);
  m.slab("stone", [[-w / 2, -26], [w / 2, -26], [w / 2, h], [-w / 2, h]], 2, 0, 0, d / 2 - 2, [open]);
  m.voussoirs(7.5, 9, 0.85, 0.8, 0.35, 4, 3.4, d / 2, 11);
  m.box("stone", w, h + 26, d - 5, 0, -26, -2.5);
  m.tracery(6.4, 11.5, 3, 4, 4.4, d / 2 - 4.8, 0.8);
  m.box("trim", 8, 0.6, 5, 4, 2.9, d / 2 - 2.4);
  for (const x of [-13, -9.5, -6, -2.8, 11.5, 14]) {
    m.lancet(0.8, 2.2, x, 17.5, d / 2, lit());
    if (x < -1 || x > 9) m.lancet(0.8, 2, x, 10, d / 2, lit());
  }
  m.corbels(w, 0, h, d / 2, 0.8);
  m.box("trim", w, 1.1, 0.5, 0, h + 0.28, d / 2 + 0.5);
  m.battlements(w, 0, h + 1.3, d / 2 + 0.5, 0.5);
  m.roof(w, d, 10, 0, h, 0, -0.3);
  for (const [x, z] of [[-9, 1.5], [-1, -1], [9, 1]]) {
    m.box("stone", 1.8, 9, 1.5, x, h + 4, z);
    m.box("trim", 2.2, 0.5, 1.9, x, h + 13, z);
    m.lathe("lead", [[0.35, 0], [0.45, 1.4], [0.3, 1.5]], 8, x - 0.4, h + 13.5, z);
    m.lathe("lead", [[0.35, 0], [0.45, 1.4], [0.3, 1.5]], 8, x + 0.4, h + 13.5, z);
  }
}

/** Tall narrow arches over the gorge, an arcaded gallery, and the deck you walk in on. */
function viaduct(m: Mason) {
  const { from, to, z, wide } = DECK;
  const n = 11;
  const step = (to - from) / n;
  const clear = step - 1.35;
  const rise = archRise(clear, 0.62);
  for (const f of [0, 1])
    m.at((from + to) / 2, 0, z, f * Math.PI, () => {
      const half = (to - from) / 2;
      const holes = Array.from({ length: n }, (_, i) => lancet(clear, 30, 0.62, 8).map(([a, b]): Pt => [a - half + step * (i + 0.5), b - 33.4 - rise + 0.4]));
      // The face over the piers, one arch for each bay.
      m.slab("stone", [[-half, -33.5], [half, -33.5], [half, -0.6], [-half, -0.6]], 0.9, 0, 0, wide / 2 - 0.9, holes.map((h) => h.map(([a, b]): Pt => [a, Math.max(b, -33.4)])));
      for (let i = 0; i < n; i++) {
        const cx = -half + step * (i + 0.5);
        const top = -3.4 - rise + 0.4;
        m.at(cx, top - 0.02, wide / 2, 0, () => m.voussoirs(clear, 0.02, 0.62, 0.42, 0.12, 0, 0, 0, 7));
        m.box("trim", 1.7, 0.4, 0.5, -half + step * i, top - 0.4, wide / 2);
      }
      for (let i = 0; i <= n; i++) {
        const x = -half + step * i;
        m.box("trim", 1.0, 32, 1.3, x, -34, wide / 2 + 0.35);
        m.quad("trim", [x - 0.5, -2, wide / 2 + 1], [x + 0.5, -2, wide / 2 + 1], [x + 0.5, -0.9, wide / 2], [x - 0.5, -0.9, wide / 2], [[0, 0], [1, 0], [1, 1.4], [0, 1.4]]);
      }
      // The parapet: small round-headed openings between a kerb and a coping.
      m.box("trim", 2 * half, 0.45, 1, 0, -0.6, wide / 2 - 0.1);
      const small = Math.round((2 * half) / 1.15);
      const s = (2 * half) / small;
      m.slab("trim", [[-half, 0], [half, 0], [half, 1.05], [-half, 1.05]], 0.34, 0, -0.15, wide / 2 - 0.2, Array.from({ length: small }, (_, i) => lancet(s * 0.62, 0.42, 0.6, 5).map(([a, b]): Pt => [a - half + s * (i + 0.5), b + 0.14])));
      m.box("trim", 2 * half, 0.2, 0.62, 0, 0.9, wide / 2 - 0.03);
      for (let i = 0; i <= n; i++) {
        const x = -half + step * i;
        m.box("trim", 0.8, 1.75, 0.8, x, -0.2, wide / 2 - 0.03);
        m.faceted("trim", [[0.66, 0], [0.62, 0.15], [0.04, 0.75]], 4, x, 1.55, wide / 2 - 0.03, Math.PI / 4);
        // Between the piers, a stone trough of flowers on the coping.
        if (i < n) m.box("rubble", step - 1.3, 0.3, 0.56, x + step / 2, 1.1, wide / 2 - 0.03);
      }
    });
  for (let i = 0; i <= n; i++) m.box("stone", 1.35, 33, wide - 0.6, from + step * i, -34, z);
  // The vault under the deck, dark from below, and the paving on top.
  m.box("stone", to - from, 2.6, wide - 1.8, (from + to) / 2, -3.2, z);
  m.box("floor", to - from + 2, 0.7, wide - 0.7, (from + to) / 2, -0.7, z);
  // The way in is a circuit: two wires cut into the paving, with a gate every few steps.
  m.at(0, 0, z, 0, () => onFloor(m, 0.012, () => circuit(m, "wire", to - 1, from + 0.6, 0, 1.5, 0.8, [[0.1, "H"], [0.24, "cx"], [0.4, "X", 1], [0.52, "T"], [0.66, "cx", 1], [0.8, "Z"], [0.8, "Y", 1]], 0, Math.PI / 2)));
  for (let i = 1; i < n; i += 2)
    for (const s of [-1, 1]) lamp(m, from + step * i, 2.2, z + s * (wide / 2 - 0.03));
}

/** An iron lantern on a stone post. */
export function lamp(m: Mason, x: number, y: number, z: number) {
  m.lathe("iron", [[0.12, 0], [0.05, 0.1], [0.05, 0.75], [0.2, 0.8], [0.26, 0.85]], 8, x, y, z);
  m.faceted("iron", [[0.36, 0], [0.4, 0.05], [0.05, 0.4], [0.02, 0.6]], 6, x, y + 1.42, z);
  for (let i = 0; i < 6; i++) m.at(x, y + 0.85, z, (i / 6) * Math.PI * 2, () => {
    m.pane(0.24, 0.55, 0, 0, 0.215, 1.25);
    m.box("iron", 0.035, 0.6, 0.035, 0.14, 0, 0.21);
  });
}

/** Two turrets and a deep arch: the way in. Built facing +z here, turned to face the viaduct. */
function gatehouse(m: Mason) {
  const [w, h] = [13, 15];
  const door = lancet(4.6, 4, 1, 16);
  m.slab("stone", [[-w / 2, -24], [w / 2, -24], [w / 2, h], [-w / 2, h]], 2.2, 0, 0, -2.2, [door.map(([a, b]): Pt => [a, b + 0.001])]);
  // Orders of moulding, each set further back, as on a cathedral door.
  m.voussoirs(5.7, 4, 1, 0.62, 0.25, 0, 0, 0, 10, "trim", 21);
  for (const [i, inset] of [0, 0.28, 0.56].entries()) m.slab("trim", lancet(5.7 - i * 0.36, 4, 1, 16), 0.3, 0, 0, -0.3 - inset, [lancet(5.34 - i * 0.36, 4, 1, 16).map(([a, b]): Pt => [a, Math.max(b, 0.01)])]);
  for (const s of [-1, 1])
    for (const k of [0, 1]) m.lathe("trim", [[0.2, 0], [0.2, 0.25], [0.12, 0.35], [0.12, 3.6], [0.22, 3.9], [0.22, 4.05]], 10, s * (2.78 - k * 0.2), 0, 0.12 - k * 0.3);
  // Over the arch: a row of niches, a great shield, windows and teeth.
  m.box("trim", w, 0.4, 0.5, 0, 9.3, 0.1);
  for (let i = -2; i <= 2; i++) if (i) m.lancet(0.95, 2.9, i * 1.75, 10.2, 0, i % 2 ? 0.9 : 0.5);
  m.slab("trim", [[0, -1.5], [0.85, -0.6], [1, 0.9], [0, 1.15], [-1, 0.9], [-0.85, -0.6]], 0.35, 0, 11.7, 0);
  for (let i = 0; i < 3; i++) {
    const g = new T.TorusGeometry(0.62, 0.035, 6, 40).scale(1, 0.36, 1).rotateZ((i * Math.PI) / 3 + Math.PI / 2);
    m.add("glow", g, 0, 11.75, 0.4);
  }
  m.add("glow", new T.SphereGeometry(0.1, 12, 10), 0, 11.75, 0.4);
  m.corbels(w - 1, 0, h, 0, 0.7, 0.9);
  m.box("trim", w - 1, 1.1, 0.4, 0, h + 0.28, 0.5);
  m.battlements(w - 1, 0, h + 1.35, 0.5, 0.42, 0.9, 1);
  m.box("lead", w - 0.6, 0.3, 10.6, 0, h - 0.3, -5.7);
  for (const s of [-1, 1]) {
    m.box("stone", 3.4, h + 24, 9, s * 4.8, -24, -6.6);
    // The flanks end in the same corbels and teeth as the front.
    m.at(s * 6.5, 0, -6, (s * Math.PI) / 2, () => {
      m.corbels(10, 0, h, 0, 0.7, 0.9);
      m.box("trim", 10.4, 1.1, 0.4, 0, h + 0.28, 0.5);
      m.battlements(10.4, 0, h + 1.35, 0.5, 0.42, 0.9, 1);
    });
    m.at(s * 5.9, 0, 0.2, 0, () => turret(m, 2.5, 21, 13, { foot: 24, head: 0.45, floors: 3, around: 6 }));
    m.at(s * 3.45, 3.2, 0.35, 0, () => {
      m.box("iron", 0.1, 0.1, 0.6, 0, 0, 0);
      m.faceted("iron", [[0.12, 0], [0.24, 0.35], [0.26, 0.4]], 6, 0, 0, 0.35);
    });
  }
}

/** The long church-like range: an aisle, a clerestory above it, and round-headed windows by the dozen. */
function nave(m: Mason) {
  const L = 40;
  m.box("stone", L, 30, 9, 0, -18, 0);
  m.box("stone", L, 23, 9, 0, 0, -7);
  m.roof(L, 9, 7.5, 0, 23, -7, 0.4);
  // The lean-to roof of the aisle.
  m.quad("slate", [-L / 2, 11.8, 5], [L / 2, 11.8, 5], [L / 2, 16, -2.6], [-L / 2, 16, -2.6], [[0, 0], [L, 0], [L, 8.6], [0, 8.6]]);
  const n = 9;
  const bay = L / n;
  for (let i = 0; i < n; i++) {
    const x = -L / 2 + bay * (i + 0.5);
    m.lancet(1.5, 3.6, x, 6.6, 4.5, lit(), 0.32);
    m.lancet(1.2, 2.6, x, 1.6, 4.5, lit(), 0.28);
    m.lancet(1.3, 3.2, x, 18, -2.5, lit(), 0.3);
    m.box("trim", 1.1, 12, 1.1, x - bay / 2, 0, 5);
    m.quad("trim", [x - bay / 2 - 0.55, 12, 5.55], [x - bay / 2 + 0.55, 12, 5.55], [x - bay / 2 + 0.55, 13.2, 4.5], [x - bay / 2 - 0.55, 13.2, 4.5], [[0, 0], [1.1, 0], [1.1, 1.6], [0, 1.6]]);
    m.box("trim", 0.8, 8, 0.5, x - bay / 2, 15.6, -2.3);
  }
  m.box("trim", L, 0.4, 0.5, 0, 5.6, 4.7);
  m.box("trim", L, 0.5, 0.6, 0, 11.4, 4.7);
  m.corbels(L, 0, 22.8, -2.5, 0.5, 0.8);
  // A low cloister range in front, its wall arcaded.
  m.box("stone", L + 6, 22, 6, 4, -18, 11);
  m.roof(L + 6, 6, 2.4, 4, 4, 11, 0.4);
  for (let i = 0; i < 18; i++) m.lancet(1.1, 2.3, -L / 2 + 3 + i * 2.35, 0.9, 14, lit());
}

function transept(m: Mason) {
  const [w, h] = [14, 23];
  m.box("stone", w, h + 20, 26, 0, -20, -13);
  m.gable("stone", w, 8.5, 0.9, 0, h, -0.9);
  m.with(new T.Matrix4().makeRotationY(Math.PI / 2).setPosition(0, h, -13), () => m.roof(26, w, 8.5, 0, 0, 0, 0.2));
  m.tracery(6, 12, 4, 0, 8.4, 0, 1);
  m.voussoirs(2.6, 2.6, 0.9, 0.5, 0.3, 0, 0, 0, 6);
  m.glaze(lancet(2.6, 2.6, 0.9), 0, 0, 0.03, 0.22);
  for (const x of [-4.6, 4.6]) {
    m.lancet(1.4, 3.4, x, 1.6, 0, lit(), 0.3);
    m.lancet(1, 3, x, 11, 0, lit());
  }
  m.box("trim", w, 0.45, 0.5, 0, 7.2, 0.15);
  for (let i = 0; i < 10; i++) m.lancet(0.55, 1.7, -4.95 + i * 1.1, h - 1.2 + 0.6, 0.01, i % 3 ? 0.1 : 0.7, 0.12);
  m.at(w / 2, 0, 0, 0, () => turret(m, 2.3, 27, 15, { foot: 20, head: 0.35, floors: 4, around: 6 }));
  m.at(-w / 2, 0, 0, 0, () => turret(m, 1.7, 26, 10, { foot: 20, head: 0.25, floors: 4, around: 5 }));
}

/** The tallest tower, square and bare, with a stair turret hanging from its top corner. */
function tallTower(m: Mason) {
  const [w, h] = [12.5, 84];
  m.box("stone", w, h + 16, w, 0, -16, 0);
  for (let f = 0; f < 4; f++)
    m.at(0, 0, 0, (f * Math.PI) / 2, () => {
      for (let i = 0; i < 9; i++) for (const x of [-3.2, 0, 3.2]) if (rnd() > 0.35) m.lancet(0.75, 1.9, x, 14 + i * 7.2, w / 2, lit());
      m.box("trim", w + 0.8, 0.5, 0.5, 0, 34, w / 2 + 0.1);
      m.box("trim", w + 0.8, 0.5, 0.5, 0, 62, w / 2 + 0.1);
      m.corbels(w, 0, h, w / 2, 1);
      m.box("stone", w + 2, 5, 0.6, 0, h + 0.2, w / 2 + 0.7);
      m.battlements(w + 2, 0, h + 5.2, w / 2 + 0.7, 0.6, 1.1, 1.5);
      m.lancet(1.6, 4.4, -3, h - 6.5, w / 2, 0.9, 0.35);
      m.lancet(1.6, 4.4, 3, h - 6.5, w / 2, 0.9, 0.35);
      for (const c of [-1, 1]) m.box("trim", 1.2, h, 0.6, c * (w / 2 - 0.5), 0, w / 2 + 0.2);
    });
  m.at(0, h, 0, 0, () => {
    m.box("stone", 8, 12, 8, 0, 0, 0);
    m.gable("stone", 8, 7, 8, 0, 12, -4);
    m.roof(8, 8, 7.4, 0, 12, 0, 0.3);
    for (const x of [-2, 2]) m.lancet(1, 3, x, 7.4, 4, 0.9);
  });
  const hang = (x: number, z: number, r: number, drop: number, up: number, cone: number) =>
    m.at(x, h, z, 0, () => {
      m.lathe("stone", [[0.1, -drop - r * 2.2], [r * 0.6, -drop - r], [r, -drop], [r, up]], 24);
      m.band(r, -drop, 0.25, 0.4, 24);
      m.band(r, up - 1.2, 0.3, 0.4, 24);
      towerWindows(m, r, [-drop + 3, up - 5], 6, 0.6, 1.8);
      m.cone(r + 0.4, cone, up, 24);
    });
  hang(w / 2 + 0.4, w / 2 + 0.4, 2.5, 17, 11, 17);
  hang(-w / 2 - 0.2, w / 2 + 0.2, 1.8, 9, 7, 12);
  hang(-w / 2, -w / 2, 1.8, 6, 9, 13);
}

/** A covered timber footbridge on a forest of struts, from the far end of the castle to the hill. */
function footbridge(m: Mason, length: number) {
  const n = Math.round(length / 3.4);
  const s = length / n;
  const deep = (i: number) => 5 + 23 * Math.sin((Math.PI * Math.min(n, Math.max(0, i))) / n) ** 0.8;
  m.box("wood", length, 0.35, 3.4, 0, -0.35, 0);
  const strut = (a: number[], b: number[], t = 0.22) => m.beam("wood", a, b, t);
  for (let i = 0; i <= n; i++) {
    const x = -length / 2 + s * i;
    for (const z of [-1.6, 1.6]) {
      strut([x, 0, z], [x, 3, z], 0.24);
      strut([x, -deep(i), z * 1.25], [x, 0, z], 0.3);
      if (i < n) {
        strut([x, 1.05, z], [x + s, 1.05, z], 0.14);
        for (let y = 0; y < Math.max(deep(i), deep(i + 1)) - 2; y += 5.5) {
          const low = (j: number) => -Math.min(deep(j), y + 5.5);
          strut([x, -Math.min(deep(i), y), z * 1.1], [x + s, low(i + 1), z * 1.15], 0.18);
          strut([x + s, -Math.min(deep(i + 1), y), z * 1.1], [x, low(i), z * 1.15], 0.18);
        }
        for (let q = 1; q < 6; q++) strut([x + (s * q) / 6, 0, z], [x + (s * q) / 6, 1.05, z], 0.07);
      }
    }
  }
  m.roof(length, 3.6, 3.4, 0, 3, 0, 0.5);
  for (let i = 2; i < n; i += 4) m.at(-length / 2 + s * i, 3.6, 0, 0, () => {
    m.gable("wood", 1.5, 1.7, 1.6, 0, 0, 0.4);
    m.pane(0.4, 0.6, 0, 0.2, 2.02, 0.8);
  });
  m.at(0, 6, 0, 0, () => {
    m.faceted("wood", [[0.7, 0], [0.7, 1.4]], 4, 0, 0, 0, Math.PI / 4);
    m.faceted("slate", [[1, 0], [0.04, 3]], 4, 0, 1.4, 0, Math.PI / 4);
  });
}

function boathouse(m: Mason) {
  m.box("stone", 9, 8, 7, 0, -2, 0);
  m.gable("stone", 7, 6, 0.6, 0, 0, 0);
  m.roof(9, 7, 6.5, 0, 6, 0, 0.6);
  m.voussoirs(4, 1.6, 0.8, 0.45, 0.3, 0, -0.4, 3.5, 6);
  m.glaze(lancet(4, 1.6, 0.8), 0, -0.4, 3.53, 0.7);
  m.box("wood", 3, 0.3, 9, 5.6, -0.8, 5);
  for (let i = 0; i < 4; i++) m.box("wood", 0.25, 4, 0.25, 6.9, -3.6, 1 + i * 2.6);
  lamp(m, 6.9, 0, 9);
}

/* The ground ---------------------------------------------------------------------------------- */

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
function hash(x: number, y: number) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function noise(x: number, y: number) {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [f, g] = [x - i, y - j];
  const [u, v] = [f * f * (3 - 2 * f), g * g * (3 - 2 * g)];
  return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v;
}
const ridged = (x: number, y: number) => {
  let [sum, amp, f] = [0, 0.5, 1];
  for (let i = 0; i < 5; i++) {
    sum += amp * (1 - Math.abs(noise(x * f, y * f) * 2 - 1));
    amp *= 0.5;
    f *= 2.1;
  }
  return sum;
};
/** Signed distance to a rounded box, negative inside. */
const slabDistance = (x: number, z: number, cx: number, cz: number, hx: number, hz: number, r: number) => {
  const [dx, dz] = [Math.abs(x - cx) - hx + r, Math.abs(z - cz) - hz + r];
  return Math.hypot(Math.max(dx, 0), Math.max(dz, 0)) + Math.min(Math.max(dx, dz), 0) - r;
};

/** The turns of the stair from the terrace down to the boathouse. */
const STEPS: [number, number, number][] = [[-72, -1, 27], [-86, -8.5, 32], [-72, -16, 38], [-85, -23.5, 44], [-72, -31, 49], [-63, -40, 54]];

export function ground(x: number, z: number): number {
  const rough = ridged(x * 0.035 + 7, z * 0.035 + 3);
  const fine = ridged(x * 0.13, z * 0.13);
  const spur = ridged(x * 0.075 + 31, z * 0.05 + 12);
  const left = slabDistance(x, z, -58, -6, 47, 27, 22);
  const right = slabDistance(x, z, 84, -14, 54, 27, 20);
  const back = slabDistance(x, z, 14, -48, 100, 26, 20);
  const d = Math.min(left, right, back) + (rough - 0.5) * 13 + (spur - 0.55) * 15 + (fine - 0.5) * 4;
  // Cliffs: flat on top, a broken scarp, then a skirt of fallen rock into the water.
  const scarp = 1 - smooth(-1, 15, d);
  const skirt = 1 - smooth(6, 46, d);
  let y = WATER - 10 + scarp * 30 + skirt * (20 + (rough - 0.4) * 20 + (spur - 0.5) * 12) + (fine - 0.5) * 4 * (1 - scarp * 0.8);
  // Ledges: rock breaks in steps.
  const step = 5.5;
  const s = (y + fine * 5) / step;
  y = y * 0.55 + ((Math.floor(s) + smooth(0.25, 0.75, s - Math.floor(s))) * step - fine * 5) * 0.45;
  const top = -1.2 + (fine - 0.5) * 0.8;
  if (d < 4) y = Math.max(y, top * (1 - smooth(-2, 4, d)) + y * smooth(-2, 4, d));
  y = Math.min(y, top + smooth(-30, -70, z) * 4);
  // The hill behind, and the far shore the footbridge crosses to.
  const hill = Math.exp(-(((x - 26) / 24) ** 2) - ((z + 92) / 26) ** 2) * (44 + rough * 14);
  const far = Math.exp(-(((x - 205) / 34) ** 2) - ((z + 22) / 40) ** 2) * (44 + rough * 18);
  y = Math.max(y, y + hill, WATER - 10 + far * 1.25);
  // Keep the gorge open under the viaduct.
  const gorge = Math.exp(-(((x - 6 - z * 0.12) / 12) ** 2)) * smooth(-14, -2, z);
  y -= gorge * Math.max(0, y + 34) * 0.96;
  // Rock rises to carry the stair.
  if (x < -50 && z > 18)
    for (let i = 0; i + 1 < STEPS.length; i++) {
      const [[ax, ay, az], [bx, by, bz]] = [STEPS[i], STEPS[i + 1]];
      const t = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2)));
      const off = Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t);
      const deck = ay + (by - ay) * t - 1.3;
      if (off < 2.4) y = Math.min(y, deck);
      y = Math.max(y, deck - Math.max(0, off - 1.6) * (1.5 + fine));
    }
  return y;
}

async function terrain(materials: Materials, small: boolean): Promise<{ mesh: T.Mesh; land: Land }> {
  const [w, d] = [420, 260];
  const [nx, nz] = small ? [240, 148] : [340, 210];
  const g = new T.PlaneGeometry(w, d, nx, nz).rotateX(-Math.PI / 2);
  g.translate(50, 0, -20);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    if (i % 4000 === 0) await rest();
    p.setY(i, ground(p.getX(i), p.getZ(i)));
  }
  g.computeVertexNormals();
  // Plants are set down on the ground as it was cut, which also spares working it out again.
  const height = (x: number, z: number) => {
    const [u, v] = [Math.min(nx - 1.001, Math.max(0, ((x - 50) / w + 0.5) * nx)), Math.min(nz - 1.001, Math.max(0, ((z + 20) / d + 0.5) * nz))];
    const [i, j] = [Math.floor(u), Math.floor(v)];
    const at = (a: number, b: number) => p.getY(b * (nx + 1) + a);
    return (at(i, j) * (1 - u + i) + at(i + 1, j) * (u - i)) * (1 - v + j) + (at(i, j + 1) * (1 - u + i) + at(i + 1, j + 1) * (u - i)) * (v - j);
  };
  const steep = (x: number, z: number) => Math.hypot(height(x + 1.4, z) - height(x - 1.4, z), height(x, z + 1.4) - height(x, z - 1.4)) / 2.8;
  return { mesh: new T.Mesh(g, materials.rock), land: { height, steep } };
}

/** The steps cut down the cliff from the terrace to the boathouse. */
function cliffSteps(m: Mason) {
  for (let i = 0; i + 1 < STEPS.length; i++) {
    const [a, b] = [new T.Vector3(...STEPS[i]), new T.Vector3(...STEPS[i + 1])];
    const flat = Math.hypot(b.x - a.x, b.z - a.z);
    m.at(a.x, a.y, a.z, Math.atan2(-(b.z - a.z), b.x - a.x), () => {
      const n = Math.round(Math.abs(b.y - a.y) / 0.45);
      for (let k = 0; k < n; k++) m.box("trim", flat / n + 0.02, 2.4, 2.2, (flat * (k + 0.5)) / n, ((b.y - a.y) * (k + 1)) / n - 2.4, 0);
      for (const z of [-1.25, 1.25]) {
        m.slab("stone", [[0, -2.2], [flat, b.y - a.y - 2.2], [flat, b.y - a.y + 0.75], [0, 0.75]], 0.3, 0, 0, z - 0.15);
        m.slab("trim", [[0, 0.75], [flat, b.y - a.y + 0.75], [flat, b.y - a.y + 0.92], [0, 0.92]], 0.44, 0, 0, z - 0.22);
      }
      m.box("stone", 3, 3, 3, 0, -3, 0);
      for (const [x, z] of [[-1.3, -1.3], [-1.3, 1.3]]) {
        m.box("trim", 0.5, 1.4, 0.5, x, 0, z);
        m.faceted("trim", [[0.42, 0], [0.03, 0.5]], 4, x, 1.4, z, Math.PI / 4);
      }
    });
  }
}

/* The sky and the water ------------------------------------------------------------------------ */

const SKY = /* glsl */ `
${NOISE}${DAY}
vec3 heaven(vec3 d){
  float up = max(d.y, 0.);
  vec3 c = mix(airLow, airHigh, pow(smoothstep(0., .62, up), .55));
  // The colour gathers round the sun and along the horizon beneath it.
  float s = max(dot(d, airSun), 0.);
  c += airGlow * (pow(s, 350.) * 1.6 + pow(s, 28.) * .5 + pow(s, 5.) * .3 * exp(-up * 3.5));
  float m = max(dot(d, airMoon), 0.);
  c += vec3(.35,.45,.62) * (pow(m, 600.) * .5 + pow(m, 24.) * .16 + pow(m, 5.) * .055) * airNight;
  // A band of far stars, then the near ones.
  float band = exp(-pow(dot(d, normalize(vec3(.55,.45,-.35))) * 3.4, 2.));
  return c + vec3(.10,.11,.17) * band * fbm(d * 7.) * smoothstep(.05, .4, up) * airNight;
}
float stars(vec3 d){
  float s = 0.;
  for (int k = 0; k < 2; k++) {
    vec3 p = d * (k == 0 ? 130. : 260.); vec3 i = floor(p);
    float r = h31(i + float(k) * 17.);
    if (r > .985) { vec3 at = i + .5 + (vec3(h31(i+1.), h31(i+2.), h31(i+3.)) - .5) * .6;
      s += smoothstep(.42, .0, length(p - at)) * (r - .985) * 66. * (.75 + .25 * sin(time * (1. + r * 3.) + r * 900.)) * (k == 0 ? 1.4 : .6); }
  }
  return s * smoothstep(.02, .2, d.y);
}
vec4 clouds(vec3 d){
  if (d.y < .02) return vec4(0.);
  vec2 p = d.xz / (d.y + .12) * .9 + vec2(time * .006, 0.);
  float n = fbm(vec3(p * 1.1, time * .006)) + .35 * fbm(vec3(p * 3.6, 4.));
  float a = smoothstep(.62, .95, n) * smoothstep(.02, .16, d.y) * .8;
  vec3 dark = mix(airHigh * .8 + airHaze * .45, vec3(.035,.055,.10), airNight);
  vec3 bright = airGlow * (.35 + 1.1 * pow(max(dot(d, airSun), 0.), 3.)) + airLow * .45;
  bright = mix(bright, vec3(.42,.5,.62) * pow(max(dot(d, airMoon), 0.), 6.) * .8, airNight);
  // Thin edges are lit through; thick middles stay in shade.
  return vec4(dark + bright * (1.25 - smoothstep(.62, 1.05, n)) , a);
}`;

export function makeSky() {
  const mesh = new T.Mesh(
    new T.SphereGeometry(1900, 48, 32),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: day,
      vertexShader: "varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
      fragmentShader: `varying vec3 vDir; ${SKY}
      void main(){
        vec3 d = normalize(vDir);
        vec3 c = heaven(d);
        if (airNight > .02) c += vec3(.85,.9,1.) * stars(d) * airNight;
        c += vec3(9.,5.2,2.4) * (airGlow.r + .15) * smoothstep(.99955, .99975, dot(d, airSun)) * (1. - airNight);
        float m = dot(d, airMoon);
        float disc = smoothstep(.99935, .99945, m);
        if (disc > 0.) {
          vec3 q = (d - airMoon * m) * 60.;
          float seas = fbm(q * 1.3 + 5.);
          // By day the moon is a pale ghost.
          c = mix(c, mix(c + .16, vec3(1.9,1.85,1.7), airNight) * (.62 + .45 * smoothstep(.3, .62, seas)), disc * (.35 + .65 * airNight));
        }
        vec4 k = clouds(d);
        gl_FragColor = vec4(mix(c, k.rgb, k.a), 1.);
      }`,
    }),
  );
  mesh.renderOrder = -1;
  mesh.frustumCulled = false;
  return mesh;
}

/** A mirror for the castle and the sky, broken by moving ripples. */
export class Lake {
  readonly mesh: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>;
  private target: T.WebGLRenderTarget;
  private ripples: T.WebGLRenderTarget;
  /** Rings spreading from where something has touched the water: x, z, when, and how hard. */
  private wakes = Array.from({ length: 10 }, () => new T.Vector4(0, 0, -99, 0));
  private next = 0;
  private eye = new T.PerspectiveCamera();
  private flip = new T.Matrix4();

  constructor(renderer: T.WebGLRenderer, size: number) {
    this.target = new T.WebGLRenderTarget(size, Math.round(size * 0.6), { type: T.HalfFloatType });
    // The slope of a choppy patch of water that meets itself at every edge: waves of whole-number counts.
    this.ripples = bake(
      renderer,
      256,
      `void main(){ vec2 g = vec2(0.);
        for (int i = 0; i < 40; i++) { float f = float(i); float a = h31(vec3(f, 1., 7.)) * 6.2832; float n = 2. + pow(h31(vec3(f, 5., 2.)), 1.6) * 22.;
          vec2 k = floor(vec2(cos(a), sin(a)) * n + .5); float w = length(k); if (w < 1.) continue;
          float ph = dot(k, at) * 6.28318 + h31(vec3(f, 3., 3.)) * 6.2832; g += k / w * cos(ph) * exp(sin(ph) - 1.) / pow(w, .35); }
        gl_FragColor = vec4(g * .22, 0., 1.); }`,
      true,
    );
    this.ripples.texture.anisotropy = 4;
    this.mesh = new T.Mesh(
      new T.PlaneGeometry(3000, 3000).rotateX(-Math.PI / 2),
      new T.ShaderMaterial({
        uniforms: { ...day, wakes: { value: this.wakes }, woken: { value: 0 }, mirror: { value: this.target.texture }, ripples: { value: this.ripples.texture }, flip: { value: this.flip } },
        vertexShader: "uniform mat4 flip; varying vec4 vUv4; varying vec3 vAt; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vAt = w.xyz; vUv4 = flip * w; gl_Position = projectionMatrix * viewMatrix * w; }",
        fragmentShader: `uniform vec4 wakes[10]; uniform float woken; uniform sampler2D mirror, ripples; varying vec4 vUv4; varying vec3 vAt; ${NOISE}${DAY}${AIR}
        void main(){
          vec3 toEye = cameraPosition - vAt; float far = length(toEye); vec3 v = toEye / far;
          // Three sheets of ripples slide over one another, so the pattern never repeats itself.
          vec2 g = texture2D(ripples, vAt.xz * .021 + time * vec2(.010, .006)).xy
                 + texture2D(ripples, vAt.zx * .057 - time * vec2(.013, .017)).xy * .75
                 + texture2D(ripples, vAt.xz * .19 + time * vec2(-.045, .030)).xy * .5 * (1. - smoothstep(30., 160., far));
          // Gusts darken one part of the lake while another lies still.
          float gust = .3 + .9 * smoothstep(.3, .75, n3(vec3(vAt.xz * .012 + time * .02, time * .04)));
          g *= gust;
          float foam = 0.;
          if (woken > .5) for (int i = 0; i < 10; i++) { vec4 w = wakes[i]; float age = time - w.z; if (age < 0. || age > 7.) continue;
            vec2 to = vAt.xz - w.xy; float d = length(to); if (d > 26.) continue;
            // A train of waves behind a front that slows and flattens as it spreads.
            float front = d - age * (3.4 - age * .12), ring = sin(front * 3.4) * exp(-front * front * .22) * exp(-age * .55) * w.w / (1. + d * .12);
            g += to / max(d, .1) * ring * 5.; foam += exp(-d * d / (.5 + age * .9)) * exp(-age * 1.1) * w.w; }
          vec3 n = normalize(vec3(-g.x * .12, 1., -g.y * .12));
          vec2 uv = vUv4.xy / vUv4.w + n.xz * vec2(.16, .34) * min(1., 40. / far + .22);
          vec3 seen = texture2D(mirror, clamp(uv, .002, .998)).rgb;
          float fres = .05 + .95 * pow(1. - max(dot(v, n), 0.), 4.2);
          vec3 deep = mix(vec3(.010,.028,.032), vec3(.004,.012,.022), airNight) * (.4 + dot(airFill, vec3(.8)));
          vec3 c = mix(deep, seen * vec3(.86,.93,1.), clamp(fres * 1.12, 0., 1.));
          // A path of glints under the sun, and under the moon at night.
          vec3 back = reflect(-v, normalize(vec3(-g.x * .3, 1., -g.y * .3)));
          c += airGlow * pow(max(dot(back, normalize(airSun + vec3(0., .04, 0.))), 0.), 260.) * 4. * step(-.02, airSun.y);
          c += vec3(.8,.86,1.) * pow(max(dot(back, airMoon), 0.), 240.) * 1.3 * airNight;
          // The viaduct's arches act as slits: two sets of ripples meet on the water and interfere.
          vec2 s1 = vAt.xz - vec2(-6., 34.), s2 = vAt.xz - vec2(18., 34.);
          float r1 = length(s1 + g * .5), r2 = length(s2 + g * .5);
          float meet = cos(r1 * .55 - time * 1.1) + cos(r2 * .55 - time * 1.1);
          c += vec3(.10,.42,.38) * meet * meet * .16 * smoothstep(34., 52., vAt.z) * exp(-(r1 + r2) * .009) * (.4 + fres) * (.25 + .75 * airNight);
          c += (airKey * .4 + airFill) * min(.6, foam * .5) * smoothstep(.35, .7, n3(vec3(vAt.xz * 6., time * 1.5)));
          gl_FragColor = vec4(air(c, -toEye), 1.);
        }`,
      }),
    );
    this.mesh.position.y = WATER;
  }

  /** Something touches the water here. */
  touch(x: number, z: number, time: number, hard: number) {
    const last = this.wakes[(this.next + 9) % 10];
    if (time >= last.z && time - last.z < 4 && Math.hypot(x - last.x, z - last.y) < 2.6) return;
    this.wakes[this.next].set(x, z, time, hard);
    this.next = (this.next + 1) % 10;
    this.mesh.material.uniforms.woken.value = 1;
  }

  /** Draw the scene as seen from under the surface. */
  reflect(renderer: T.WebGLRenderer, scene: T.Scene, camera: T.PerspectiveCamera) {
    const eye = this.eye;
    eye.copy(camera);
    const at = new T.Vector3().setFromMatrixPosition(camera.matrixWorld);
    const look = new T.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).add(at);
    eye.position.set(at.x, 2 * WATER - at.y, at.z);
    eye.up.set(0, 1, 0);
    eye.lookAt(look.x, 2 * WATER - look.y, look.z);
    eye.updateMatrixWorld();
    eye.projectionMatrix.copy(camera.projectionMatrix);
    // `lookAt` keeps "up" up, so the picture is a mirror image: turn it over when it is read.
    this.flip.set(0.5, 0, 0, 0.5, 0, -0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(camera.projectionMatrix).multiply(camera.matrixWorldInverse);
    // Nothing below the surface may show in it. The near end of the view is tilted to lie on the water
    // (Lengyel's oblique clipping): a clipping plane would need a second copy of every shader.
    const plane = new T.Plane(new T.Vector3(0, 1, 0), -WATER + 0.1).applyMatrix4(eye.matrixWorldInverse);
    const e = eye.projectionMatrix.elements;
    const cut = new T.Vector4(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const corner = new T.Vector4((Math.sign(cut.x) + e[8]) / e[0], (Math.sign(cut.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
    cut.multiplyScalar(2 / cut.dot(corner));
    [e[2], e[6], e[10], e[14]] = [cut.x, cut.y, cut.z + 1, cut.w];
    this.mesh.visible = false;
    const kept = renderer.getRenderTarget();
    renderer.setRenderTarget(this.target);
    renderer.clear();
    renderer.render(scene, eye);
    renderer.setRenderTarget(kept);
    this.mesh.visible = true;
  }

  dispose() {
    this.target.dispose();
    this.ripples.dispose();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

/** `beyond` is what stands where the staircase hall goes, so it is taken away as the doors open. */
export async function makeOutside(renderer: T.WebGLRenderer, materials: Materials, small: boolean): Promise<{ group: T.Group; beyond: T.Object3D; moving: Moving; relief: T.WebGLRenderTarget }> {
  const m = new Mason();
  m.at(-6, 0, -8, 0, () => curtain(m));
  await rest();
  viaduct(m);
  m.at(GATE.x, 0, GATE.z, Math.PI / 2, () => gatehouse(m));
  m.box("stone", 7, 24, 11, -24.5, -24.2, 9);
  await rest();
  // Between the gorge and the central tower: round turrets, paired.
  m.at(12, 0, -9, 0, () => turret(m, 4.6, 36, 31, { foot: 26, head: 0.7, floors: 4, around: 8 }));
  m.at(18, 0, -12, 0, () => turret(m, 2.3, 45, 15, { foot: 20, head: 0, floors: 5, around: 5 }));
  await rest();
  m.at(26, 0, -3, 0, () => turret(m, 4.4, 32, 18, { foot: 26, head: 0.7, floors: 4, around: 8 }));
  m.at(37.5, 0, 12, 0, () => {
    turret(m, 5.6, 33, 24, { foot: 34, head: 0.95, floors: 4, around: 9 });
    m.lucarnes(6.9, 24, 33, [0.1], 6, 1.1);
  });
  await rest();
  m.at(50.5, 0, 6, 0, () => turret(m, 3.5, 34, 30, { foot: 24, head: 0.35, floors: 4, around: 7 }));
  // The range that ties them together.
  m.at(37, 0, -2, 0, () => {
    m.box("stone", 28, 48, 13, 0, -26, 0);
    m.roof(28, 13, 9, 0, 22, 0, 0.3);
    for (let i = 0; i < 6; i++) m.lancet(1.4, 6, -11.5 + i * 4.6, 10, 6.5, lit(), 0.3);
    m.corbels(28, 0, 22, 6.5, 0.6);
    m.battlements(28, 0, 22.3, 6.9, 0.45);
  });
  await rest();
  // The gate at the viaduct's landward end.
  m.at(33, 0, 10, -Math.PI / 2, () => {
    m.slab("stone", [[-5, -20], [5, -20], [5, 9], [-5, 9]], 2, 0, 0, -1, [lancet(4.4, 3.4, 1, 10).map(([a, b]): Pt => [a, b + 0.01])]);
    m.voussoirs(4.4, 3.4, 1, 0.5, 0.25, 0, 0, 1, 8);
    m.battlements(10, 0, 9, 0.6, 0.5);
  });
  m.at(62, 0, -17, 0, () => spired(m, 14, [22, 17, 13], 47, 3));
  await rest();
  m.at(68, 0, 8, 0, () => transept(m));
  m.at(49, 0, -42, 0, () => tallTower(m));
  await rest();
  m.at(97, 0, 0, 0, () => nave(m));
  await rest();
  m.at(108, 0, -22, 0, () => spired(m, 11, [18, 14, 12], 32, 2));
  m.at(124, 0, -4, 0, () => spired(m, 11.5, [18, 15, 12], 34, 2));
  m.box("stone", 13, 22, 13, 124, -21, -4);
  await rest();
  // Behind: the old keep and a scatter of cones to fill the skyline.
  m.at(-15, 0, -38, 0, () => {
    m.box("stone", 24, 38, 13, 0, -6, 0);
    m.roof(24, 13, 11, 0, 32, 0, 0.4);
    for (const s of [-1, 1]) m.at(s * 12, 32, 0, (s * Math.PI) / 2, () => m.gable("stone", 13, 11, 0.8, 0, 0, -0.8));
    for (let i = 0; i < 5; i++) m.lancet(1.3, 4, -9 + i * 4.5, 24, 6.5, lit(), 0.3);
    m.faceted("slate", [[1.7, 0], [0.05, 15]], 8, 0, 41.5, 0);
  });
  await rest();
  for (const [x, z, r, b, c] of [[2, -36, 4, 30, 18], [28, -34, 3.2, 40, 22], [76, -34, 3.6, 36, 27], [86, -30, 2.6, 34, 14], [-56, -24, 3, 34, 20]] as const)
    m.at(x, 0, z, 0, () => turret(m, r, b, c, { head: 0.4, around: 6 }));
  await rest();
  m.at(26, ground(26, -92) - 1, -92, 0, () => turret(m, 3.4, 15, 11, { foot: 6, head: 0.5, floors: 2 }));
  // A small domed pavilion at the end of the cloister.
  m.at(136, 0, 9, 0, () => {
    m.lathe("stone", [[4, -20], [4, 5]], 24);
    m.lathe("lead", [[4.4, 5], [4.3, 5.5], [3.9, 7.2], [2.8, 8.9], [1.2, 9.9], [0.4, 10.1], [0.4, 11.4], [0.05, 12.6]], 24);
    towerWindows(m, 4, [0.8], 8, 1.1, 3);
  });
  m.at(159, 1.2, -16, 0.06, () => footbridge(m, 52));
  m.at(133, 0, -16, 0, () => m.box("stone", 6, 24, 8, 0, -22.8, 0));
  await rest();
  cliffSteps(m);
  m.at(-60, WATER + 1.4, 58, 0.5, () => boathouse(m));

  const group = await m.buildSlowly(materials);
  // The great tower is a nucleus: electrons run round its spire.
  const moving = orbits(materials, 23, 0.11, [[0.42, 0.2], [-0.3, 0.52], [0.1, -0.5]]);
  moving.group.position.set(-34, 74, 0);
  group.add(moving.group, constellation(materials, new T.Vector3(-560, 560, -1000), 105));
  m.at(-34, 0, 0, 0, () => drumTower(m));
  await rest();
  m.at(-77, 0, -2, -0.42, () => greatHall(m));
  await rest();
  m.at(-51, 0, 13, 0.1, () => clockHouse(m));
  // The terrace before the clock, on an arcaded wall.
  m.at(-57, 0, 22, 0, () => {
    m.box("stone", 26, 22, 11, 0, -22, 0);
    m.box("floor", 26, 0.2, 11, 0, 0, 0);
    for (let i = 0; i < 9; i++) m.lancet(1.7, 3, -11.4 + i * 2.85, -4.4, 5.5, i % 4 ? 0.55 : 0.05, 0.3);
    m.battlements(26, 0, 0.1, 5.2, 0.5, 1, 1.1);
    m.box("trim", 26.4, 0.4, 0.5, 0, -0.4, 5.6);
    m.at(-13.5, -4, 4, 0, () => turret(m, 3.6, 9, 6.5, { foot: 18, head: 0.3, floors: 1, around: 7 }));
  });
  const beyond = await m.buildSlowly(materials);
  group.add(beyond);
  const { mesh, land } = await terrain(materials, small);
  group.add(mesh);
  group.traverse((o) => {
    if (o instanceof T.Mesh && o.name !== "glass") o.castShadow = o.receiveShadow = true;
  });
  await rest();
  group.add(...forest(land, small));
  await rest();
  const { from, to, z, wide } = DECK;
  const bay = (to - from) / 11;
  group.add(...garden(land, Array.from({ length: 11 }, (_, i) => i).flatMap((i) => [-1, 1].map((s) => ({ x: from + bay * i + 0.75, z: z + s * (wide / 2 - 0.03), y: 1.4, long: bay - 1.5 }))), small));
  const { mesh: peaks, relief } = mountains(renderer, small);
  group.add(peaks);
  return { group, beyond, moving, relief };
}
