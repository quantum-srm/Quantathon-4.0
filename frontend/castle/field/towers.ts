import * as T from "three";
import { type Mason, seeded } from "../kit";
import { TURF } from "../headland";
import { board, strap } from "./carpentry";
import type { Hung } from "./cloth";
import { TOWER_OUT, round, type Tower } from "./plan";

/** Split shingles in courses on a square roof, each its own width and a little out of line, some slipped and some gone. `line` is the roof's half-width at each height, from the eaves up. */
function shingles(m: Mason, line: [number, number][], r: () => number, small: boolean) {
  const [course, wide] = small ? [0.8, 0.75] : [0.44, 0.36];
  for (let s = 0; s + 1 < line.length; s++) {
    const [[w0, y0], [w1, y1]] = [line[s], line[s + 1]];
    const rows = Math.max(1, Math.round(Math.hypot(w1 - w0, y1 - y0) / course));
    for (let k = 0; k < rows; k++) {
      const at = (f: number) => [w0 + (w1 - w0) * f, y0 + (y1 - y0) * f];
      const [[lw, ly], [hw, hy]] = [at(k / rows), at(Math.min(1, (k + 1.3) / rows))];
      const n = Math.max(1, Math.round((2 * lw) / wide));
      for (let q = 0; q < n; q++) {
        if (r() < 0.035) continue;
        const u = ((q + 0.5) / n) * 2 - 1;
        const slip = r() < 0.06 ? 0.16 : r() * 0.06;
        board(m, r() < 0.4 ? "oakDark" : "oak", [u * lw, ly - slip, lw + 0.07], [u * hw, hy - slip, hw + 0.02], ((2 * lw) / n) * 0.96, 0.045, 1.6);
      }
    }
  }
}

/** One tower: four braced legs on stone feet, storeys walled with old boards, a gallery to watch from, and a roof of shingles or of cloth. Its hangings are added to `hung`. */
export function tower(m: Mason, t: Tower, hung: Hung[], small: boolean) {
  const r = seeded(Math.round(t.a * 13));
  const [x, z, ry] = round(t.a, TOWER_OUT);
  const h = t.half;
  const [floor, eaves] = [t.tall - 5.4, t.tall - 2.3];
  const tall = t.tall > 28;
  // Tipped a little by its years, about its feet.
  const stand = new T.Matrix4().makeRotationFromEuler(new T.Euler(t.lean, ry, t.lean * 0.7)).setPosition(x, TURF, z);
  m.with(stand, () => {
    const foot = -1.4;
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const [px, pz] = [i * h, j * h];
      // A leg is several trees long, scarfed and strapped with iron where they meet.
      for (let y = foot; y < eaves; y += 7) {
        board(m, "oak", [px, y, pz], [px, Math.min(eaves, y + 7.05), pz], 0.4, 0.4, 0.5);
        if (y > 0) for (const k of [-0.3, 0.3]) strap(m, px, y + k, pz, 0.42);
      }
      m.lathe("block", [[0.72, -2.2], [0.72, 0.35], [0.56, 0.55], [0.3, 0.6]], 8, px, 0, pz, 1, 0);
    }
    for (let k = 0; k < 4; k++)
      m.with(new T.Matrix4().makeRotationY((k * Math.PI) / 2), () => {
        // Storeys up the frame. Those behind the cloth show at its edges and through the open foot.
        const step = tall ? 5.2 : 4.4;
        for (let y = 3.4; y < floor - 2; y += step) {
          board(m, "oak", [-h - 0.2, y, h], [h + 0.2, y, h], 0.22, 0.28);
          // The wall of this storey: boards on end behind the frame. Some stop short, some have sprung, a few are gone.
          const top = Math.min(floor - 0.2, y + step);
          const n = Math.round((2 * h) / (small ? 0.8 : 0.4));
          for (let q = 0; q < n; q++) {
            const luck = r();
            if (luck < 0.03) continue;
            const u = -h + ((q + 0.5) * 2 * h) / n;
            const sprung = luck > 0.94 ? 0.1 : 0;
            board(m, r() < 0.3 ? "oakDark" : "oak", [u, y - 0.12 + (luck < 0.12 ? r() * 0.8 : 0), h - 0.11 + sprung], [u + sprung * 0.6, top + 0.06, h - 0.11], ((2 * h) / n) * (0.9 + r() * 0.08), 0.05, 1.5);
          }
          for (const s of [-1, 1]) board(m, "oak", [s * h, y - (y < 4 ? 3.1 : step) + 0.2, h], [-s * h, y - 0.15, h], 0.16, 0.14);
        }
        // The gallery: joists, rail, balusters and crossed panels.
        for (const y of [floor, floor + 1.1]) board(m, "oak", [-h - 0.5, y, h + 0.42], [h + 0.5, y, h + 0.42], 0.18, 0.2);
        for (let q = 0; q <= 12; q++) board(m, "oak", [-h - 0.4 + ((2 * h + 0.8) * q) / 12, floor, h + 0.42], [-h - 0.4 + ((2 * h + 0.8) * q) / 12, floor + 1.05, h + 0.42], 0.06, 0.06, 2);
        for (const s of [-1, 1]) {
          board(m, "oak", [s * h, floor - 1.7, h], [s * h * 0.94, floor - 0.1, h + 0.5], 0.16, 0.16);
          board(m, "oak", [s * h, eaves - 1.1, h], [s * (h - 1), eaves - 0.1, h], 0.13, 0.13);
          board(m, "oak", [s * h, eaves - 0.8, h], [s * h, eaves, h + 0.8], 0.13, 0.13);
        }
        board(m, "oak", [-h - 0.6, eaves, h + 0.4], [h + 0.6, eaves, h + 0.4], 0.24, 0.24);
        // Lead-dark boards of the roof's skirt, each its own length.
        for (let q = 0; q < 9; q++) {
          const u = -h - 0.7 + ((2 * h + 1.4) * (q + 0.5)) / 9;
          board(m, "oakDark", [u, eaves + 0.05, h + 0.85 + Math.sin(q * 9.1) * 0.06], [u * 0.72, eaves + (t.sides === 8 ? 0.72 : 1.05), h * 0.62], (2 * h + 1.5) / 9, 0.05, 2);
        }
      });
    // Dark inside, so that no daylight shows where a board has gone.
    m.box("oakDark", 2 * h - 0.5, floor - 4.6, 2 * h - 0.5, 0, 4.3, 0);
    // Floor and benches of the gallery, board by board.
    for (let q = 0; q < 10; q++) board(m, "oak", [-h - 0.4, floor - 0.02, -h + (2 * h * (q + 0.5)) / 10], [h + 0.4, floor - 0.02, -h + (2 * h * (q + 0.5)) / 10], (2 * h) / 10.3, 0.07, 1.5);
    for (const k of [0, 1]) board(m, "oak", [-h + 0.3, floor + 0.5 + k * 0.45, -0.4 - k * 1.1], [h - 0.3, floor + 0.5 + k * 0.45, -0.4 - k * 1.1], 0.42, 0.06);
    // The cap: a steep hat of cloth on eight or four hips, with its iron finial.
    const peak = eaves + h * 2.1 + (t.sides === 8 ? 1.6 : 0.9);
    const r8 = t.sides === 4 ? Math.SQRT2 : 1.08;
    if (t.sides === 4)
      for (let k = 0; k < 4; k++)
        m.with(new T.Matrix4().makeRotationY((k * Math.PI) / 2), () => shingles(m, [[h + 0.35, eaves + 0.7], [h * 0.62, eaves + 1.7], [h * 0.3, eaves + (peak - eaves) * 0.6], [0.12, peak - 0.25]], r, small));
    m.faceted(t.sides === 4 ? "oakDark" : `dye${t.house}`, [[(h + 0.35) * r8, eaves + 0.7], [h * 0.62 * r8, eaves + 1.7], [h * 0.3 * r8, eaves + (peak - eaves) * 0.6], [0.16, peak - 0.3], [0.05, peak]], t.sides, 0, 0, 0, Math.PI / t.sides);
    for (let q = 0; q < t.sides; q++) {
      const a = ((q + 0.5) / t.sides) * Math.PI * 2 + (t.sides === 4 ? 0 : Math.PI / t.sides);
      const at = (rad: number, y: number) => [Math.cos(a) * rad * r8, y, Math.sin(a) * rad * r8];
      board(m, t.sides === 4 ? "oak" : "bronze", at(h + 0.35, eaves + 0.74), at(h * 0.62, eaves + 1.74), 0.07, 0.05, 0);
      board(m, t.sides === 4 ? "oak" : "bronze", at(h * 0.62, eaves + 1.74), at(h * 0.3, eaves + (peak - eaves) * 0.6 + 0.04), 0.06, 0.05, 0);
    }
    m.lathe("bronze", [[0.02, peak - 0.1], [0.19, peak + 0.1], [0.05, peak + 0.3], [0.1, peak + 0.45], [0.02, peak + 0.6]], 12, 0, 0, 0);
    m.lathe("rust", [[0.05, peak + 0.2], [0.03, peak + 3.4]], 8, 0, 0, 0);
  });
  // The hangings: long banners down each side, each on a pole of its own and loose at the foot, with the old boards showing round them; and a valance.
  const lengths = tall ? 3 : 1;
  const from = floor - 0.25;
  const to = 4;
  for (let k = 0; k < 4; k++) {
    const turn = ry + (k * Math.PI) / 2;
    const side = new T.Matrix4().makeRotationY((k * Math.PI) / 2);
    const add = (out: number, y: number, w: number, high: number, plain: boolean) => {
      // Where the leaning tower has carried it.
      const p = new T.Vector3(0, y, out).applyMatrix4(side).applyMatrix4(stand);
      hung.push({ x: p.x, y: p.y, z: p.z, ry: turn, w, h: high, house: t.house, plain });
    };
    const each = (from - to) / lengths;
    for (let q = 0; q < lengths; q++) {
      const y = from - 0.5 - q * each;
      const w = 2 * h * 0.64;
      add(h + 0.5, y, w, each * (tall ? 0.74 : 0.8), false);
      m.with(stand.clone().multiply(side), () => {
        board(m, "oak", [-w / 2 - 0.28, y + 0.05, h + 0.5], [w / 2 + 0.28, y + 0.05, h + 0.5], 0.11, 0.11);
        for (const s of [-1, 1]) {
          board(m, "rust", [s * (w / 2 + 0.12), y + 0.05, h], [s * (w / 2 + 0.12), y + 0.05, h + 0.6], 0.05, 0.05, 0);
          board(m, "rust", [s * (w / 2 + 0.12), y - 0.42, h + 0.05], [s * (w / 2 + 0.12), y + 0.02, h + 0.5], 0.04, 0.04, 0);
        }
      });
    }
    add(h + 0.95, eaves + 0.12, 2 * h + 1.7, 1.05, true);
  }
}
