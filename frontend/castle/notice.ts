import * as T from "three";
import { airy } from "./day";
import { bronze, iron, stoneScans } from "./field/surfaces";
import { type Mason, type Pt, seeded } from "./kit";
import { bake } from "./nature";
import { NOISE } from "./noise";
import type { Lamp } from "./rooms";
import type { Spot } from "./wing";

/**
 * Every notice out of doors, on the pier and at the flying field: a broken stone tablet, held in a
 * frame of rough blocks that have cracked, chipped and gone green, with an iron lantern for the night.
 */

/** Cushions of moss: thousands of tiny leaves, seen as a soft nap that is bright at the tips. */
function moss(): T.Material {
  const m = new T.MeshStandardMaterial({ roughness: 1, envMapIntensity: 0.6 });
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vAt;").replace("#include <fog_vertex>", "#include <fog_vertex>\nvAt = (modelMatrix * vec4(transformed, 1.)).xyz;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vAt;${NOISE}`)
      .replace("#include <map_fragment>", `float nap = n3(vAt * 46.) * .6 + n3(vAt * 105.) * .4, tone = n3(vAt * 3.5);
        float edge = pow(1. - abs(dot(normalize(vNormal), normalize(vViewPosition))), 2.);
        diffuseColor.rgb = mix(vec3(.012,.018,.005), mix(vec3(.042,.060,.014), vec3(.085,.078,.024), tone), nap * nap * 1.7) + vec3(.018,.024,.007) * edge;`);
  };
  m.customProgramCacheKey = () => "moss";
  return airy(m);
}

/**
 * Cracks and weathering, worked out once and kept as a picture that meets itself at every edge, eight
 * cells to a side. Red: long cracks, the seams of a cracked mass bent out of true, open here and healed
 * there. Green: hairlines. Blue: broad patches. Alpha: grain.
 */
const baked: { value: T.Texture | null } = { value: null };
export function cutStone(renderer: T.WebGLRenderer, small: boolean): T.WebGLRenderTarget {
  const target = bake(
    renderer,
    1024,
    `float tn(vec2 p, float per, float s){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
      #define H(o) h31(vec3(mod(i + o, per), s))
      return mix(mix(H(vec2(0.)), H(vec2(1.,0.)), f.x), mix(H(vec2(0.,1.)), H(vec2(1.)), f.x), f.y); }
    float tf(vec2 p, float per, float s){ return tn(p, per, s) * .5 + tn(p * 2., per * 2., s + 1.) * .25 + tn(p * 4., per * 4., s + 2.) * .15 + tn(p * 8., per * 8., s + 3.) * .1; }
    float seam(vec2 p, float per, float wide, float s){
      p += (vec2(tn(p * 2., per * 2., s), tn(p * 2., per * 2., s + 5.)) - .5) * .6 + (vec2(tn(p * 9., per * 9., s + 1.), tn(p * 9., per * 9., s + 6.)) - .5) * .14;
      vec2 c = floor(p), f = fract(p); float a = 9., b = 9.;
      for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) { vec2 o = vec2(x, y), k = mod(c + o, per); vec2 q = o + vec2(h31(vec3(k, s + 11.)), h31(vec3(k, s + 12.))) - f; float d = dot(q, q); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
      float w = wide * smoothstep(.18, .62, tn(p * .5, per * .5, s + 20.) * .5 + tn(p * 2., per * 2., s + 21.) * .5);
      return w <= .001 ? 0. : 1. - smoothstep(w * .25, w, sqrt(b) - sqrt(a)); }
    void main(){ vec2 p = at * 8.; gl_FragColor = vec4(seam(p, 8., .075, 1.), seam(p * 3., 24., .07, 40.), tf(p, 8., 70.), tn(p * 25., 200., 90.)); }`,
    true,
  );
  target.texture.anisotropy = small ? 2 : 8;
  baked.value = target.texture;
  return target;
}

/**
 * Old stone. `tablet` is the slab that carries the words: darker, dressed flatter with a chisel, and
 * cracked mostly round its edges, so that light letters stay easy to read on it.
 */
function oldStone(face: T.Texture, relief: T.Texture, tablet: boolean): T.Material {
  const m = new T.MeshStandardMaterial({ roughness: 0.92, envMapIntensity: 0.8 });
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { baked, face: { value: face }, relief: { value: relief } });
    // Every block is cut from its own part of the rock: its number is kept where a texture's place would be.
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vAt, vUp; varying vec2 vOwn;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvUp = mat3(modelMatrix) * normal; vOwn = uv;")
      .replace("#include <fog_vertex>", "#include <fog_vertex>\nvAt = (modelMatrix * vec4(transformed, 1.)).xyz;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vAt, vUp; varying vec2 vOwn; uniform sampler2D face, relief, baked;${NOISE}
        vec4 worn4(vec3 p, vec3 b){ p /= 8.; return texture2D(baked, p.zy + .31) * b.x + texture2D(baked, p.xz) * b.y + texture2D(baked, p.xy) * b.z; }
        vec3 three(sampler2D m, vec3 p, vec3 b){ return texture2D(m, p.zy).rgb * b.x + texture2D(m, p.xz).rgb * b.y + texture2D(m, p.xy).rgb * b.z; }`)
      .replace("#include <map_fragment>", `
        vec3 up = normalize(vUp), b = pow(abs(up), vec3(5.)); b /= b.x + b.y + b.z;
        vec3 own = ${tablet ? "vec3(0.)" : "vec3(vOwn.x * 7.3, vOwn.x * 3.1, vOwn.x * 5.7)"}, q = vAt + own;
        vec3 near3 = three(face, q * .62, b), wide3 = three(face, q * .21, b);
        float g = dot(near3, vec3(.35,.5,.15)) * .6 + dot(wide3, vec3(.35,.5,.15)) * .4;
        vec4 k = worn4(q * ${tablet ? "1.05" : "1.5"}, b), k2 = worn4(q * 2.5 + 3.7, b);
        float broad = k.b, fine = k.a, grit = k2.a, big = k.r, small = k.g * smoothstep(.38, .62, broad + big * .4);
        float crack = max(big, small * .75);
        // Where flakes have come away the stone is paler, with a sharp lip.
        float flake = smoothstep(.60, .615, k2.b), lip = flake * (1. - smoothstep(.615, .66, k2.b));
        // Pits, as limestone gets them, and rain that has run down and left its dirt.
        float pits = smoothstep(.70, .82, n3(q * 21.)) * smoothstep(.4, .7, broad + .1);
        float runs = n3(vec3(vAt.x * 7., vAt.y * .5, vAt.z * 7.)) * n3(vec3(vAt.x * 19., vAt.y * .9, vAt.z * 19.));
        vec3 c = mix(vec3(.205,.205,.20), vec3(.25,.24,.215), n3(q * .9)) * (.28 + g * 2.1) * (.8 + fine * .22 + grit * .16) * ${tablet ? "1." : "(.72 + vOwn.y * .55)"};
        c = mix(c, c * 1.4 + .012, flake * .55) * (1. - lip * .45) * (1. - pits * .55) * (1. - smoothstep(.12, .42, runs) * ${tablet ? ".14" : ".45"});
        // Lichen: pale grey-green rounds, and a little of the orange kind.
        float spot = n3(q * 6.5 + 3.) * .7 + fine * .3, ring = smoothstep(.62, .68, spot) * smoothstep(.45, .58, 1. - broad);
        c = mix(c, mix(vec3(.26,.275,.22), vec3(.30,.17,.05), step(.6, k2.b)) * (.7 + fine * .5), ring * ${tablet ? ".22" : ".6"});
        ${tablet ? "vec2 way = vec2(q.y * .8 + (q.x + q.z) * .6, (q.x + q.z) * .8 - q.y * .6); c = mix(c, vec3(dot(c, vec3(.35,.5,.15))) * vec3(.94,1.,1.04), .8) * .27 * (.84 + n3(vec3(way.x * 40., way.y * 9., 2.)) * .32) * (.7 + broad * .6); // the strokes of a broad chisel" : ""}
        c *= 1. - crack * .93;
        // Moss takes the cracks first, then the ledges, then the damp side.
        float green = smoothstep(.56, .74, broad * .8 + up.y * .22 + crack * .22 + flake * .06 + n3(q * .8 + 90.) * .22 - ${tablet ? ".30" : ".06"});
        c = mix(c, mix(vec3(.016,.023,.007), vec3(.062,.070,.022), fine * .6 + grit * .4), green * .88);
        diffuseColor.rgb = c;
        // A crack has two walls: the one that faces the sun or moon is bright, the other is in shade.
        vec3 toward = airFrom * .016 * (1. - smoothstep(6., 20., length(vViewPosition)));
        float wall = big - worn4((q + toward) * ${tablet ? "1.05" : "1.5"}, b).r;
        diffuseColor.rgb *= 1. + clamp(wall, -.6, 1.) * .55 * (1. - crack);`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = clamp(.98 - g * .25 + green * .1, .7, 1.);")
      .replace("#include <normal_fragment_maps>", `vec3 lean = (three(relief, q * .62, b) * 2. - 1.) * ${tablet ? ".5" : "1.25"};
        normal = normalize(normal + mat3(viewMatrix) * (vec3(0., lean.y, lean.x) * b.x + vec3(lean.x, 0., -lean.y) * b.y + vec3(lean.x, lean.y, 0.) * b.z));`);
  };
  m.customProgramCacheKey = () => `old-stone${tablet}`;
  return airy(m);
}

/** What a notice is made of, by the names `notice` builds with. */
export function noticeMaterials(small: boolean): Record<string, T.Material> {
  const { rust, cliff, cliffN } = stoneScans(small);
  return { old: oldStone(cliff, cliffN, false), tablet: oldStone(cliff, cliffN, true), moss: moss(), rust: iron({ rust }), bronze: bronze(), ember: airy(new T.MeshBasicMaterial({ color: new T.Color(7, 3.4, 1.1) })) };
}

const lump = (x: number, y: number, z: number) => Math.sin(x * 1.7 + y * 2.3) * Math.cos(z * 1.9 - y * 1.1) * 0.6 + Math.sin(x * 4.1 - z * 3.7 + y * 5.3) * 0.4;

/** One block as a mason's hammer left it: corners knocked round, faces uneven, a bite out of an edge here and there. Stands on `y`. */
function block(m: Mason, r: () => number, w: number, h: number, d: number, x: number, y: number, z: number, { turn = 0, tilt = 0, worn = 0.026 } = {}) {
  const cut = (v: number) => Math.min(20, Math.max(4, Math.round(v / 0.055)));
  const g = new T.BoxGeometry(w, h, d, cut(w), cut(h), cut(d));
  const p = g.attributes.position;
  const [k, own, shade] = [r() * 40, r(), r()];
  const bites = Array.from({ length: 2 + Math.floor(r() * 3) }, () => ({ at: new T.Vector3((r() < 0.5 ? -1 : 1) * w * 0.5, (r() - 0.5) * h, d * 0.5), r: 0.05 + r() * 0.11 })).map((b, i) => {
    // Every other one is on a level edge instead of an upright one.
    if (i % 2) b.at.set((r() - 0.5) * w, (r() < 0.5 ? -1 : 1) * h * 0.5, d * 0.5);
    return b;
  });
  const v = new T.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    // How near this point is to the edges: two walls close at once is an edge, three a corner.
    const near = [w / 2 - Math.abs(v.x), h / 2 - Math.abs(v.y), d / 2 - Math.abs(v.z)].map((q) => Math.max(0, 1 - q / 0.05)).sort((a, b) => b - a);
    const edge = near[1] * near[0];
    const rough = lump(v.x * 5 + k, v.y * 5, v.z * 5 + k);
    const n = v.clone().normalize();
    v.addScaledVector(n, -edge * worn * (1.1 + rough * 0.9) - near[2] * worn * 0.4 + rough * 0.011);
    for (const b of bites) {
      const far = v.distanceTo(b.at) + rough * 0.02;
      if (far < b.r) v.addScaledVector(v.clone().sub(b.at.clone().multiplyScalar(0.6)).normalize().negate(), (b.r - far) * 0.55);
    }
    p.setXYZ(i, v.x, v.y, v.z);
    g.attributes.uv.setXY(i, own, shade);
  }
  // The sides of a box do not share their points, so its light is worked out from the shape as a whole.
  smoothed(g);
  if (tilt) g.rotateZ(tilt);
  m.add("old", g, x, y + h / 2, z, turn);
}

/** Normals that run on across the seams of a box, wherever two points lie in the same place. */
function smoothed(g: T.BufferGeometry) {
  g.computeVertexNormals();
  const { position: p, normal: n } = g.attributes;
  const met = new Map<string, T.Vector3>();
  const key = (i: number) => `${Math.round(p.getX(i) * 2000)},${Math.round(p.getY(i) * 2000)},${Math.round(p.getZ(i) * 2000)}`;
  for (let i = 0; i < p.count; i++) {
    const q = met.get(key(i)) ?? new T.Vector3();
    met.set(key(i), q.add(new T.Vector3().fromBufferAttribute(n as T.BufferAttribute, i)));
  }
  for (let i = 0; i < p.count; i++) {
    const q = met.get(key(i))!.clone().normalize();
    n.setXYZ(i, q.x, q.y, q.z);
  }
}

/** A line that breaks as stone does: in short straight runs, never quite the same way twice. */
function broken(r: () => number, a: Pt, b: Pt, steps: number, wild: number): Pt[] {
  return Array.from({ length: steps + 1 }, (_, i): Pt => {
    const t = i / steps;
    const off = i === 0 || i === steps ? 0 : (r() - 0.5) * wild;
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const long = Math.hypot(dx, dy) || 1;
    return [a[0] + dx * t - (dy / long) * off, a[1] + dy * t + (dx / long) * off];
  });
}

/** `low` is the ground it stands on, `side` where its lantern hangs (0 for none), `slim` how much of its full breadth the stone round the tablet has, and `seed` makes each one's stones, cracks and moss its own. */
export function notice(m: Mason, s: Spot, { low, side = 1, slim = 1, seed = 37 }: { low: number; side?: number; slim?: number; seed?: number }): Lamp | null {
  const r = seeded(seed);
  const jog = (k: number) => (r() - 0.5) * k;
  const [x, y] = [s.w / 2, s.h / 2];
  const [foot, head] = [s.at.y - y, s.at.y + y];
  const cushion = (cx: number, cy: number, cz: number, wide: number, high: number, deep: number) => {
    const g = new T.IcosahedronGeometry(1, 3);
    const p = g.attributes.position;
    const k = r() * 9;
    for (let i = 0; i < p.count; i++) {
      const [a, b, c] = [p.getX(i), p.getY(i), p.getZ(i)];
      const swell = 1 + 0.16 * Math.sin(a * 5 + k) * Math.cos(c * 6 + k) + 0.08 * Math.sin(a * 13 + b * 9 + k);
      p.setXYZ(i, a * wide * swell, b * high * swell, c * deep * swell);
    }
    g.computeVertexNormals();
    m.add("moss", g, cx, cy, cz);
  };
  /** A course of blocks from one end to the other, with open joints and no two of one length. */
  const course = (from: number, to: number, bottom: number, high: number, deep: number, z: number, about: number) => {
    const n = Math.max(1, Math.round((to - from) / about));
    const cuts = Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n + (i && i < n ? jog(about * 0.4) : 0));
    for (let i = 0; i < n; i++) block(m, r, cuts[i + 1] - cuts[i] - 0.012, high * (0.97 + r() * 0.05), deep * (0.94 + r() * 0.1), (cuts[i] + cuts[i + 1]) / 2, bottom, z + jog(0.05), { turn: jog(0.03), tilt: jog(0.014) });
  };

  m.at(s.at.x, 0, s.at.z, s.ry, () => {
    // Behind the open joints it is dark rubble, not daylight.
    m.box("tablet", 2 * x + 0.5 * slim, head - low + 0.2, 0.3, 0, low, -0.4);

    // The tablet, in three pieces: a corner has come off, and it has split across. The breaks keep to the edges, away from the words.
    const [w, h] = [x + 0.05, y + 0.05];
    const e = r() < 0.5 ? -1 : 1;
    const corner = broken(r, [e * w, h * (0.42 + jog(0.2))], [e * w * (0.62 + jog(0.12)), h], 5, 0.09);
    const split = broken(r, [-e * w, -h * (0.62 + jog(0.12))], [-e * w * (0.36 + jog(0.2)), -h], 6, 0.08);
    const piece = (outline: Pt[], z: number, turn: number) => {
      const shape = new T.Shape(outline.map(([a, b]) => new T.Vector2(a, b)));
      const g = new T.ExtrudeGeometry(shape, { depth: 0.09, bevelEnabled: true, bevelThickness: 0.014, bevelSize: 0.008, bevelOffset: -0.013, bevelSegments: 2 }).rotateZ(turn);
      m.add("tablet", g, 0, s.at.y, z);
    };
    piece([...corner, [-e * w, h], ...split, [e * w, -h]], -0.125, 0);
    piece([...corner.map(([a, b]): Pt => [a + e * 0.022, b + 0.016]), [e * w, h]], -0.15, e * 0.02);
    piece([...split.map(([a, b]): Pt => [a - e * 0.018, b - 0.018]), [-e * w, -h]], -0.145, -e * 0.014);

    // The foot: a rough footing with a step on it, sunk and parted in the middle.
    const base = Math.max(0.2, foot - low);
    const lower = Math.min(0.42, base * 0.55);
    course(-x - 0.72 * slim, x + 0.72 * slim, low - 0.3, lower + 0.3, 1.3, -0.2, 0.85);
    course(-x - 0.52 * slim, x + 0.52 * slim, low + lower, base - lower - 0.005, 0.96, -0.2, 0.7);

    // Jambs: single stones and pairs by turns, none quite over the one below.
    for (const q of [-1, 1])
      for (let up = foot; up < head - 0.02; ) {
        const high = head - up < 0.5 ? head - up : 0.26 + r() * 0.24;
        const wide = (0.4 + r() * 0.1) * slim;
        block(m, r, wide, high - 0.008, 0.58 + r() * 0.1, q * (x + wide / 2 - 0.02) + jog(0.03), up, -0.2 + jog(0.06), { turn: jog(0.06), tilt: jog(0.02) });
        up += high;
      }
    // A lintel cracked right through: its halves have sagged towards each other.
    const over = x + 0.56 * slim;
    const at = jog(over * 0.7);
    for (const [a, b, sag] of [[-over, at, -1], [at, over, 1]] as const) block(m, r, b - a - 0.01, 0.37, 0.82, (a + b) / 2, head - 0.012, -0.2, { tilt: sag * 0.014, worn: 0.05 });
    // Over it a gable of rough courses. The top stone has slipped, and one end has lost a piece.
    const top = head + 0.36;
    const steep = 0.42;
    let half = over + 0.02;
    let up = top;
    for (let i = 0; half > 0.2; i++) {
      const high = 0.2 + r() * 0.05;
      course(-half + (i === 1 && e < 0 ? 0.16 : 0), half - (i === 1 && e > 0 ? 0.16 : 0), up, high, 0.7 - i * 0.04, -0.2, 0.55);
      // Ledges of moss on each step.
      for (const q of [-1, 1]) cushion(q * (half - 0.2), up + high - 0.02, -0.12 + jog(0.2), 0.05 + r() * 0.07, 0.025 + r() * 0.02, 0.1 + r() * 0.08);
      up += high;
      half -= (high / steep) * (0.85 + r() * 0.25);
    }
    block(m, r, 0.42, 0.24, 0.5, jog(0.12), up - 0.02, -0.2, { turn: 0.25, tilt: 0.09, worn: 0.06 });
    // What has fallen lies in front of the foot.
    for (let i = 0; i < 4; i++) block(m, r, 0.12 + r() * 0.16, 0.08 + r() * 0.1, 0.12 + r() * 0.14, (r() * 2 - 1) * (x + 0.4), low - 0.015, 0.54 + r() * 0.16, { turn: r() * 3, tilt: jog(0.4), worn: 0.05 });

    // An atom cut into the gable, with what is left of its gilding.
    for (let k = 0; k < 3; k++) m.add("bronze", new T.TorusGeometry(0.17, 0.011, 6, 40).scale(1, 0.38, 1).rotateZ((k * Math.PI) / 3 + Math.PI / 2), 0, top + 0.24, 0.165);
    m.add("bronze", new T.SphereGeometry(0.03, 10, 8), 0, top + 0.24, 0.165);

    // Moss: thick on every ledge, hanging from the lintel, climbing from the damp grass, and packed into the breaks of the tablet.
    for (let i = 0; i < 18; i++) cushion((r() * 2 - 1) * over, top + 0.0, 0.14 + r() * 0.05, 0.05 + r() * 0.14, 0.02 + r() * 0.03, 0.05 + r() * 0.03);
    for (let i = 0; i < 14; i++) cushion((r() < 0.5 ? -1 : 1) * (x + (0.06 + r() * 0.34) * slim), head + 0.02 - r() * r() * 1.1, 0.1, 0.03 + r() * 0.08, 0.05 + r() * 0.12, 0.022);
    for (let i = 0; i < 26; i++) cushion((r() * 2 - 1) * (x + 0.5 * slim), foot - 0.005, 0.1 + r() * 0.18, 0.05 + r() * 0.12, 0.016 + r() * 0.03, 0.04 + r() * 0.08);
    for (let i = 0; i < 20; i++) cushion((r() * 2 - 1) * (x + 0.65 * slim), low + lower, 0.32 + r() * 0.12, 0.07 + r() * 0.16, 0.025 + r() * 0.04, 0.06 + r() * 0.08);
    for (const line of [corner, split]) for (const [a, b] of line) if (r() < 0.7) cushion(a, s.at.y + b, -0.032, 0.018 + r() * 0.03, 0.015 + r() * 0.03, 0.014);

    // An iron arm let into the lintel, and the lantern on it, hung clear of the words.
    if (!side) return;
    const [ax, ay, az] = [side * (x + 0.32), head + 0.2, 0.2];
    m.add("rust", new T.TubeGeometry(new T.CatmullRomCurve3([[ax, ay - 0.42, az - 0.1], [ax + side * 0.02, ay - 0.05, az + 0.1], [ax + side * 0.12, ay + 0.24, az + 0.34], [ax + side * 0.2, ay + 0.2, az + 0.62], [ax + side * 0.2, ay + 0.06, az + 0.64]].map((p) => new T.Vector3(...(p as [number, number, number])))), 24, 0.026, 8));
    m.add("rust", new T.TorusGeometry(0.045, 0.012, 6, 16), ax + side * 0.2, ay + 0.02, az + 0.64);
    const [lx, ly, lz] = [ax + side * 0.2, ay - 0.56, az + 0.64];
    m.faceted("rust", [[0.2, 0], [0.2, 0.04], [0.15, 0.06]], 6, lx, ly, lz);
    m.faceted("rust", [[0.23, 0.36], [0.24, 0.39], [0.1, 0.5], [0.05, 0.53], [0.02, 0.58]], 6, lx, ly, lz);
    for (let k = 0; k < 6; k++) m.box("rust", 0.018, 0.32, 0.018, lx + Math.cos((k * Math.PI) / 3) * 0.165, ly + 0.05, lz + Math.sin((k * Math.PI) / 3) * 0.165);
    m.lathe("ember", [[0.001, 0.08], [0.045, 0.11], [0.055, 0.17], [0.03, 0.25], [0.001, 0.31]], 10, lx, ly, lz);
  });
  if (!side) return null;
  // The light stands a little in front of its lantern, so that it falls on the tablet and not only on the stone beside it.
  const at = new T.Vector3(side * (x + 0.35), head - 0.2, 1.25).applyAxisAngle(new T.Vector3(0, 1, 0), s.ry).add(new T.Vector3(s.at.x, 0, s.at.z));
  return { at: [at.x, at.y, at.z], colour: "#ffab5c", power: 26, reach: 12, flicker: true };
}
