import * as T from "three";
import { type Mason, seeded } from "../kit";

const r = seeded(91);
const jog = (k: number) => (r() - 0.5) * k;

/**
 * One board or post, sawn and set by hand: its grain runs along it, it is cut from its own part of the
 * tree, and it sits a hair out of true. `mat` is what it is made of.
 */
export function board(m: Mason, mat: string, a: T.Vector3 | number[], b: T.Vector3 | number[], wide: number, thick: number, rough = 1) {
  const [A, B] = [a, b].map((v) => (Array.isArray(v) ? new T.Vector3(...(v as [number, number, number])) : v.clone()));
  A.y += jog(0.02 * rough);
  B.y += jog(0.02 * rough);
  const long = A.distanceTo(B);
  const g = new T.BoxGeometry(wide * (1 + jog(0.06 * rough)), thick, long);
  const { position: p, normal: n, uv } = g.attributes;
  const [du, dv] = [r() * 7, r() * 7];
  for (let i = 0; i < p.count; i++) uv.setXY(i, (Math.abs(n.getX(i)) > 0.5 ? p.getY(i) : p.getX(i)) + du, p.getZ(i) + dv);
  const steep = Math.abs(B.y - A.y) > long * 0.99;
  g.rotateZ(jog(0.03 * rough));
  g.applyMatrix4(new T.Matrix4().lookAt(B, A, steep ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 1, 0)).setPosition(A.add(B).multiplyScalar(0.5)));
  m.add(mat, g);
}

/** An iron strap with a bolt head in the middle, round a post. */
export function strap(m: Mason, x: number, y: number, z: number, size: number) {
  m.box("rust", size + 0.05, 0.09, size + 0.05, x, y, z);
  m.box("rust", 0.07, 0.07, size + 0.11, x, y + 0.01, z);
}
