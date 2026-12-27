import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * The mason's yard: small pieces of building, each made in metres and laid into one mesh per
 * material. Texture coordinates are metres too, and the height of a stone course is taken from the
 * world, so courses run level from one wall to the next however the walls are turned.
 */

export type Pt = [number, number];

/** Lets the page answer clicks and scrolling between two pieces of work. */
export const rest = () => new Promise<void>((r) => setTimeout(r, 0));

/** The same "random" numbers every time, so the castle is always the same castle. */
export function seeded(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}

/** Materials whose courses must run level. */
const COURSED = new Set(["stone", "trim", "rubble", "plaster"]);

export class Mason {
  private parts = new Map<string, T.BufferGeometry[]>();
  private m = new T.Matrix4();

  /** Work inside a frame moved to (x, y, z) and turned by `ry` about the vertical. */
  at(x: number, y: number, z: number, ry: number, work: () => void) {
    const kept = this.m.clone();
    this.m.multiply(new T.Matrix4().makeRotationY(ry).setPosition(x, y, z));
    work();
    this.m.copy(kept);
  }

  /** As `at`, with any turn. */
  with(matrix: T.Matrix4, work: () => void) {
    const kept = this.m.clone();
    this.m.multiply(matrix);
    work();
    this.m.copy(kept);
  }

  add(mat: string, geo: T.BufferGeometry, x = 0, y = 0, z = 0, ry = 0) {
    if (ry) geo.rotateY(ry);
    if (x || y || z) geo.translate(x, y, z);
    geo.applyMatrix4(this.m);
    if (!geo.index) {
      const n = geo.attributes.position.count;
      geo.setIndex(Array.from({ length: n }, (_, i) => i));
    }
    if (COURSED.has(mat)) {
      const { position: p, normal: n, uv } = geo.attributes;
      for (let i = 0; i < p.count; i++) if (Math.abs(n.getY(i)) < 0.5) uv.setY(i, p.getY(i));
    }
    const list = this.parts.get(mat);
    if (list) list.push(geo);
    else this.parts.set(mat, [geo]);
  }

  /** One mesh per material used. */
  build(materials: Record<string, T.Material>): T.Group {
    const group = new T.Group();
    for (const name of [...this.parts.keys()]) group.add(this.join(name, materials));
    return group;
  }
  /** The same, letting the page breathe between materials. */
  async buildSlowly(materials: Record<string, T.Material>): Promise<T.Group> {
    const group = new T.Group();
    for (const name of [...this.parts.keys()]) {
      group.add(this.join(name, materials));
      await rest();
    }
    return group;
  }
  private join(name: string, materials: Record<string, T.Material>): T.Mesh {
    const list = this.parts.get(name)!;
    const material = materials[name];
    if (!material) throw new Error(`No material called ${name}`);
    const merged = mergeGeometries(list);
    if (!merged) throw new Error(`Could not join the ${name} pieces`);
    for (const g of list) g.dispose();
    this.parts.delete(name);
    const mesh = new T.Mesh(merged, material);
    mesh.name = name;
    return mesh;
  }

  /** A block standing on `y`, centred on x and z. */
  box(mat: string, w: number, h: number, d: number, x = 0, y = 0, z = 0, ry = 0) {
    const g = new T.BoxGeometry(w, h, d);
    const { position: p, normal: n, uv } = g.attributes;
    for (let i = 0; i < p.count; i++) {
      const [px, py, pz] = [p.getX(i) + x, p.getY(i) + y + h / 2, p.getZ(i) + z];
      if (Math.abs(n.getY(i)) > 0.5) uv.setXY(i, px, pz);
      else uv.setXY(i, Math.abs(n.getX(i)) > 0.5 ? pz : px, py);
    }
    this.add(mat, g, x, y + h / 2, z, ry);
  }

  /** A turned piece from a profile of [radius, height] points, bottom to top. */
  lathe(mat: string, profile: Pt[], seg: number, x = 0, y = 0, z = 0, tile = 2.6, turn = 0) {
    // Each point is doubled so edges between rings stay crisp.
    const pos: number[] = [];
    const nor: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    const wide = Math.max(...profile.map((p) => p[0]));
    const around = Math.max(1, Math.round((2 * Math.PI * wide) / tile)) * tile;
    let along = 0;
    for (let k = 0; k + 1 < profile.length; k++) {
      const [[r0, y0], [r1, y1]] = [profile[k], profile[k + 1]];
      const len = Math.hypot(r1 - r0, y1 - y0);
      if (len === 0) continue;
      const [nr, ny] = [(y1 - y0) / len, (r0 - r1) / len];
      const base = pos.length / 3;
      for (let i = 0; i <= seg; i++) {
        const a = (i / seg) * Math.PI * 2 + turn;
        const [s, c] = [Math.sin(a), Math.cos(a)];
        pos.push(r0 * s, y0, r0 * c, r1 * s, y1, r1 * c);
        nor.push(nr * s, ny, nr * c, nr * s, ny, nr * c);
        const u = (i / seg) * around;
        uv.push(u, along, u, along + len);
      }
      for (let i = 0; i < seg; i++) {
        const a = base + i * 2;
        idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
      along += len;
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new T.Float32BufferAttribute(nor, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    this.add(mat, g, x, y, z);
  }

  /** A many-sided turned piece with flat faces: spires, piers. `sides` 4 with `turn` PI/4 is square to the axes. */
  faceted(mat: string, profile: Pt[], sides: number, x = 0, y = 0, z = 0, turn = 0) {
    for (let i = 0; i < sides; i++) {
      const a = [(i / sides) * Math.PI * 2 + turn, ((i + 1) / sides) * Math.PI * 2 + turn];
      let along = 0;
      for (let k = 0; k + 1 < profile.length; k++) {
        const [[r0, y0], [r1, y1]] = [profile[k], profile[k + 1]];
        const len = Math.hypot(r1 - r0, y1 - y0);
        const half = Math.sin(Math.PI / sides);
        this.quad(
          mat,
          [r0 * Math.sin(a[0]) + x, y0 + y, r0 * Math.cos(a[0]) + z],
          [r0 * Math.sin(a[1]) + x, y0 + y, r0 * Math.cos(a[1]) + z],
          [r1 * Math.sin(a[1]) + x, y1 + y, r1 * Math.cos(a[1]) + z],
          [r1 * Math.sin(a[0]) + x, y1 + y, r1 * Math.cos(a[0]) + z],
          [[-r0 * half, along], [r0 * half, along], [r1 * half, along + len], [-r1 * half, along + len]],
        );
        along += len;
      }
    }
  }

  /** Four corners, anticlockwise seen from the front. */
  quad(mat: string, a: number[], b: number[], c: number[], d: number[], uvs: Pt[]) {
    const g = new T.BufferGeometry();
    const [A, B, C, D] = [a, b, c, d].map((v) => new T.Vector3(...(v as [number, number, number])));
    const n = new T.Vector3().crossVectors(C.clone().sub(A), D.clone().sub(B)).normalize();
    g.setAttribute("position", new T.Float32BufferAttribute([...a, ...b, ...c, ...d], 3));
    g.setAttribute("normal", new T.Float32BufferAttribute([0, 1, 2, 3].flatMap(() => n.toArray()), 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uvs.flat(), 2));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.add(mat, g);
  }

  /** A squared timber or bar from one point to another. */
  beam(mat: string, a: number[], b: number[], t = 0.2, deep = t) {
    const [A, B] = [a, b].map((v) => new T.Vector3(...(v as [number, number, number])));
    const long = A.distanceTo(B);
    const g = new T.BoxGeometry(t, deep, long);
    const { position: p, normal: n, uv } = g.attributes;
    for (let i = 0; i < p.count; i++) uv.setXY(i, Math.abs(n.getX(i)) > 0.5 ? p.getY(i) : p.getX(i), p.getZ(i));
    g.applyMatrix4(new T.Matrix4().lookAt(B, A, Math.abs(B.y - A.y) > long * 0.99 ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 1, 0)).setPosition(A.add(B).multiplyScalar(0.5)));
    this.add(mat, g);
  }

  /** A box with its own colour, for materials that read one. */
  tinted(mat: string, w: number, h: number, d: number, x: number, y: number, z: number, colour: T.Color) {
    const g = new T.BoxGeometry(w, h, d);
    g.setAttribute("color", new T.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => colour.toArray()).flat(), 3));
    this.add(mat, g, x, y + h / 2, z);
  }

  /** The underside of a pointed vault running from z0 to z1. */
  vault(mat: string, w: number, hs: number, k: number, z0: number, z1: number, n = 9) {
    const pts = lancet(w, hs, k, n).slice(2);
    let along = 0;
    for (let i = 0; i + 1 < pts.length; i++) {
      const [[ax, ay], [bx, by]] = [pts[i], pts[i + 1]];
      const len = Math.hypot(bx - ax, by - ay);
      this.quad(mat, [ax, ay, z1], [ax, ay, z0], [bx, by, z0], [bx, by, z1], [[z1, along], [z0, along], [z0, along + len], [z1, along + len]]);
      along += len;
    }
  }

  /** A flat piece cut from `outline` (with `holes`), `depth` thick, its back at z. */
  slab(mat: string, outline: Pt[], depth: number, x = 0, y = 0, z = 0, holes: Pt[][] = []) {
    const shape = new T.Shape(outline.map((p) => new T.Vector2(...p)));
    shape.holes.push(...holes.map((h) => new T.Path(h.map((p) => new T.Vector2(...p)))));
    const g = new T.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
    // The cut edges: lay the texture through the thickness of the wall, not along it.
    const { position: p, normal: n, uv } = g.attributes;
    for (let i = 0; i < p.count; i++) {
      if (Math.abs(n.getZ(i)) > 0.5) uv.setXY(i, p.getX(i) + x, p.getY(i) + y);
      else if (Math.abs(n.getY(i)) > 0.5) uv.setXY(i, p.getX(i) + x, p.getZ(i));
      else uv.setXY(i, p.getZ(i), p.getY(i) + y);
    }
    this.add(mat, g, x, y, z);
  }

  /** A pitched roof along x: `over` is how far the eaves and gables stand out. */
  roof(w: number, d: number, rise: number, x = 0, y = 0, z = 0, over = 0.7, mat = "slate") {
    const [hw, hd] = [w / 2 + over, d / 2 + over];
    const drop = (rise * over) / (d / 2);
    const len = Math.hypot(hd, rise + drop);
    for (const s of [1, -1]) {
      this.quad(
        mat,
        [x - s * hw, y - drop, z + s * hd],
        [x + s * hw, y - drop, z + s * hd],
        [x + s * hw, y + rise, z],
        [x - s * hw, y + rise, z],
        [[0, 0], [2 * hw, 0], [2 * hw, len], [0, len]],
      );
    }
    // Lead along the ridge.
    this.box("lead", 2 * hw, 0.35, 0.5, x, y + rise - 0.12, z);
  }

  /** The triangular top of an end wall, facing +z, standing on y. */
  gable(mat: string, w: number, rise: number, depth: number, x = 0, y = 0, z = 0) {
    this.slab(mat, [[-w / 2, 0], [w / 2, 0], [0, rise]], depth, x, y, z);
  }

  /** Teeth along a wall top running in x. */
  battlements(w: number, x: number, y: number, z: number, thick = 0.7, tooth = 1.2, high = 1.15, mat = "trim") {
    const n = Math.max(2, Math.round(w / (tooth * 1.75)));
    const step = w / n;
    for (let i = 0; i < n; i++) {
      this.box(mat, step * 0.57, high, thick, x - w / 2 + step * (i + 0.5), y, z);
      this.box("lead", step * 0.57 + 0.16, 0.12, thick + 0.16, x - w / 2 + step * (i + 0.5), y + high, z);
    }
  }

  /** A row of stone brackets carrying whatever stands out above y. */
  corbels(w: number, x: number, y: number, z: number, out: number, gap = 1.1) {
    const n = Math.max(2, Math.round(w / gap));
    const step = w / n;
    for (let i = 0; i <= n; i++) {
      const cx = x - w / 2 + step * i;
      this.box("trim", step * 0.42, 0.5, out, cx, y - 0.5, z + out / 2);
      this.box("trim", step * 0.42, 0.45, out * 0.6, cx, y - 0.95, z + (out * 0.6) / 2);
    }
    this.box("trim", w + step * 0.42, 0.28, out, x, y, z + out / 2);
  }

  /** The same brackets around a round tower. */
  corbelRing(r: number, y: number, out: number, n: number) {
    for (let i = 0; i < n; i++) {
      this.at(0, y, 0, (i / n) * Math.PI * 2, () => {
        const w = ((2 * Math.PI * r) / n) * 0.45;
        this.box("trim", w, out * 0.8, out, 0, -out * 0.8, r + out / 2 - 0.05);
        this.box("trim", w, out * 0.7, out * 0.55, 0, -out * 1.5, r + (out * 0.55) / 2 - 0.05);
      });
    }
  }

  /** A moulded band around a round tower. */
  band(r: number, y: number, out = 0.35, high = 0.45, seg = 48) {
    this.lathe("trim", [[r, -high], [r + out * 0.6, -high * 0.5], [r + out, 0], [r + out, high * 0.4], [r, high * 0.8]], seg, 0, y, 0);
  }

  /** The spike and ball at the top of a spire. */
  finial(h: number, y: number, x = 0, z = 0) {
    const k = h / 4;
    this.lathe("lead", [[0.28 * k, 0], [0.1 * k, h * 0.3], [0.34 * k, h * 0.36], [0.34 * k, h * 0.44], [0.07 * k, h * 0.52], [0.16 * k, h * 0.62], [0.05 * k, h * 0.68], [0.005, h]], 8, x, y, z);
  }

  /** A tall round roof: a slight kick at the eaves, then straight to the point. */
  cone(r: number, h: number, y: number, seg = 40, x = 0, z = 0) {
    this.lathe("slate", [[r, 0], [r * 0.9, h * 0.055], [r * 0.8, h * 0.13], [r * 0.4, h * 0.52], [0.09, h]], seg, x, y, z, 3);
    this.lathe("lead", [[r * 0.8, -0.35], [r * 1.02, -0.3], [r * 1.02, 0.02], [r * 0.95, 0.08]], seg, x, y, z);
    this.finial(Math.min(6, h * 0.16), y + h - 0.6, x, z);
  }

  /** Little roof windows sitting on a cone, in rings. */
  lucarnes(r: number, h: number, y: number, rings: number[], n: number, size: number) {
    rings.forEach((t, k) => {
      // Follow the cone's own profile.
      const at = t < 0.13 ? 0.9 - t * 0.77 : t < 0.52 ? 0.8 - ((t - 0.13) / 0.39) * 0.4 : 0.4 * (1 - (t - 0.52) / 0.48);
      const count = Math.max(5, Math.round(n * (at / 0.85)));
      for (let i = 0; i < count; i++) {
        this.at(0, y + h * t, 0, ((i + (k % 2) * 0.5) / count) * Math.PI * 2, () => {
          const s = size;
          this.box("trim", s, s * 1.15, s * 1.7, 0, 0, r * at - s * 0.55);
          this.gable("slate", s * 1.5, s * 0.95, s * 1.9, 0, s * 1.15, r * at - s * 1.4);
          this.pane(s * 0.55, s * 0.8, 0, s * 0.18, r * at + s * 0.31, 0.55 + ((i * 7 + k * 3) % 5) * 0.12);
        });
      }
    });
  }

  /** Lit glass: a rectangle facing +z whose colour carries how bright the room behind is. */
  pane(w: number, h: number, x: number, y: number, z: number, glow: number) {
    this.glaze([[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]], x, y, z, glow);
  }

  glaze(outline: Pt[], x: number, y: number, z: number, glow: number, mat = "glass") {
    const g = new T.ShapeGeometry(new T.Shape(outline.map((p) => new T.Vector2(...p))));
    g.setAttribute("color", new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(glow), 3));
    this.add(mat, g, x, y, z);
  }

  /** One pointed window with a stone surround and sill, facing +z, its foot at y. */
  lancet(w: number, h: number, x: number, y: number, z: number, glow: number, surround = 0.22) {
    const k = 1;
    const rise = archRise(w, k);
    const inner = lancet(w, h - rise, k, 5);
    const outer = lancet(w + surround * 2, h - rise + surround * 0.4, k, 5).map(([a, b]): Pt => [a, b - surround * 0.4]);
    this.slab("trim", outer, 0.32, x, y, z - 0.08, [inner]);
    this.box("trim", w + surround * 3, 0.24, 0.5, x, y - 0.3, z + 0.1);
    this.glaze(inner, x, y, z + 0.02, glow);
    if (w > 0.95) this.box("trim", 0.13, h - rise * 0.4, 0.16, x, y, z + 0.08);
  }

  /** A great window of `lights` tall panes under circles, facing +z. */
  tracery(w: number, h: number, lights: number, x: number, y: number, z: number, glow: number, pane = "glass") {
    const k = 0.95;
    const rise = archRise(w, k);
    const hs = h - rise;
    const inner = lancet(w, hs, k, 14);
    this.slab("trim", lancet(w + 1.1, hs + 0.2, k, 14).map(([a, b]): Pt => [a, b - 0.2]), 0.7, x, y, z - 0.25, [inner]);
    this.slab("trim", lancet(w + 1.8, hs + 0.2, k, 14).map(([a, b]): Pt => [a, b - 0.2]), 0.35, x, y, z - 0.25, [lancet(w + 1.0, hs + 0.2, k, 14).map(([a, b]): Pt => [a, b - 0.19])]);
    this.glaze(inner, x, y, z + 0.02, glow, pane);
    const bay = w / lights;
    const bar = Math.min(0.2, bay * 0.14);
    for (let i = 0; i < lights; i++) {
      const cx = x - w / 2 + bay * (i + 0.5);
      const own = lancet(bay - bar, hs * 0.86, 1, 6);
      this.slab("trim", lancet(bay + bar, hs * 0.86, 1, 6), 0.26, cx, y, z + 0.02, [own.map(([a, b]): Pt => [a, Math.max(b, 0.02)])]);
      this.box("trim", bay, bar, 0.2, cx, y + hs * 0.45, z + 0.02);
    }
    const ring = (r: number, cx: number, cy: number) => {
      const g = new T.TorusGeometry(r, bar * 0.8, 6, 24);
      this.add("trim", g, cx, cy, z + 0.12);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        this.add("trim", new T.TorusGeometry(r * 0.42, bar * 0.5, 5, 14), cx + Math.cos(a) * r * 0.46, cy + Math.sin(a) * r * 0.46, z + 0.12);
      }
    };
    const top = y + hs + rise;
    ring(w * 0.17, x, top - rise * 0.5);
    if (lights >= 4) {
      ring(w * 0.105, x - w * 0.235, y + hs + rise * 0.16);
      ring(w * 0.105, x + w * 0.235, y + hs + rise * 0.16);
    }
  }

  /** The cut stones of a pointed arch, each its own block, with a keystone. Faces +z. */
  voussoirs(w: number, hs: number, k: number, ring: number, depth: number, x: number, y: number, z: number, n: number, mat = "trim", seed = 5) {
    const rnd = seeded(seed);
    const R = w * k;
    const c = R - w / 2; // each arc is struck from the far side of the centre line
    const end = Math.acos(c / R);
    for (const s of [-1, 1]) {
      for (let i = 0; i < n; i++) {
        const gap = 0.006 / R;
        const [a0, a1] = [(i / n) * end + gap, ((i + 1) / n) * end - gap];
        const p = (a: number, r: number): Pt => [s * (Math.cos(a) * r - c), hs + Math.sin(a) * r];
        const pts = [p(a0, R), p(a0, R + ring), p(a1, R + ring), p(a1, R)];
        // The last pair meet on the centre line.
        if (i === n - 1) for (const q of pts) if (s * q[0] < 0) q[0] = 0;
        this.slab(mat, s > 0 ? pts : pts.reverse(), depth + rnd() * 0.05, x, y, z);
      }
      // Jambs: long and short work, as masons bond a doorway into a wall.
      const blocks = Math.max(2, Math.round(hs / 0.5));
      for (let i = 0; i < blocks; i++) {
        const wide = i % 2 ? ring : ring * 1.45;
        this.box(mat, wide - 0.02, hs / blocks - 0.025, depth + rnd() * 0.04, x + s * (w / 2 + wide / 2), y + (i * hs) / blocks, z + depth / 2);
      }
    }
    const top = hs + archRise(w, k);
    this.slab(mat, [[-ring * 0.32, top - 0.1], [ring * 0.32, top - 0.1], [ring * 0.5, top + ring * 1.35], [-ring * 0.5, top + ring * 1.35]], depth + 0.14, x, y, z);
  }

  /** A moulded picture frame facing +z, centred on x and y. `across` is the width of the moulding. */
  frame(w: number, h: number, across: number, x: number, y: number, z: number, mat = "gilt") {
    const section: Pt[] = [[0, 0.02], [across * 0.12, 0.05], [across * 0.3, 0.035], [across * 0.55, 0.085], [across * 0.78, 0.095], [across, 0.05], [across, 0]];
    const corner = (i: number, o: number): Pt => [[-w / 2 - o, -h / 2 - o], [w / 2 + o, -h / 2 - o], [w / 2 + o, h / 2 + o], [-w / 2 - o, h / 2 + o]][i % 4] as Pt;
    for (let s = 0; s < 4; s++) {
      for (let k = 0; k + 1 < section.length; k++) {
        const [[o0, z0], [o1, z1]] = [section[k], section[k + 1]];
        const [a, b, c, d] = [corner(s, o1), corner(s + 1, o1), corner(s + 1, o0), corner(s, o0)];
        const len = s % 2 ? h : w;
        this.quad(mat, [a[0] + x, a[1] + y, z1 + z], [b[0] + x, b[1] + y, z1 + z], [c[0] + x, c[1] + y, z0 + z], [d[0] + x, d[1] + y, z0 + z], [[0, o1], [len, o1], [len, o0], [0, o0]]);
      }
    }
  }
}

/** How far a pointed arch rises above its springing. `k` is the radius over the width: 1 is equilateral. */
export const archRise = (w: number, k: number) => Math.sqrt((w * k) ** 2 - (w * k - w / 2) ** 2);

/** The outline of a pointed opening: foot at 0, springing at `hs`, anticlockwise. */
export function lancet(w: number, hs: number, k = 1, n = 8): Pt[] {
  const R = w * k;
  const c = R - w / 2;
  const end = Math.acos(c / R);
  const right = Array.from({ length: n + 1 }, (_, i): Pt => [Math.cos((i / n) * end) * R - c, hs + Math.sin((i / n) * end) * R]);
  const left = right.slice(0, -1).reverse().map(([a, b]): Pt => [-a, b]);
  return [[-w / 2, 0], [w / 2, 0], ...right, ...left];
}
