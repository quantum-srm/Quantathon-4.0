import * as T from "three";
import type { Mason } from "../kit";
import { TURF } from "../headland";
import { board, strap } from "./carpentry";
import type { Hung } from "./cloth";
import { TOWER_OUT, round, type Tower } from "./plan";

/** One tower: four braced legs on stone feet, storeys of cross-timbers, a gallery to watch from, and a roof of boards under cloth. Its hangings are added to `hung`. */
export function tower(m: Mason, t: Tower, hung: Hung[]) {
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
          board(m, "oakDark", [u, eaves + 0.05, h + 0.85 + Math.sin(q * 9.1) * 0.06], [u * 0.72, eaves + 1.05, h * 0.62], (2 * h + 1.5) / 9, 0.05, 2);
        }
      });
    // Boarded up inside, so that no daylight shows between the lengths of cloth.
    m.box("oakDark", 2 * h - 0.5, floor - 4.6, 2 * h - 0.5, 0, 4.3, 0);
    // Floor and benches of the gallery, board by board.
    for (let q = 0; q < 10; q++) board(m, "oak", [-h - 0.4, floor - 0.02, -h + (2 * h * (q + 0.5)) / 10], [h + 0.4, floor - 0.02, -h + (2 * h * (q + 0.5)) / 10], (2 * h) / 10.3, 0.07, 1.5);
    for (const k of [0, 1]) board(m, "oak", [-h + 0.3, floor + 0.5 + k * 0.45, -0.4 - k * 1.1], [h - 0.3, floor + 0.5 + k * 0.45, -0.4 - k * 1.1], 0.42, 0.06);
    // The cap: a steep hat of cloth on eight or four hips, with its iron finial.
    const peak = eaves + h * 2.1 + (t.sides === 8 ? 1.6 : 0.9);
    const r = t.sides === 4 ? Math.SQRT2 : 1.08;
    m.faceted(`dye${t.house}`, [[(h + 0.35) * r, eaves + 0.7], [h * 0.62 * r, eaves + 1.7], [h * 0.3 * r, eaves + (peak - eaves) * 0.6], [0.16, peak - 0.3], [0.05, peak]], t.sides, 0, 0, 0, Math.PI / t.sides);
    for (let q = 0; q < t.sides; q++) {
      const a = ((q + 0.5) / t.sides) * Math.PI * 2 + (t.sides === 4 ? 0 : Math.PI / t.sides);
      const at = (rad: number, y: number) => [Math.cos(a) * rad * r, y, Math.sin(a) * rad * r];
      board(m, "bronze", at(h + 0.35, eaves + 0.74), at(h * 0.62, eaves + 1.74), 0.07, 0.05, 0);
      board(m, "bronze", at(h * 0.62, eaves + 1.74), at(h * 0.3, eaves + (peak - eaves) * 0.6 + 0.04), 0.06, 0.05, 0);
    }
    m.lathe("bronze", [[0.02, peak - 0.1], [0.19, peak + 0.1], [0.05, peak + 0.3], [0.1, peak + 0.45], [0.02, peak + 0.6]], 12, 0, 0, 0);
    m.lathe("rust", [[0.05, peak + 0.2], [0.03, peak + 3.4]], 8, 0, 0, 0);
  });
  // The hangings: two or three lengths down each side, laced to the timbers, with the frame showing between; and a valance.
  const lengths = tall ? 3 : 1;
  const from = floor - 0.25;
  const to = 4;
  for (let k = 0; k < 4; k++) {
    const turn = ry + (k * Math.PI) / 2;
    const add = (out: number, y: number, w: number, high: number, plain: boolean) => hung.push({ x: x + Math.sin(turn) * out, y: TURF + y, z: z + Math.cos(turn) * out, ry: turn, w, h: high, house: t.house, plain });
    const each = (from - to) / lengths;
    for (let q = 0; q < lengths; q++) add(h + 0.3 - q * 0.03, from - q * each, 2 * h - 0.12 - q * 0.07, each - 0.35, false);
    add(h + 0.95, eaves + 0.12, 2 * h + 1.7, 1.05, true);
  }
}
