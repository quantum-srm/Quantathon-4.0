import * as T from "three";
import { makeBroom } from "./broom";
import { airy, day, hour, lucent } from "./day";
import { OVAL, TURF, height } from "./headland";
import { Mason, rest, seeded } from "./kit";
import { HOUSE_CLOTH, type Materials } from "./materials";
import { makeMeadow } from "./meadow";
import { NOISE } from "./noise";
import { lamp } from "./outside";
import { ENOUGH, PAIRS, qubit } from "./qubit";
import type { Lamp } from "./rooms";
import type { Spot } from "./wing";

/**
 * The flying field: a stadium of timber and cloth on an island in the lake. Tall towers hung in the
 * colours of the four houses, with stands between them, round an oval of mown grass; five orbits on
 * masts that the broom flies its laps through, the golden ticket hanging
 * in the air, and the atom of "Catch the qubit". Fetched only once a visitor is on the way there.
 */

/** Where the orbits stand, how wide each is, how high its middle is, and which way it is turned. */
const RINGS = [
  { x: -38, z: -5, tall: 7.6, up: 10.5, ry: 0.95 },
  { x: -23, z: -17, tall: 8.4, up: 14, ry: 0.5 },
  { x: 2, z: -22, tall: 9.4, up: 11.5, ry: -0.12 },
  { x: 25, z: -16, tall: 8.4, up: 14.5, ry: -0.55 },
  { x: 39, z: -4, tall: 7.6, up: 10.5, ry: -0.95 },
];
const TEAL = new T.Color("#7ff5e4");
const GOLD = new T.Color("#ffc65a");

/** Paint on a canvas once, and keep it as a picture. */
function painted(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): T.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/* Banners --------------------------------------------------------------------------------------- */

const CLOTH = { w: 1.55, h: 5 };
/** The four houses' signs, as in `Sigil.tsx`: a circuit, a network, a lattice and a tunnelled barrier. */
const SIGNS = [
  "M4 22H20M44 22H92M4 58H92M66 22V66M20 10H44V34H20ZM27 16V28M37 16V28M27 22H37M74 58a8 8 0 1 1-16 0a8 8 0 1 1 16 0",
  "M14 20L48 12M14 20L48 40M14 20L48 68M14 60L48 12M14 60L48 40M14 60L48 68M48 12L82 40M48 40H82M48 68L82 40",
  "M12 10L72 10M17 30L77 30M22 50L82 50M27 70L87 70M12 10L27 70M32 10L47 70M52 10L67 70M72 10L87 70",
  "M4 14C12 62 26 62 34 40S48 10 56 40 74 92 92 14M27 50H33M40 50H46M53 50H59",
];

/** Four cloths side by side in one picture. */
function cloths(): T.CanvasTexture {
  return painted(1024, 1024, (g) => {
    HOUSE_CLOTH.forEach((colour, i) => {
      const x = i * 256;
      g.save();
      g.beginPath();
      g.rect(x, 0, 256, 1024);
      g.clip();
      g.fillStyle = colour;
      g.fillRect(x, 0, 256, 1024);
      // A darker chief and foot, divided by gold, and a gold hem.
      g.fillStyle = "rgb(0 0 0 / .3)";
      g.fillRect(x, 0, 256, 150);
      g.fillRect(x, 820, 256, 204);
      g.fillStyle = "#e3b65c";
      for (const y of [150, 806]) g.fillRect(x, y, 256, 14);
      g.lineWidth = 16;
      g.strokeStyle = "#e3b65c";
      g.strokeRect(x + 8, -20, 240, 1080);
      g.translate(x + 128, 478);
      g.scale(1.75, 1.75);
      g.translate(-48, -40);
      g.lineWidth = 4.2;
      g.lineCap = g.lineJoin = "round";
      g.strokeStyle = "#f6dfa4";
      g.stroke(new Path2D(SIGNS[i]));
      if (i === 1) for (const [a, b] of [[14, 20], [14, 60], [48, 12], [48, 40], [48, 68], [82, 40]]) { g.beginPath(); g.arc(a, b, 6, 0, 7); g.fillStyle = "#f6dfa4"; g.fill(); }
      g.restore();
    });
    // The weave, from a small patch laid over and over.
    const patch = document.createElement("canvas");
    patch.width = patch.height = 64;
    const p = patch.getContext("2d")!;
    const rnd = seeded(3);
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
      p.fillStyle = `rgb(0 0 0 / ${0.02 + ((x ^ y) & 1) * 0.05 + rnd() * 0.05})`;
      p.fillRect(x, y, 1, 1);
    }
    g.fillStyle = g.createPattern(patch, "repeat")!;
    g.fillRect(0, 0, 1024, 1024);
  });
}

/**
 * Cloth held by its pole and by an arm along the top. Ripples start at the pole, run out to the loose
 * edge and grow as they go; the loose corner lags and lifts.
 */
const WAVE = /* glsl */ `
vec3 cloth(vec2 at, float own){
  float u = at.x / ${CLOTH.w.toFixed(2)}, v = -at.y / ${CLOTH.h.toFixed(2)};
  float gust = .62 + .5 * n3(vec3(own * 3.1, time * .35, 1.));
  float loose = pow(u, 1.25) * (.16 + .84 * smoothstep(0., .45, v));
  float t = time * 3.6 + own * 5.;
  float z = sin(at.x * 3.6 - at.y * 1.05 - t) * .34 + sin(at.x * 5.2 + at.y * 2.1 - t * 1.45 + 1.) * .13 + sin(at.y * 1.35 + t * .55) * .26;
  z += .55 * v * u;
  // Folds gather in from the edge as they deepen.
  float x = at.x * (1. - .20 * loose * gust);
  float y = at.y - loose * (.10 - .16 * gust * v) + u * v * .05 * sin(t * .7);
  return vec3(x, y, z * loose * gust);
}`;

function banners(small: boolean, m: Mason): { mesh: T.InstancedMesh; map: T.Texture; posts: { x: number; z: number; r: number }[] } {
  const map = cloths();
  const g = new T.PlaneGeometry(CLOTH.w, CLOTH.h, small ? 10 : 16, small ? 16 : 30).translate(CLOTH.w / 2, -CLOTH.h / 2, 0);
  // The foot is cut to a swallowtail.
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y] = [p.getX(i) / CLOTH.w, -p.getY(i) / CLOTH.h];
    p.setY(i, p.getY(i) * (1 - Math.max(0, y - 0.7) * 0.42 * (1 - Math.abs(x * 2 - 1))));
  }
  const material = lucent(
    new T.MeshStandardMaterial({ map, roughness: 0.82, side: T.DoubleSide, envMapIntensity: 0.3 }),
    0.55,
    "#fff0dc",
    (shader) => {
      shader.uniforms.time = day.time;
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", `#include <common>\nattribute vec2 own; uniform float time;${NOISE}${WAVE}`)
        .replace("#include <uv_vertex>", "#include <uv_vertex>\nvMapUv = vec2((vMapUv.x + own.x) * .25, vMapUv.y);")
        .replace(
          "#include <beginnormal_vertex>",
          `vec3 c0 = cloth(position.xy, own.y), cx = cloth(position.xy + vec2(.04, 0.), own.y), cy = cloth(position.xy + vec2(0., .04), own.y);
          vec3 objectNormal = normalize(cross(cx - c0, cy - c0));`,
        )
        .replace("#include <begin_vertex>", "vec3 transformed = c0;");
      // Unlike a leaf, each face of a cloth is lit for itself.
      shader.fragmentShader = shader.fragmentShader.replace("#include <normal_fragment_begin>", T.ShaderChunk.normal_fragment_begin);
    },
    "banner",
  );
  const at: { x: number; z: number; ry: number }[] = [];
  // Behind the stands, one between each tower and the next, and a pair at the gate.
  for (let i = 0; i + 1 < TOWERS.length; i++) {
    const [x, z] = round((TOWERS[i].a + TOWERS[i + 1].a) / 2, 12.9);
    at.push({ x, z, ry: -0.42 + Math.sin(i * 7.3) * 0.1 });
  }
  at.push({ x: -20, z: 38, ry: -0.35 }, { x: 19, z: 38.4, ry: -0.45 });
  const mesh = new T.InstancedMesh(g, airy(material), at.length);
  const own = new Float32Array(at.length * 2);
  const o = new T.Object3D();
  const top = 12.2;
  at.forEach(({ x, z, ry }, i) => {
    const y = height(x, z);
    o.position.set(x, y + top - 0.18, z);
    o.rotation.set(0, ry, 0);
    o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix);
    own.set([i % 4, i * 0.77], i * 2);
    m.at(x, y, z, ry, () => {
      m.lathe("wood", [[0.11, -0.8], [0.1, 0], [0.055, top], [0.055, top + 0.12]], 10, 0, 0, 0);
      m.beam("wood", [-0.12, top - 0.1, 0], [CLOTH.w + 0.12, top - 0.1, 0], 0.045);
      m.add("gilt", new T.SphereGeometry(0.1, 14, 10), 0, top + 0.2, 0);
      m.add("gilt", new T.SphereGeometry(0.045, 10, 8), CLOTH.w + 0.14, top - 0.1, 0);
      // Sockets of stone, so that no pole stands on nothing.
      m.lathe("trim", [[0.3, -0.5], [0.3, 0.08], [0.2, 0.2], [0.09, 0.24]], 12, 0, 0, 0);
      for (let k = 0; k < 6; k++) m.add("iron", new T.TorusGeometry(0.062, 0.012, 6, 14).rotateX(Math.PI / 2), 0, top - 0.5 - k * 0.86, 0);
    });
  });
  g.setAttribute("own", new T.InstancedBufferAttribute(own, 2));
  // Its waves are made on the graphics card, so its bounds are unknown to the rest.
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  return { mesh, map, posts: at.map(({ x, z }) => ({ x, z, r: 0.45 })) };
}

/* The stadium ----------------------------------------------------------------------------------- */

/** A place on the ring that lies `out` metres outside the oval, `a` degrees round it: 0 at the right end, 90 at the gate. */
function round(a: number, out: number): [x: number, z: number, ry: number] {
  const t = (a * Math.PI) / 180;
  const [x, z] = [Math.cos(t) * (OVAL.x + out), Math.sin(t) * (OVAL.z + out)];
  // Turned to face outwards, square to the ring.
  return [x, z, Math.atan2(Math.cos(t) * (OVAL.z + out), Math.sin(t) * (OVAL.x + out))];
}

/** The towers in order round the ring, from one side of the gate to the other, four to a house. Those before the castle are lower. */
const TOWERS = [
  { a: 118, tall: 17 }, { a: 137, tall: 20 }, { a: 156, tall: 18.5 }, { a: 175, tall: 21 },
  { a: 194, tall: 19.5 }, { a: 213, tall: 18 }, { a: 232, tall: 15.5 }, { a: 252, tall: 13.5 },
  { a: 288, tall: 13.5 }, { a: 308, tall: 15.5 }, { a: 327, tall: 18 }, { a: 346, tall: 19.5 },
  { a: 365, tall: 21 }, { a: 384, tall: 18.5 }, { a: 403, tall: 20 }, { a: 422, tall: 17 },
].map((t, i) => ({ ...t, house: i >> 2 }));
const houseAt = (a: number) => TOWERS.reduce((best, t) => (Math.abs(t.a - a) < Math.abs(best.a - a) ? t : best)).house;
const TOWER = { half: 2.5, out: 15.4 };

/** What the towers and stands are hung with: broad stripes in two depths of a house's colour, a crest, and a band of stripes for the rest. */
function hangings(): T.CanvasTexture {
  return painted(1024, 1024, (g) => {
    HOUSE_CLOTH.forEach((colour, i) => {
      g.save();
      g.beginPath();
      g.rect(i * 256, 0, 256, 1024);
      g.clip();
      g.translate(i * 256, 0);
      g.fillStyle = colour;
      g.fillRect(0, 0, 256, 1024);
      g.fillStyle = "rgb(0 0 0 / .42)";
      for (const x of [0, 104, 208]) g.fillRect(x, 0, 48, 1024);
      g.fillStyle = "#e3b65c";
      for (const x of [48, 101, 152, 205]) g.fillRect(x, 0, 4, 1024);
      // The crest on a dark roundel. The cloth is twice as tall as wide, the picture three times: so it is drawn tall.
      g.save();
      g.translate(128, 330);
      g.scale(1, 1.5);
      g.beginPath();
      g.arc(0, 0, 88, 0, 7);
      g.fillStyle = "#17131a";
      g.fill();
      g.lineWidth = 9;
      g.strokeStyle = "#e3b65c";
      g.stroke();
      g.scale(1.35, 1.35);
      g.translate(-48, -40);
      g.lineWidth = 5;
      g.lineCap = g.lineJoin = "round";
      g.strokeStyle = "#f6dfa4";
      g.stroke(new Path2D(SIGNS[i]));
      g.restore();
      g.fillStyle = "#e3b65c";
      for (const [y, h] of [[0, 20], [700, 12], [742, 26], [768, 14], [990, 34]]) g.fillRect(0, y, 256, h);
      g.restore();
    });
  });
}

type Hung = { x: number; y: number; z: number; ry: number; w: number; h: number; house: number; plain: boolean };

/** Cloth hung from its top edge in soft pleats, its foot cut in scallops. The wind fills it a little. */
const PLEATS = /* glsl */ `
vec3 pleat(vec2 at, vec2 size, float own){
  float v = -at.y, x = at.x * size.x;
  float gust = .5 + .6 * n3(vec3(own * 2.3, time * .3, 4.));
  float z = (sin(x * 4.4 + own * 3.) * .075 + sin(x * 7.9 + own + v * 1.3) * .03) * (.35 + .65 * v);
  z += v * (1.15 - v) * gust * (.22 + .13 * sin(time * 1.5 + own * 4. + x * .7)) * min(1., size.y * .25);
  float n = max(1., floor(size.x / 1.25 + .5));
  float y = at.y * (1. - (1. - abs(sin(at.x * 3.14159 * n))) * .45 / size.y);
  return vec3(at.x, y, z);
}`;

function drapes(small: boolean, list: Hung[], map: T.Texture): T.InstancedMesh {
  const g = new T.PlaneGeometry(1, 1, small ? 16 : 30, small ? 5 : 9).translate(0, -0.5, 0);
  const material = lucent(
    new T.MeshStandardMaterial({ map, roughness: 0.85, side: T.DoubleSide, envMapIntensity: 0.3 }),
    0.35,
    "#fff0dc",
    (shader) => {
      shader.uniforms.time = day.time;
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", `#include <common>\nattribute vec3 own; uniform float time;${NOISE}${PLEATS}`)
        .replace("#include <uv_vertex>", "#include <uv_vertex>\nvMapUv = vec2((vMapUv.x * .98 + .01 + own.x) * .25, own.z > .5 ? vMapUv.y * .245 : .25 + vMapUv.y * .75);")
        .replace(
          "#include <beginnormal_vertex>",
          `vec2 size = vec2(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz));
          vec3 c0 = pleat(position.xy, size, own.y), cx = pleat(position.xy + vec2(.012, 0.), size, own.y), cy = pleat(position.xy + vec2(0., .02), size, own.y);
          vec3 objectNormal = normalize(cross(cx - c0, cy - c0));`,
        )
        .replace("#include <begin_vertex>", "vec3 transformed = c0;");
      shader.fragmentShader = shader.fragmentShader.replace("#include <normal_fragment_begin>", T.ShaderChunk.normal_fragment_begin);
    },
    "drape",
  );
  const mesh = new T.InstancedMesh(g, airy(material), list.length);
  const own = new Float32Array(list.length * 3);
  const o = new T.Object3D();
  list.forEach((d, i) => {
    o.position.set(d.x, d.y, d.z);
    o.rotation.set(0, d.ry, 0);
    o.scale.set(d.w, d.h, 1);
    o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix);
    own.set([d.house, i * 0.61, d.plain ? 1 : 0], i * 3);
  });
  g.setAttribute("own", new T.InstancedBufferAttribute(own, 3));
  mesh.frustumCulled = false;
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/** One tower: four legs braced with timber, a box to watch from, a roof of cloth and a flag. Its hangings are added to `hung`. */
function tower(m: Mason, t: (typeof TOWERS)[number], hung: Hung[]) {
  const [x, z, ry] = round(t.a, TOWER.out);
  const h = TOWER.half;
  const [foot, floor, eaves] = [TURF - 1.4, t.tall - 5.2, t.tall - 2.2];
  m.at(x, TURF, z, ry, () => {
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      m.box("oak", 0.34, eaves + 1.4, 0.34, i * h, foot - TURF, j * h);
      m.box("trim", 0.8, 1.5, 0.8, i * h, -1.2, j * h);
    }
    // Rails and crossed braces, side by side up the legs.
    for (let k = 0; k < 4; k++) {
      const turn = new T.Matrix4().makeRotationY((k * Math.PI) / 2);
      m.with(turn, () => {
        for (const y of [3.4, floor, floor + 1.1]) m.beam("oak", [-h, y, h], [h, y, h], 0.2);
        for (const s of [-1, 1]) m.beam("oak", [s * h, 0.2, h], [-s * h, 3.3, h], 0.13);
        // The rail of the box, with a crossed panel each side of a post.
        m.box("oak", 0.16, 3, 0.16, 0, floor, h);
        for (const s of [-1, 1]) for (const e of [0, 1]) m.beam("oak", [e ? s * h : 0, floor + 0.1, h], [e ? 0 : s * h, floor + 1.05, h], 0.07);
        // Curved brackets under the eaves.
        for (const s of [-1, 1]) m.beam("oak", [s * h, eaves - 1, h], [s * (h - 0.9), eaves - 0.1, h], 0.12);
        m.beam("oak", [-h - 0.35, eaves, h + 0.25], [h + 0.35, eaves, h + 0.25], 0.24);
      });
    }
    m.box("oak", 2 * h + 0.5, 0.18, 2 * h + 0.5, 0, floor - 0.1, 0);
    // Benches in the box.
    for (const k of [0, 1]) m.box("oak", 2 * h - 0.6, 0.08, 0.4, 0, floor + 0.5 + k * 0.45, k * 1.3);
    const cloth = `cloth${t.house}`;
    const peak = t.tall + 2.4;
    m.faceted(cloth, [[(h + 0.55) * Math.SQRT2, eaves + 0.05], [(h * 0.5) * Math.SQRT2, eaves + 1.35], [0.24, peak - 0.6], [0.06, peak]], 4, 0, 0, 0, Math.PI / 4);
    m.lathe("gilt", [[0.02, peak - 0.1], [0.2, peak + 0.12], [0.02, peak + 0.36]], 12, 0, 0, 0);
    m.lathe("oak", [[0.05, peak + 0.2], [0.035, peak + 3.3]], 8, 0, 0, 0);
    m.add("gilt", new T.SphereGeometry(0.09, 10, 8), 0, peak + 3.35, 0);
  });
  // The hangings: a tall one down each side, and a short valance round the eaves.
  for (let k = 0; k < 4; k++) {
    const turn = ry + (k * Math.PI) / 2;
    const at = (out: number, y: number, w: number, high: number, plain: boolean) => hung.push({ x: x + Math.sin(turn) * out, y: TURF + y, z: z + Math.cos(turn) * out, ry: turn, w, h: high, house: t.house, plain });
    at(h + 0.24, floor + 0.05, 2 * h - 0.05, floor - 3.1, false);
    at(h + 0.55, eaves + 0.08, 2 * h + 1.05, 0.95, true);
  }
}

/** The stands between the towers: a wall at the pitch, six rows of benches going up behind it, and the timbers that carry them. */
async function stands(m: Mason, hung: Hung[]) {
  const [first, last] = [TOWERS[0].a - 3, TOWERS[TOWERS.length - 1].a + 3];
  const n = 60;
  for (let i = 0; i < n; i++) {
    if (i % 6 === 5) await rest();
    const [a, b] = [first + ((last - first) * i) / n, first + ((last - first) * (i + 1)) / n];
    const house = houseAt((a + b) / 2);
    const span = (out: number) => {
      const [[x0, z0], [x1, z1]] = [round(a, out), round(b, out)];
      return { from: [x0, z0], to: [x1, z1], x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: Math.hypot(x1 - x0, z1 - z0), ry: Math.atan2(z0 - z1, x1 - x0) };
    };
    const plank = (out: number, y: number, high: number, deep: number, mat = "oak") => {
      const s = span(out);
      m.box(mat, s.w + 0.1, high, deep, s.x, y, s.z, s.ry);
    };
    plank(5, TURF - 0.9, 2.9, 0.14, "oakDark");
    plank(4.95, TURF + 2, 0.12, 0.34);
    for (let k = 0; k < 6; k++) {
      const [out, y] = [6.2 + k * 1.05, TURF + 1.35 + k * 0.72];
      plank(out, y, 0.07, 0.42);
      plank(out + 0.42, y - 0.42, 0.06, 1.08);
      plank(out - 0.1, y - 1.1, 0.7, 0.05, "oakDark");
    }
    plank(12, TURF + 6.5, 0.14, 0.2);
    plank(12, TURF + 5.6, 0.08, 0.1);
    // Posts and struts at every joint.
    const [p, q, r] = [round(a, 5), round(a, 8.6), round(a, 12)];
    m.box("oak", 0.22, 3.1, 0.22, p[0], TURF - 0.9, p[1], p[2]);
    m.box("oak", 0.2, 3, 0.2, q[0], TURF - 0.9, q[1], q[2]);
    m.box("oak", 0.24, 7.7, 0.24, r[0], TURF - 0.9, r[1], r[2]);
    // The struts lie under the steps they carry.
    m.beam("oak", [p[0], TURF - 0.6, p[1]], [r[0], TURF + 3.7, r[1]], 0.16);
    m.beam("oak", [q[0], TURF - 0.6, q[1]], [r[0], TURF + 2.4, r[1]], 0.12);
    // At the gate the stand is boarded up from the pitch to its back rail.
    if (i === 0 || i === n - 1) {
      const end = i ? b : a;
      const [[x0, z0], [x1, z1]] = [round(end, 5), round(end, 12)];
      const long = Math.hypot(x1 - x0, z1 - z0);
      m.at(x0, TURF, z0, Math.atan2(z0 - z1, x1 - x0), () => {
        m.slab("oakDark", [[0, -0.9], [long, -0.9], [long, 6.5], [0, 2]], 0.12, 0, 0, -0.06);
        m.beam("oak", [0, 2.05, 0], [long, 6.55, 0], 0.26, 0.16);
        for (const s of [0, long]) m.box("oak", 0.28, s ? 7.6 : 3.1, 0.28, s, -0.9, 0);
      });
    }
    // Cloth along the wall at the pitch, turned to face it, and down the back of the stand.
    const [front, back] = [span(4.86), span(12.2)];
    hung.push({ x: front.x, y: TURF + 1.98, z: front.z, ry: round((a + b) / 2, 5)[2] + Math.PI, w: front.w + 0.02, h: 1.35, house, plain: true });
    hung.push({ x: back.x, y: TURF + 6.5, z: back.z, ry: round((a + b) / 2, 12)[2], w: back.w + 0.02, h: 4.4, house, plain: true });
  }
}

/** Small lanterns: one on every other post along the top of the stands, and one hung in the box of each tower. */
function lanterns(m: Mason): T.InstancedMesh {
  const at: T.Vector3[] = [];
  const [first, last] = [TOWERS[0].a - 3, TOWERS[TOWERS.length - 1].a + 3];
  for (let i = 0; i <= 60; i += 2) {
    const [x, z] = round(first + ((last - first) * i) / 60, 12);
    m.lathe("iron", [[0.13, 0], [0.13, 0.05], [0.03, 0.07]], 8, x, TURF + 6.8, z);
    m.lathe("iron", [[0.15, 0.33], [0.02, 0.48]], 8, x, TURF + 6.8, z);
    at.push(new T.Vector3(x, TURF + 7, z));
  }
  for (const t of TOWERS) {
    const [x, z] = round(t.a, TOWER.out);
    m.box("iron", 0.03, 1.9, 0.03, x, TURF + t.tall - 2.9, z);
    at.push(new T.Vector3(x, TURF + t.tall - 3.02, z));
  }
  const mesh = new T.InstancedMesh(new T.SphereGeometry(0.14, 10, 8), airy(new T.MeshBasicMaterial({ color: new T.Color("#ffae55").multiplyScalar(2.4) })), at.length);
  at.forEach((p, i) => mesh.setMatrixAt(i, new T.Matrix4().setPosition(p)));
  mesh.frustumCulled = false;
  return mesh;
}

/** Long pennants on the towers, streaming with the same wind as the grass. */
function pennants(map: T.Texture): T.InstancedMesh {
  const [w, h] = [3.6, 1.15];
  const g = new T.PlaneGeometry(w, h, 18, 3).translate(w / 2, 0, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) * (1 - (p.getX(i) / w) * 0.9));
  const material = lucent(
    new T.MeshStandardMaterial({ map, roughness: 0.85, side: T.DoubleSide, envMapIntensity: 0.3 }),
    0.5,
    "#fff0dc",
    (shader) => {
      shader.uniforms.time = day.time;
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", `#include <common>\nattribute vec2 own; uniform float time;
          vec3 stream(vec2 at, float own){ float u = at.x / ${w.toFixed(1)}, t = time * 5.2 + own * 4.;
            return vec3(at.x * (1. - .05 * u), at.y - u * u * .55 + sin(at.x * 1.7 - t * .8) * .1 * u, (sin(at.x * 2.6 - t) * .3 + sin(at.x * 4.7 - t * 1.3 + at.y) * .1) * u); }`)
        .replace("#include <uv_vertex>", "#include <uv_vertex>\nvMapUv = vec2((vMapUv.y * .5 + .2 + own.x) * .25, .05 + vMapUv.x * .1);")
        .replace("#include <beginnormal_vertex>", "vec3 c0 = stream(position.xy, own.y); vec3 objectNormal = normalize(cross(stream(position.xy + vec2(.05, 0.), own.y) - c0, stream(position.xy + vec2(0., .05), own.y) - c0));")
        .replace("#include <begin_vertex>", "vec3 transformed = c0;");
      shader.fragmentShader = shader.fragmentShader.replace("#include <normal_fragment_begin>", T.ShaderChunk.normal_fragment_begin);
    },
    "pennant",
  );
  const mesh = new T.InstancedMesh(g, airy(material), TOWERS.length);
  const own = new Float32Array(TOWERS.length * 2);
  TOWERS.forEach((t, i) => {
    const [x, z] = round(t.a, TOWER.out);
    mesh.setMatrixAt(i, new T.Matrix4().makeRotationY(-0.42 + Math.sin(i * 5.1) * 0.12).setPosition(x, TURF + t.tall + 5.1, z));
    own.set([t.house, i * 0.9], i * 2);
  });
  g.setAttribute("own", new T.InstancedBufferAttribute(own, 2));
  mesh.frustumCulled = false;
  return mesh;
}

/* Orbits ---------------------------------------------------------------------------------------- */

type Ring = { light: T.MeshBasicMaterial; beads: { at: T.Object3D; r: number; pace: number }[]; warm: number };

/** Two orbits, one upright and one leaning across it, held up on a mast that stands in a block of stone. */
function orbit(m: Mason, s: (typeof RINGS)[number], small: boolean): { group: T.Group; ring: Ring } {
  const group = new T.Group();
  const y = height(s.x, s.z);
  const r = s.tall / 2;
  group.position.set(s.x, TURF + s.up, s.z);
  group.rotation.y = s.ry;
  const light = new T.MeshBasicMaterial({ color: TEAL });
  airy(light);
  const beads: Ring["beads"] = [];
  const round = small ? 72 : 128;
  for (const [k, turn, tube, flat] of [[0, 0, 0.085, 1], [1, 0.95, 0.045, 0.93]] as const) {
    const hoop = new T.Group();
    hoop.rotation.set(0, turn, k ? 0.42 : 0);
    hoop.add(new T.Mesh(new T.TorusGeometry(r * flat, tube, 8, round), light));
    const bead = new T.Mesh(new T.SphereGeometry(k ? 0.17 : 0.24, 16, 12), light);
    hoop.add(bead);
    beads.push({ at: bead, r: r * flat, pace: (k ? -0.9 : 0.62) * (10 / s.tall) });
    group.add(hoop);
  }
  m.at(s.x, y, s.z, s.ry, () => {
    m.lathe("trim", [[1.5, -0.6], [1.5, 0.12], [1.36, 0.22]], 8, 0, 0, 0);
    m.lathe("trim", [[1.36, 0.22], [0.8, 0.22], [0.7, 0.9], [0.5, 1.02], [0.001, 1.02]], 8, 0, 0, 0);
    // The mast, bound with gold, and a fork at its head that the orbit rests in.
    const head = TURF - y + s.up - r;
    m.lathe("oak", [[0.26, 0.9], [0.15, head - 0.75], [0.2, head - 0.7], [0.2, head - 0.5], [0.12, head - 0.4]], 12, 0, 0, 0);
    for (let k = 1; k < 5; k++) m.lathe("gilt", [[0.27 - k * 0.018, 0], [0.27 - k * 0.018, 0.14]], 12, 0, 1 + ((head - 2) * k) / 5, 0);
    for (const e of [-1, 1]) m.add("iron", new T.TubeGeometry(new T.QuadraticBezierCurve3(new T.Vector3(0, head - 0.5, 0), new T.Vector3(e * 0.8, head - 0.45, 0), new T.Vector3(e * 1.1, head + 0.16, 0)), 10, 0.06, 8));
  });
  return { group, ring: { light, beads, warm: 0 } };
}

/* The ticket ------------------------------------------------------------------------------------ */

/** Gold leaf over card, engraved: a double border, rays, and an atom so faint that words can lie on it. */
function gilded(ratio: number): T.CanvasTexture {
  const [w, h] = [1024, Math.round(1024 * ratio)];
  return painted(w, h, (g) => {
    const sheen = g.createLinearGradient(0, 0, w, h);
    for (const [at, c] of [[0, "#d9a94c"], [0.28, "#f6dc93"], [0.52, "#e2b257"], [0.74, "#f8e2a0"], [1, "#cf9a3e"]] as const) sheen.addColorStop(at, c);
    g.fillStyle = sheen;
    g.fillRect(0, 0, w, h);
    g.save();
    g.translate(w / 2, h / 2);
    g.strokeStyle = "rgb(120 72 10 / .11)";
    g.lineWidth = 2;
    for (let i = 0; i < 90; i++) {
      g.rotate(Math.PI / 45);
      g.beginPath();
      g.moveTo(90, 0);
      g.lineTo(w, 0);
      g.stroke();
    }
    g.strokeStyle = "rgb(120 72 10 / .16)";
    g.lineWidth = 9;
    for (let i = 0; i < 3; i++) {
      g.beginPath();
      g.ellipse(0, 0, h * 0.4, h * 0.15, (i * Math.PI) / 3 + 0.5, 0, 7);
      g.stroke();
    }
    g.restore();
    g.strokeStyle = "rgb(110 62 8 / .75)";
    g.lineWidth = 7;
    g.strokeRect(26, 26, w - 52, h - 52);
    g.lineWidth = 2.5;
    g.strokeRect(40, 40, w - 80, h - 80);
    const rnd = seeded(5);
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = `rgb(${rnd() < 0.5 ? "255 246 205" : "120 74 16"} / ${rnd() * 0.13})`;
      g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 5, 1 + rnd() * 2);
    }
  });
}

/** A card with a bite out of each corner and a row of holes, as if torn from a book of them. */
function card(w: number, h: number): T.BufferGeometry {
  const [x, y, r] = [w / 2 + 0.16, h / 2 + 0.16, 0.24];
  const s = new T.Shape();
  s.moveTo(-x + r, -y).lineTo(x - r, -y).absarc(x, -y, r, Math.PI, Math.PI / 2, true).lineTo(x, y - r);
  s.absarc(x, y, r, -Math.PI / 2, -Math.PI, true).lineTo(-x + r, y).absarc(-x, y, r, 0, -Math.PI / 2, true).lineTo(-x, -y + r).absarc(-x, -y, r, Math.PI / 2, 0, true);
  const g = new T.ExtrudeGeometry(s, { depth: 0.035, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 12 }).translate(0, 0, -0.06);
  const { position: p, uv } = g.attributes;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / (2 * x) + 0.5, p.getY(i) / (2 * y) + 0.5);
  return g;
}

/* The qubit ------------------------------------------------------------------------------------- */

/** An atom made of light: it can be solid, or only partly here. */
function ghost(): { group: T.Group; set(k: number, colour: T.Color): void; spin: T.Object3D[] } {
  const group = new T.Group();
  const light = new T.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending });
  const heart = new T.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending });
  const halo = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { colour: { value: new T.Color() }, much: { value: 1 } },
    vertexShader: "varying vec2 at; void main(){ at = uv * 2. - 1.; vec4 c = modelViewMatrix * vec4(0., 0., 0., 1.); c.xy += position.xy * length(modelMatrix[0].xyz); gl_Position = projectionMatrix * c; }",
    fragmentShader: "varying vec2 at; uniform vec3 colour; uniform float much; void main(){ float r = length(at); gl_FragColor = vec4(colour * much * pow(max(0., 1. - r), 2.6) * .7, 1.); }",
  });
  group.add(new T.Mesh(new T.PlaneGeometry(4.4, 4.4), halo), new T.Mesh(new T.SphereGeometry(0.2, 24, 16), heart));
  const spin = [0, 1, 2].map((i) => {
    const ring = new T.Group();
    ring.add(new T.Mesh(new T.TorusGeometry(0.82, 0.02, 8, 72), light));
    const e = new T.Mesh(new T.SphereGeometry(0.07, 14, 10), heart);
    e.position.x = 0.82;
    ring.add(e);
    const tilt = new T.Group();
    tilt.rotation.set(1.2, 0, (i * Math.PI) / 3);
    tilt.rotation.order = "ZXY";
    tilt.add(ring);
    group.add(tilt);
    return ring;
  });
  return {
    group,
    spin,
    set(k, colour) {
      group.visible = k > 0.004;
      light.color.copy(colour).multiplyScalar(1.5 * k);
      heart.color.copy(colour).lerp(new T.Color("#fff"), 0.6).multiplyScalar(3 * k);
      halo.uniforms.colour.value.copy(colour);
      halo.uniforms.much.value = k;
    },
  };
}

/** The wave that joins the two places while the atom is in both. */
function tie(): T.Mesh<T.BufferGeometry, T.ShaderMaterial> {
  const n = 80;
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(Array.from({ length: (n + 1) * 2 }, (_, i) => [Math.floor(i / 2) / n, i % 2 ? 1 : -1, 0]).flat(), 3));
  g.setIndex(Array.from({ length: n }, (_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2]).flat());
  const mesh = new T.Mesh(
    g,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      uniforms: { a: { value: new T.Vector3() }, b: { value: new T.Vector3() }, time: day.time, much: { value: 0 } },
      vertexShader: `uniform vec3 a, b; uniform float time; varying vec2 at;
        void main(){ at = position.xy; float t = position.x; vec3 p = mix(a, b, t);
          p.y += sin(t * 25. - time * 5.) * .24 * sin(t * 3.14159);
          vec4 v = modelViewMatrix * vec4(p, 1.); v.y += position.y * .05; gl_Position = projectionMatrix * v; }`,
      fragmentShader: `varying vec2 at; uniform float time, much;
        void main(){ float ends = smoothstep(.06, .2, at.x) * smoothstep(.94, .8, at.x); float beat = .55 + .45 * cos((at.x - .5) * 34.) * cos(time * 5.);
          gl_FragColor = vec4(vec3(.42,.95,.86) * (1. - at.y * at.y) * ends * beat * much * .8, 1.); }`,
    }),
  );
  mesh.frustumCulled = false;
  return mesh;
}

/* The ride ------------------------------------------------------------------------------------- */

/** The course of the ride: once round the oval, over the first benches, between the orbits and the towers. */
function course(): T.CatmullRomCurve3 {
  const n = 28;
  return new T.CatmullRomCurve3(
    Array.from({ length: n }, (_, i) => {
      // From the gate, and to the left first.
      const [x, z] = round(90 + (i / n) * 360, 2.6);
      return new T.Vector3(x, TURF + 9.6 + Math.sin((i / n) * Math.PI * 4) * 1.5, z);
    }),
    true,
    "centripetal",
  );
}
/** Metres a second; how far each side of the course the two places are; how far on the next pair appears; and how near is a catch. */
const RIDE = { pace: 13.5, wide: 3.1, on: 46, near: 2.5 };
/** Seconds from the board to the saddle, and back. */
const MOUNT = 1.8;

/* The whole field ------------------------------------------------------------------------------- */

export type Field = {
  group: T.Group;
  /** Too fine to see in the lake, so left out of its mirror. */
  fine: T.Object3D[];
  lamps: Lamp[];
  textures: T.Texture[];
  /** `playing` is true at the board, the one place the atom comes out. */
  /** Move the ride on, and say where the rider's eye is, in the world: `k` is 0 at the board and 1 in the saddle. */
  ride(dt: number, playing: boolean): { k: number; pos: T.Vector3; look: T.Vector3; roll: number };
  live(time: number, dt: number, still: boolean, camera: T.PerspectiveCamera, playing: boolean): void;
  dispose(): void;
};

export async function makeField(materials: Materials, spots: { ticket: Spot | null; board: Spot | null }, small: boolean): Promise<Field> {
  const loader = new T.TextureLoader();
  const [turf, bark, barkNormal] = await Promise.all(["/castle/turf.webp", "/magic/bark.webp", "/magic/bark-normal.webp"].map((f) => loader.loadAsync(f)));
  turf.anisotropy = small ? 4 : 8;
  const group = new T.Group();
  const m = new Mason();

  const flags = banners(small, m);
  group.add(flags.mesh);
  await rest();
  const rings = RINGS.map((s) => {
    const { group: g, ring } = orbit(m, s, small);
    group.add(g);
    return ring;
  });

  const hung: Hung[] = [];
  for (const t of TOWERS) {
    tower(m, t, hung);
    await rest();
  }
  await stands(m, hung);
  await rest();
  const cloth = hangings();
  await rest();
  group.add(drapes(small, hung, cloth), pennants(cloth), lanterns(m));
  await rest();

  const clear: { x: number; z: number; r: number }[] = [...flags.posts, ...RINGS.map(({ x, z }) => ({ x, z, r: 1.7 }))];
  const { board, ticket } = spots;
  if (board) {
    // The notice where the score is kept: oak on two posts, under a small roof of its own.
    m.at(board.at.x, 0, board.at.z, board.ry, () => {
      const [x, y] = [board.w / 2 + 0.1, board.h / 2 + 0.1];
      const low = height(board.at.x, board.at.z);
      m.box("oakDark", 2 * x, 2 * y, 0.08, 0, board.at.y - y, -0.05);
      m.frame(board.w, board.h, 0.13, 0, board.at.y, -0.02, "oak");
      for (const s of [-1, 1]) {
        m.box("oak", 0.2, board.at.y + y + 0.1 - low + 0.7, 0.2, s * (x + 0.14), low - 0.7, -0.06);
        m.lathe("trim", [[0.34, -0.5], [0.34, 0.1], [0.22, 0.22], [0.15, 0.26]], 8, s * (x + 0.14), low, -0.06);
      }
      const eaves = board.at.y + y;
      m.gable("oak", 2 * x + 0.1, 0.62, 0.1, 0, eaves, -0.1);
      for (const s of [-1, 1]) m.beam("oak", [s * (x + 0.42), eaves - 0.1, -0.06], [s * -0.03, eaves + 0.74, -0.06], 0.46, 0.09);
      m.box("oak", 0.16, 0.16, 0.5, 0, eaves + 0.68, -0.06);
      // An atom over the notice, as on the pier.
      for (let k = 0; k < 3; k++) m.add("glow", new T.TorusGeometry(0.17, 0.007, 5, 40).scale(1, 0.36, 1).rotateZ((k * Math.PI) / 3 + Math.PI / 2), 0, eaves + 0.27, 0.03);
    });
    clear.push({ x: board.at.x, z: board.at.z, r: 0.5 });
  }
  // Two lanterns where the way on to the field would be.
  const posts = [[-14.5, 30.5], [15.5, 30.2]];
  for (const [x, z] of posts) {
    const y = height(x, z);
    m.box("trim", 0.5, 1.5, 0.5, x, y - 0.5, z);
    m.box("trim", 0.62, 0.1, 0.62, x, y + 1, z);
    lamp(m, x, y + 1.1, z);
    clear.push({ x, z, r: 0.6 });
  }
  // Weathered oak: out here all year, so greyer and duller than the wood indoors.
  const { map: grain, normalMap: carved } = materials.wood as T.MeshStandardMaterial;
  const oak = (color: string) => airy(new T.MeshStandardMaterial({ map: grain, normalMap: carved, color, roughness: 0.88, envMapIntensity: 0.3 }));
  const built = await m.buildSlowly({ ...materials, oak: oak("#8b8172"), oakDark: oak("#2c2a27"), ...Object.fromEntries(HOUSE_CLOTH.map((c, i) => [`cloth${i}`, airy(new T.MeshStandardMaterial({ color: new T.Color(c).multiplyScalar(0.72), roughness: 0.88, envMapIntensity: 0.3 }))])) });
  built.traverse((o) => {
    if (o instanceof T.Mesh && o.name !== "glass") o.castShadow = o.receiveShadow = true;
  });
  group.add(built);
  await rest();

  const meadow = await makeMeadow(turf, small, clear);
  group.add(meadow.group);
  await rest();

  const textures: T.Texture[] = [turf, bark, barkNormal, flags.map, cloth];
  let gold: T.MeshBasicMaterial | null = null;
  if (ticket) {
    const face = gilded(ticket.h / ticket.w);
    textures.push(face);
    gold = airy(new T.MeshBasicMaterial({ map: face }));
    const mesh = new T.Mesh(card(ticket.w, ticket.h), gold);
    mesh.position.copy(ticket.at);
    mesh.rotation.y = ticket.ry;
    group.add(mesh);
  }

  const broom = makeBroom(bark, barkNormal);
  broom.scale.setScalar(1.35);
  broom.traverse((o) => {
    if (o instanceof T.Mesh && !o.material.userData.airy) airy((o.material.userData.airy = true, o.material as T.Material));
  });
  // A little light of its own, or by night its rider could not see the handle.
  broom.traverse((o) => {
    if (o instanceof T.Mesh && o.material.map) Object.assign(o.material, { emissive: new T.Color("#5a3a20"), emissiveMap: o.material.map, emissiveIntensity: 0.55 });
  });
  group.add(broom);
  // A lap: in and out of the five orbits, then low along the near side, past whoever is watching.
  const lap = new T.CatmullRomCurve3(
    [...RINGS.map((s) => new T.Vector3(s.x, TURF + s.up, s.z)), new T.Vector3(39, 10, 9), new T.Vector3(24, 7.4, 17), new T.Vector3(-3, 7.6, 9), new T.Vector3(-26, 8, 15), new T.Vector3(-41, 10, 7)],
    true,
    "centripetal",
  );
  const long = lap.getLength();

  const loop = course();
  const lapLong = loop.getLength();
  /** Where the rider is along the course and across it, how high the saddle is mounted (0 to 1), and where the next pair waits. */
  const rider = { s: 0, x: 0, k: 0, gate: 0, pair: -1, roll: 0, told: false };
  const seat = { pos: new T.Vector3(), ahead: new T.Vector3(), side: new T.Vector3() };
  /** A point of the course: `s` metres along it, `x` across. */
  const onCourse = (s: number, x: number, to: T.Vector3) => {
    const u = (((s / lapLong) % 1) + 1) % 1;
    loop.getPointAt(u, to);
    loop.getTangentAt(u, seat.side);
    return to.add(seat.side.set(-seat.side.z, 0, seat.side.x).normalize().multiplyScalar(x));
  };
  const ride: Field["ride"] = (dt, playing) => {
    const on = qubit.riding && playing;
    if (on && rider.k === 0) Object.assign(rider, { s: 0, x: 0, roll: 0, gate: RIDE.on * 1.35, pair: qubit.now.pair, told: false });
    rider.k = Math.min(1, Math.max(0, rider.k + ((on ? 1 : -1) * dt) / MOUNT));
    if (rider.k > 0) {
      const { now } = qubit;
      rider.s += RIDE.pace * dt * (0.35 + 0.65 * rider.k);
      const want = on ? qubit.lean * (RIDE.wide + 0.5) : 0;
      const was = rider.x;
      rider.x += (want - rider.x) * (1 - Math.exp(-dt * 3.4));
      rider.roll += (((rider.x - was) / Math.max(dt, 0.001)) * 0.045 - rider.roll) * (1 - Math.exp(-dt * 5));
      // Each new pair waits further on.
      if (now.pair !== rider.pair) {
        rider.pair = now.pair;
        rider.gate = rider.s + RIDE.on;
        rider.told = false;
      }
      // Told once: the page answers a moment later, with a new pair or a caught one.
      if (on && !rider.told && now.is === "both" && rider.s >= rider.gate) {
        rider.told = true;
        qubit.pass?.(Math.abs(Math.abs(rider.x) - RIDE.wide) < RIDE.near && Math.abs(rider.x) > 0.7);
      }
    }
    onCourse(rider.s, rider.x, seat.pos);
    onCourse(rider.s + 15, rider.x * 0.75, seat.ahead);
    const pos = group.localToWorld(seat.pos.clone().add(new T.Vector3(0, 0.72, 0)));
    const look = group.localToWorld(seat.ahead.clone().add(new T.Vector3(0, -1.5, 0)));
    // The loop always turns the same way, so the rider always leans in a little.
    return { k: rider.k * rider.k * (3 - 2 * rider.k), pos, look, roll: -rider.roll - 0.07 };
  };

  const ghosts = [ghost(), ghost()];
  const wave = tie();
  group.add(...ghosts.map((g) => g.group), wave);
  const solid = [0, 0];
  const colours = [TEAL.clone(), TEAL.clone()];
  let [shown, lit, fresh] = [-1, 0, 0];
  let was = qubit.now.is;
  const v = new T.Vector3();

  const live: Field["live"] = (time, dt, still, camera, playing) => {
    const ease = (k: number) => (still ? 1 : 1 - Math.exp(-dt * k));
    // Glowing things need less light of their own by night than against a bright sky.
    const shine = T.MathUtils.lerp(2.3, 1.45, day.airNight.value);
    rings.forEach((ring, i) => {
      ring.warm += ((qubit.now.caught > i ? 1 : 0) - ring.warm) * ease(3);
      ring.light.color.copy(TEAL).lerp(GOLD, ring.warm).multiplyScalar(shine * (1 + ring.warm * 0.6));
      for (const b of ring.beads) b.at.position.set(Math.cos(time * b.pace + i) * b.r, Math.sin(time * b.pace + i) * b.r, 0);
    });
    lit += ((qubit.now.caught >= ENOUGH ? 1 : 0) - lit) * ease(1.6);
    if (gold) {
      // The ticket takes the light of the hour, and never so little that its words are hard to read.
      const by = 0.62 + 0.3 * Math.min(1, hour.power / 9);
      gold.color.setRGB(1, 0.94, 0.82).multiplyScalar(by * (1 + lit * (0.75 + 0.12 * Math.sin(time * 2.2))));
    }

    const u = ((time * 13) / long) % 1;
    lap.getPointAt(u, broom.position);
    const [here, soon] = [lap.getTangentAt(u), lap.getTangentAt((u + 0.03) % 1)];
    if (rider.k > 0) {
      // Under the rider: the handle runs out ahead of the eye.
      onCourse(rider.s + 0.95, rider.x, broom.position);
      broom.position.y -= 0.12;
      here.copy(seat.ahead).sub(seat.pos).normalize();
      soon.copy(here);
    }
    // It leans into its turns.
    const turn = Math.atan2(here.x * soon.z - here.z * soon.x, here.x * soon.x + here.z * soon.z);
    broom.rotation.set(rider.k > 0 ? rider.roll : turn * 1.5, Math.atan2(-here.z, here.x), Math.asin(here.y), "YZX");

    // The atom.
    const now = qubit.now;
    const upright = camera.aspect < 1.25;
    const pairs = upright ? PAIRS.upright : PAIRS.wide;
    const pair = pairs[now.pair % pairs.length];
    if (now.pair !== shown || now.is !== was) {
      was = now.is;
      if (now.pair === shown) solid[0] = solid[1] = now.is === "settled" ? 0.6 : solid[0];
      shown = now.pair;
      fresh = 0;
      if (now.is === "both") solid.fill(0);
    }
    fresh += dt;
    const deep = upright ? 13 : 15;
    ghosts.forEach((g, i) => {
      // Set in the air before the visitor, wherever the camera has settled.
      v.set(pair[i][0] * 2 - 1, 1 - pair[i][1] * 2, 0.5).unproject(camera).sub(camera.position).normalize();
      v.multiplyScalar(deep / Math.max(0.2, v.dot(camera.getWorldDirection(new T.Vector3())))).add(camera.position);
      group.worldToLocal(v);
      const flying = rider.k > 0;
      // On the ride they wait on the course; one that is caught flies on ahead of the broom for a moment.
      if (flying && now.is === "settled") onCourse(rider.s + 7 + fresh * 5, rider.x, v).add(new T.Vector3(0, -0.5 + fresh * 0.5, 0));
      else if (flying) onCourse(rider.gate, i ? RIDE.wide : -RIDE.wide, v).add(new T.Vector3(0, 0.3, 0));
      if (!still) v.y += Math.sin(time * 1.3 + i * 2.4) * 0.12;
      g.group.position.copy(v);
      const both = now.is === "both" ? 0.62 + (still ? 0 : 0.14 * Math.sin(time * 6.1 + i * Math.PI)) : now.is === "settled" && now.found === i ? 1.5 : 0;
      solid[i] += ((playing ? both : 0) - solid[i]) * ease(now.is === "settled" ? 9 : 4);
      colours[i].copy(TEAL).lerp(GOLD, now.is === "settled" ? 1 : 0);
      g.set(solid[i], colours[i]);
      g.group.scale.setScalar((flying ? (now.is === "settled" ? 0.6 : 1.5) : upright ? 0.72 : 0.95) * (now.is === "settled" ? 1.12 : 1));
      g.spin.forEach((s, n) => (s.rotation.z = time * (2.1 + n * 0.6)));
    });
    wave.material.uniforms.a.value.copy(ghosts[0].group.position);
    wave.material.uniforms.b.value.copy(ghosts[1].group.position);
    wave.material.uniforms.much.value = now.is === "both" ? Math.min(...solid) * 1.5 : 0;
  };

  const lamps: Lamp[] = [
    ...posts.map(([x, z]): Lamp => ({ at: [x, height(x, z) + 2.4, z], colour: "#ffa552", power: 60, reach: 20 })),
    ...RINGS.map((s): Lamp => ({ at: [s.x, TURF + s.up - s.tall / 2 - 1.5, s.z + 1.6], colour: "#7ff5e4", power: 70, reach: 24 })),
  ];
  return {
    group,
    fine: meadow.fine,
    lamps,
    textures,
    ride,
    live,
    dispose() {
      for (const t of textures) t.dispose();
      const own = new Set<T.Material>();
      group.traverse((o) => { if (o instanceof T.Mesh && !Object.values(materials).includes(o.material)) own.add(o.material); });
      for (const o of own) o.dispose();
    },
  };
}
