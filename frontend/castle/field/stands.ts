import * as T from "three";
import { airy } from "../day";
import { type Mason, rest, seeded } from "../kit";
import { TURF } from "../headland";
import { board } from "./carpentry";
import type { Hung } from "./cloth";
import { FIRES, GATE_PIERS, STAND, TOWERS, TOWER_OUT, benchAt, houseAt, railAt, round } from "./plan";

/** The stands: a wall of stone and boards at the pitch, benches climbing behind it on open timbers, and the lanterns and fire baskets that light them. */

const bay = (i: number) => STAND.from + ((STAND.to - STAND.from) * i) / STAND.bays;

export async function stands(m: Mason, hung: Hung[]) {
  const r = seeded(23);
  for (let i = 0; i < STAND.bays; i++) {
    if (i % 4 === 3) await rest();
    const [a, b] = [bay(i), bay(i + 1)];
    const mid = (a + b) / 2;
    const house = houseAt(mid);
    /** From one joint to the next, `out` metres outside the oval, at a height over the turf that may differ at each. */
    const plank = (out: number, ya: number, yb: number, wide: number, thick: number, mat = "oak", rough = 1.6) => {
      const [[x0, z0], [x1, z1]] = [round(a, out), round(b, out)];
      board(m, mat, [x0, TURF + ya, z0], [x1, TURF + yb, z1], wide, thick, rough);
    };
    const span = (out: number) => {
      const [[x0, z0], [x1, z1]] = [round(a, out), round(b, out)];
      return { x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: Math.hypot(x1 - x0, z1 - z0), ry: Math.atan2(z0 - z1, x1 - x0) };
    };
    // At the pitch: a footing of cut stone, with boards on it.
    const wall = span(5);
    m.box("block", wall.w + 0.12, 2, 0.5, wall.x, TURF - 0.9, wall.z, wall.ry);
    m.box("block", wall.w + 0.16, 0.14, 0.62, wall.x, TURF + 1.08, wall.z, wall.ry);
    for (const y of [1.42, 1.72, 2.02]) plank(5, y, y, 0.07, 0.29, y < 1.6 ? "oakDark" : "oak");
    plank(4.96, 2.22, 2.22, 0.36, 0.09);
    for (let k = 0; k < STAND.rows; k++) {
      const [out, ya, yb] = [STAND.first + k * STAND.deep, benchAt(a, k), benchAt(b, k)];
      // Seats of two boards, and a tread of two. One in a while has gone and not been put back.
      for (const s of [-0.11, 0.11]) if (r() > 0.025) plank(out + s, ya, yb, 0.2, 0.06);
      for (const s of [0.3, 0.62]) if (r() > 0.02) plank(out + s, ya - 0.44, yb - 0.44, 0.31, 0.05, r() < 0.12 ? "oakDark" : "oak");
      plank(out - 0.14, ya - 0.72, yb - 0.72, 0.05, 0.5, "oakDark");
    }
    const [ra, rb] = [railAt(a), railAt(b)];
    plank(12, ra, rb, 0.2, 0.14);
    plank(12, ra - 0.55, rb - 0.55, 0.08, 0.12);
    // Posts at every joint, braced below; the struts lie under the steps they carry.
    const at = (out: number, y: number) => { const [x, z] = round(a, out); return [x, TURF + y, z]; };
    board(m, "oak", at(5.2, -0.9), at(5.2, 2.25), 0.2, 0.2);
    board(m, "oak", at(8.6, -0.9), at(8.6, benchAt(a, 2) - 0.3), 0.2, 0.2);
    board(m, "oak", at(12, -0.9), at(12, ra + 0.2), 0.26, 0.26);
    board(m, "oak", at(5.6, 0.6), at(12, benchAt(a, 5) - 0.8), 0.18, 0.2);
    board(m, "oak", at(8.6, -0.6), at(12, ra * 0.55), 0.14, 0.14);
    if (i % 2) board(m, "oak", at(12.1, -0.4), (() => { const [x, z] = round(b, 12.1); return [x, TURF + rb - 0.8, z]; })(), 0.15, 0.1);
    // At the gate the stand is boarded up, plank by plank, from the pitch to its back rail.
    if (i === 0 || i === STAND.bays - 1) {
      const end = i ? b : a;
      for (let q = 0; q < 26; q++) {
        const out = 5 + (q + 0.5) * (7 / 26);
        const [x, z] = round(end, out);
        const top = 2.1 + (railAt(end) - 2.1) * (q / 25);
        board(m, q % 7 === 3 ? "oak" : "oakDark", [x, TURF - 0.9, z], [x, TURF + top - (r() < 0.1 ? r() * 0.6 : 0), z], 0.3, 0.06, 2);
      }
      const [p, q] = [round(end, 5), round(end, 12)];
      board(m, "oak", [p[0], TURF + 2.2, p[1]], [q[0], TURF + railAt(end) + 0.1, q[1]], 0.26, 0.16);
    }
    // Cloth along the wall at the pitch, turned to face it, and down the back of the stand.
    const [front, back] = [span(4.7), span(12.25)];
    if (r() > 0.06) hung.push({ x: front.x, y: TURF + 2.18, z: front.z, ry: round(mid, 5)[2] + Math.PI, w: front.w + 0.02, h: 0.95 + r() * 0.12, house, plain: true });
    hung.push({ x: back.x, y: TURF + (ra + rb) / 2 - 0.05, z: back.z, ry: round(mid, 12)[2], w: back.w + 0.02, h: (ra + rb) / 2 - 1.6, house, plain: true });
  }
  // The gate: two piers of cut stone, and a causeway of setts between them.
  for (const [x, z] of GATE_PIERS) {
    m.box("block", 1.5, 3.6, 1.5, x, TURF - 0.8, z);
    m.box("block", 1.8, 0.24, 1.8, x, TURF + 2.7, z);
    m.box("block", 1.8, 0.5, 1.8, x, TURF - 0.4, z);
  }
}

/** A basket of iron bars with a fire in it: only the iron. The flames are in `air.ts`. */
export function baskets(m: Mason) {
  for (const f of FIRES) {
    const y = TURF + f.y;
    m.lathe("rust", [[0.09, -0.9], [0.05, -0.35], [0.16, -0.22], [0.02, -0.2]], 10, f.x, y, f.z);
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * Math.PI * 2;
      const at = (rad: number, h: number) => [f.x + Math.cos(a) * rad, y + h, f.z + Math.sin(a) * rad];
      board(m, "rust", at(0.1, -0.22), at(0.36, 0.02), 0.035, 0.035, 0);
      board(m, "rust", at(0.36, 0), at(0.42, 0.42), 0.035, 0.035, 0);
    }
    for (const [rad, h] of [[0.37, 0.05], [0.42, 0.38]]) m.add("rust", new T.TorusGeometry(rad, 0.022, 6, 24).rotateX(Math.PI / 2), f.x, y + h, f.z);
    for (let k = 0; k < 5; k++) m.add("coal", new T.IcosahedronGeometry(0.13, 0), f.x + Math.cos(k * 2.4) * 0.17, y + 0.06 + (k % 2) * 0.08, f.z + Math.sin(k * 2.4) * 0.17);
  }
}

/** Small lanterns: one on every other post along the top of the stands, and one hung in the gallery of each tower. */
export function lanterns(m: Mason): T.InstancedMesh {
  const at: T.Vector3[] = [];
  for (let i = 0; i <= STAND.bays; i += 3) {
    const [x, z] = round(bay(i), 12);
    const y = TURF + railAt(bay(i)) + 0.24;
    m.lathe("rust", [[0.13, 0], [0.13, 0.05], [0.03, 0.07]], 8, x, y, z);
    m.lathe("rust", [[0.15, 0.33], [0.02, 0.48]], 8, x, y, z);
    for (let k = 0; k < 4; k++) m.box("rust", 0.018, 0.32, 0.018, x + Math.cos(k * 1.571) * 0.12, y + 0.04, z + Math.sin(k * 1.571) * 0.12);
    at.push(new T.Vector3(x, y + 0.19, z));
  }
  for (const t of TOWERS) {
    const [x, z] = round(t.a, TOWER_OUT);
    m.box("rust", 0.03, 1.2, 0.03, x, TURF + t.tall - 3.4, z);
    at.push(new T.Vector3(x, TURF + t.tall - 3.5, z));
  }
  const mesh = new T.InstancedMesh(new T.SphereGeometry(0.1, 10, 8), airy(new T.MeshBasicMaterial({ color: new T.Color("#ffa04a").multiplyScalar(3) })), at.length);
  at.forEach((p, i) => mesh.setMatrixAt(i, new T.Matrix4().setPosition(p)));
  mesh.frustumCulled = false;
  return mesh;
}
