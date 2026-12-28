import * as T from "three";
import { airy } from "../day";
import type { Mason } from "../kit";
import { TURF, height } from "../headland";
import { board, strap } from "./carpentry";
import type { RINGS } from "./plan";

/** The hoops: old bronze on tall masts, each with a thread of light let into it that an electron runs round. */

const TEAL = new T.Color("#7ff5e4");
export type Ring = { light: T.MeshBasicMaterial; beads: { at: T.Object3D; r: number; pace: number }[]; warm: number };

export function hoop(m: Mason, s: (typeof RINGS)[number], bronze: T.Material, small: boolean): { group: T.Group; ring: Ring } {
  const group = new T.Group();
  const y = height(s.x, s.z);
  const r = s.tall / 2;
  group.position.set(s.x, TURF + s.up, s.z);
  group.rotation.y = s.ry;
  const light = airy(new T.MeshBasicMaterial({ color: TEAL }));
  const beads: Ring["beads"] = [];
  const seg = small ? 72 : 144;
  for (const k of [0, 1]) {
    const frame = new T.Group();
    frame.rotation.set(0, k * 0.95, k ? 0.42 : 0);
    const R = r * (k ? 0.88 : 1);
    // Hammered to a flattened bar, with a raised bead on each edge.
    const bar = new T.Mesh(new T.TorusGeometry(R, k ? 0.07 : 0.13, small ? 8 : 14, seg).scale(1, 1, k ? 1 : 1.7), bronze);
    bar.castShadow = bar.receiveShadow = true;
    frame.add(bar, new T.Mesh(new T.TorusGeometry(R - (k ? 0.062 : 0.12), 0.034, 6, seg), light));
    if (!k) for (const z of [-0.2, 0.2]) frame.add(new T.Mesh(new T.TorusGeometry(R + 0.03, 0.035, 6, seg).translate(0, 0, z), bronze));
    const bead = new T.Mesh(new T.SphereGeometry(k ? 0.1 : 0.14, 16, 12), light);
    frame.add(bead);
    beads.push({ at: bead, r: R - 0.12, pace: (k ? -0.9 : 0.62) * (10 / s.tall) });
    group.add(frame);
  }
  m.at(s.x, y, s.z, s.ry, () => {
    m.lathe("block", [[1.5, -0.8], [1.5, 0.12], [1.36, 0.22], [1.3, 0.24], [0.84, 0.26], [0.72, 0.9], [0.5, 1.02], [0.001, 1.02]], 10, 0, 0, 0, 1);
    const head = TURF - y + s.up - r;
    // A mast of one tree, bound with iron, stayed by four chains.
    m.lathe("oak", [[0.27, 0.9], [0.24, head * 0.4], [0.15, head - 0.75], [0.2, head - 0.7], [0.2, head - 0.5], [0.12, head - 0.4]], 14, 0, 0, 0, 1);
    for (let k = 1; k < 6; k++) m.lathe("rust", [[0.275 - k * 0.02, 0], [0.285 - k * 0.02, 0.05], [0.275 - k * 0.02, 0.1]], 14, 0, 1 + ((head - 2) * k) / 6, 0, 1);
    for (const e of [-1, 1]) m.add("rust", new T.TubeGeometry(new T.QuadraticBezierCurve3(new T.Vector3(0, head - 0.5, 0), new T.Vector3(e * 0.8, head - 0.45, 0), new T.Vector3(e * 1.1, head + 0.16, 0)), 10, 0.07, 8));
    for (let k = 0; k < 4; k++) {
      const a = k * 1.571 + 0.78;
      const [cx, cz] = [Math.cos(a), Math.sin(a)];
      board(m, "rust", [cx * 0.2, head * 0.62, cz * 0.2], [cx * 3.2, 0.1, cz * 3.2], 0.025, 0.025, 0);
      m.box("rust", 0.12, 0.7, 0.12, cx * 3.2, -0.45, cz * 3.2);
    }
    strap(m, 0, 1.2, 0, 0.5);
  });
  return { group, ring: { light, beads, warm: 0 } };
}
