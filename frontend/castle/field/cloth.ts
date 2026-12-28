import * as T from "three";
import { airy, day, lucent } from "../day";
import { TURF, height } from "../headland";
import { type Mason, seeded } from "../kit";
import { NOISE } from "../noise";
import { TOWERS, TOWER_OUT, round } from "./plan";

/** Everything the wind moves: the hangings of the towers and stands, the tall banners and the pennants. */

/** The houses' colours as dyed wool that has seen some summers: deeper and duller than on the page. */
export const DYES = ["#6e1420", "#1c3568", "#175238", "#a06a14"];
const THREAD = "#c9a052";

/** Paint on a canvas once, and keep it as a picture. */
export function painted(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): T.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** The four houses' signs, as in `Sigil.tsx`: a circuit, a network, a lattice and a tunnelled barrier. */
const SIGNS = [
  "M4 22H20M44 22H92M4 58H92M66 22V66M20 10H44V34H20ZM27 16V28M37 16V28M27 22H37M74 58a8 8 0 1 1-16 0a8 8 0 1 1 16 0",
  "M14 20L48 12M14 20L48 40M14 20L48 68M14 60L48 12M14 60L48 40M14 60L48 68M48 12L82 40M48 40H82M48 68L82 40",
  "M12 10L72 10M17 30L77 30M22 50L82 50M27 70L87 70M12 10L27 70M32 10L47 70M52 10L67 70M72 10L87 70",
  "M4 14C12 62 26 62 34 40S48 10 56 40 74 92 92 14M27 50H33M40 50H46M53 50H59",
];

/** Years out of doors: sun-bleached patches, rain marks running down from the top, mud at the foot and a mend here and there. */
function age(g: CanvasRenderingContext2D, w: number, h: number, seed: number) {
  const r = seeded(seed);
  for (let i = 0; i < 90; i++) {
    const [x, y, s] = [r() * w, r() * h, 40 + r() * 170];
    const blot = g.createRadialGradient(x, y, 0, x, y, s);
    const c = r() < 0.55 ? "225 205 170" : "12 9 8";
    blot.addColorStop(0, `rgb(${c} / ${0.03 + r() * 0.07})`);
    blot.addColorStop(1, `rgb(${c} / 0)`);
    g.fillStyle = blot;
    g.fillRect(x - s, y - s, s * 2, s * 2);
  }
  for (let i = 0; i < 260; i++) {
    const [x, y, long] = [r() * w, r() ** 2 * h * 0.8, 60 + r() * 420];
    const run = g.createLinearGradient(0, y, 0, y + long);
    run.addColorStop(0, `rgb(10 8 8 / ${0.05 + r() * 0.12})`);
    run.addColorStop(1, "rgb(10 8 8 / 0)");
    g.fillStyle = run;
    g.fillRect(x, y, 1 + r() * 7, long);
  }
  const mud = g.createLinearGradient(0, h * 0.86, 0, h);
  mud.addColorStop(0, "rgb(42 32 20 / 0)");
  mud.addColorStop(1, "rgb(42 32 20 / .5)");
  g.fillStyle = mud;
  g.fillRect(0, 0, w, h);
}

/** A house's sign, stitched: a dark edge, the thread, and a lighter strand along it. */
function stitch(g: CanvasRenderingContext2D, i: number, wide: number) {
  g.lineCap = g.lineJoin = "round";
  for (const [k, c] of [[1.9, "rgb(0 0 0 / .4)"], [1, THREAD], [0.35, "#ecd394"]] as const) {
    g.lineWidth = wide * k;
    g.strokeStyle = c;
    g.setLineDash(k < 1 ? [2.2, 1.2] : []);
    g.stroke(new Path2D(SIGNS[i]));
  }
  g.setLineDash([]);
}

/** Four cloths side by side in one picture. For the towers and stands the lowest quarter is a plain striped band. */
function cloths(tower: boolean): T.CanvasTexture {
  return painted(2048, 2048, (g) => {
    DYES.forEach((dye, i) => {
      g.save();
      g.beginPath();
      g.rect(i * 512, 0, 512, 2048);
      g.clip();
      g.translate(i * 512, 0);
      g.fillStyle = dye;
      g.fillRect(0, 0, 512, 2048);
      if (tower) {
        g.fillStyle = "rgb(6 5 8 / .5)";
        for (const x of [0, 214, 428]) g.fillRect(x, 0, 84, 2048);
        g.fillStyle = THREAD;
        for (const x of [86, 206, 300, 420]) g.fillRect(x, 0, 4, 2048);
        for (const [y, h] of [[0, 16], [1498, 12], [1524, 8], [1536, 14], [2016, 20]]) g.fillRect(0, y, 512, h);
      } else {
        g.fillStyle = "rgb(6 5 8 / .34)";
        g.fillRect(0, 0, 512, 300);
        g.fillRect(0, 1640, 512, 408);
        g.fillStyle = THREAD;
        for (const y of [300, 1628]) g.fillRect(0, y, 512, 12);
        g.lineWidth = 18;
        g.strokeStyle = THREAD;
        g.strokeRect(20, -40, 472, 2160);
      }
      g.save();
      g.translate(256, tower ? 620 : 956);
      // On a tower the picture is squeezed to nearly half its height, so its sign is drawn tall.
      g.scale(tower ? 2.5 : 3.5, tower ? 4.6 : 3.5);
      g.translate(-48, -40);
      stitch(g, i, 4.4);
      g.restore();
      g.restore();
    });
    age(g, 2048, tower ? 1536 : 2048, tower ? 3 : 8);
  });
}

/** Woven stuff close to, and dark in the depth of its folds. `fold` is a varying: 0 on the crest of a fold, 1 in its trough. */
const WEAVE = /* glsl */ `#include <map_fragment>
  { float close = 1. - smoothstep(4., 14., length(vViewPosition)); vec2 q = vWeave * 260.;
    float over = sin(q.x) * sin(q.y) * .5 + .5, slub = n3(vec3(vWeave * vec2(9., 70.), 1.));
    diffuseColor.rgb *= mix(1., .62 + over * .55, close) * (.86 + slub * .26);
    diffuseColor.rgb *= 1. - .62 * vFold * vFold; }`;
const woven = (shader: Parameters<T.Material["onBeforeCompile"]>[0]) => {
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", `#include <common>\nvarying vec2 vWeave; varying float vFold;${NOISE}`)
    .replace("#include <map_fragment>", WEAVE)
    // Unlike a leaf, each face of a cloth is lit for itself.
    .replace("#include <normal_fragment_begin>", T.ShaderChunk.normal_fragment_begin);
};
const wool = (map: T.Texture) => new T.MeshStandardMaterial({ map, roughness: 0.93, side: T.DoubleSide, envMapIntensity: 0.8 });

const CLOTH = { w: 2.1, h: 8.2 };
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

export function banners(small: boolean, m: Mason): { mesh: T.InstancedMesh; map: T.Texture; posts: { x: number; z: number; r: number }[] } {
  const map = cloths(false);
  const g = new T.PlaneGeometry(CLOTH.w, CLOTH.h, small ? 10 : 18, small ? 18 : 40).translate(CLOTH.w / 2, -CLOTH.h / 2, 0);
  // The foot is cut to a swallowtail.
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y] = [p.getX(i) / CLOTH.w, -p.getY(i) / CLOTH.h];
    p.setY(i, p.getY(i) * (1 - Math.max(0, y - 0.7) * 0.42 * (1 - Math.abs(x * 2 - 1))));
  }
  const material = lucent(
    wool(map),
    0.55,
    "#fff0dc",
    (shader) => {
      shader.uniforms.time = day.time;
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", `#include <common>\nattribute vec2 own; uniform float time; varying vec2 vWeave; varying float vFold;${NOISE}${WAVE}`)
        .replace("#include <uv_vertex>", "#include <uv_vertex>\nvWeave = position.xy; vFold = 0.;\nvMapUv = vec2((vMapUv.x + own.x) * .25, vMapUv.y);")
        .replace(
          "#include <beginnormal_vertex>",
          `vec3 c0 = cloth(position.xy, own.y), cx = cloth(position.xy + vec2(.04, 0.), own.y), cy = cloth(position.xy + vec2(0., .04), own.y);
          vec3 objectNormal = normalize(cross(cx - c0, cy - c0));`,
        )
        .replace("#include <begin_vertex>", "vec3 transformed = c0;");
      woven(shader);
    },
    "banner",
  );
  const at: { x: number; z: number; ry: number }[] = [];
  // Behind the stands, one between each tower and the next, and a pair at the gate.
  for (let i = 0; i + 1 < TOWERS.length; i++) {
    const [x, z] = round((TOWERS[i].a + TOWERS[i + 1].a) / 2, 13.4);
    at.push({ x, z, ry: -0.42 + Math.sin(i * 7.3) * 0.1 });
  }
  at.push({ x: -20, z: 38, ry: -0.35 }, { x: 19, z: 38.4, ry: -0.45 });
  const mesh = new T.InstancedMesh(g, airy(material), at.length);
  const own = new Float32Array(at.length * 2);
  const o = new T.Object3D();
  const top = 17.5;
  at.forEach(({ x, z, ry }, i) => {
    const y = height(x, z);
    o.position.set(x, y + top - 0.18, z);
    o.rotation.set(0, ry, 0);
    o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix);
    own.set([i % 4, i * 0.77], i * 2);
    m.at(x, y, z, ry, () => {
      m.lathe("oak", [[0.15, -0.8], [0.13, 0], [0.07, top], [0.055, top + 0.12]], 10, 0, 0, 0);
      m.beam("oak", [-0.12, top - 0.1, 0], [CLOTH.w + 0.12, top - 0.1, 0], 0.045);
      m.add("bronze", new T.SphereGeometry(0.1, 14, 10), 0, top + 0.2, 0);
      m.add("bronze", new T.SphereGeometry(0.045, 10, 8), CLOTH.w + 0.14, top - 0.1, 0);
      // Sockets of stone, so that no pole stands on nothing.
      m.lathe("block", [[0.3, -0.5], [0.3, 0.08], [0.2, 0.2], [0.09, 0.24]], 12, 0, 0, 0);
      for (let k = 0; k < 6; k++) m.add("iron", new T.TorusGeometry(0.062, 0.012, 6, 14).rotateX(Math.PI / 2), 0, top - 0.5 - k * 1.4, 0);
    });
  });
  g.setAttribute("own", new T.InstancedBufferAttribute(own, 2));
  // Its waves are made on the graphics card, so its bounds are unknown to the rest.
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  return { mesh, map, posts: at.map(({ x, z }) => ({ x, z, r: 0.45 })) };
}

export type Hung = { x: number; y: number; z: number; ry: number; w: number; h: number; house: number; plain: boolean };

/** Cloth hung from its top edge in soft pleats, its foot cut in scallops. The wind fills it a little. */
const PLEATS = /* glsl */ `
vec3 pleat(vec2 at, vec2 size, float own, float loose){
  float v = -at.y, x = at.x * size.x;
  float gust = .5 + .6 * n3(vec3(own * 2.3, time * .3, 4.));
  float z = (sin(x * 4.4 + own * 3. + sin(v * 2.1 + own) * .5) * .10 + sin(x * 9.7 + own + v * 1.3) * .035) * (.35 + .65 * v);
  z += v * (1.15 - v) * gust * (.22 + .13 * sin(time * 1.5 + own * 4. + x * .7)) * min(1., size.y * .25);
  // A banner is held only by its pole: gusts lift its foot off the wall and send waves down it.
  float blow = loose * v * (.22 + 1.1 * smoothstep(.3, .8, n3(vec3(own * 1.7, time * .22, 9.)))) * .8;
  z += blow * (1.15 + .62 * sin(v * 8.5 - time * 3.1 + own * 6. + x * .9) + .38 * sin(v * 15. - time * 4.7 + own * 2. - x * 1.7));
  float n = max(1., floor(size.x / 1.25 + .5));
  float y = at.y * (1. - (1. - abs(sin(at.x * 3.14159 * n))) * .45 / size.y * (1. - loose * .6));
  y += blow * blow * .35 / size.y;
  return vec3(at.x + sin(v * 2.6 + own * 5.) * .008 * v + blow * .07 * sin(time * 1.3 + own * 3. + v * 3.), y, z);
}`;

export function drapes(small: boolean, list: Hung[], map: T.Texture): T.InstancedMesh {
  const g = new T.PlaneGeometry(1, 1, small ? 16 : 34, small ? 10 : 22).translate(0, -0.5, 0);
  const material = lucent(
    wool(map),
    0.35,
    "#fff0dc",
    (shader) => {
      shader.uniforms.time = day.time;
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", `#include <common>\nattribute vec3 own; uniform float time; varying vec2 vWeave; varying float vFold; varying vec3 vHem;${NOISE}${PLEATS}`)
        .replace("#include <uv_vertex>", "#include <uv_vertex>\nvMapUv = vec2((vMapUv.x * .98 + .01 + own.x) * .25, own.z > .5 ? vMapUv.y * .245 : .25 + vMapUv.y * .75);")
        .replace(
          "#include <beginnormal_vertex>",
          `vec2 size = vec2(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz));
          float loose = 1. - own.z;
          vec3 c0 = pleat(position.xy, size, own.y, loose), cx = pleat(position.xy + vec2(.012, 0.), size, own.y, loose), cy = pleat(position.xy + vec2(0., .02), size, own.y, loose);
          vHem = vec3(position.x * size.x, (1. + position.y) * size.y + own.z * 9., own.y);
          vec3 objectNormal = normalize(cross(cx - c0, cy - c0));
          vWeave = position.xy * size; vFold = clamp(.5 - c0.z * 4.5, 0., 1.);`,
        )
        .replace("#include <begin_vertex>", "vec3 transformed = c0;");
      woven(shader);
      // The foot of a banner has frayed, and split here and there along the weave.
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vHem;")
        .replace("#include <map_fragment>", `if (vHem.y < 1.6) {
          float strip = floor(vHem.x * 3.1), mid = abs(fract(vHem.x * 3.1) - .5);
          if (vHem.y < .05 + .3 * n3(vec3(vHem.x * 5., vHem.z * 9., 1.)) + .1 * n3(vec3(vHem.x * 60., vHem.z, 2.))) discard;
          if (h31(vec3(strip, vHem.z * 7., 3.)) > .7 && mid < .13 * (1. - vHem.y / 1.5)) discard; }
          #include <map_fragment>`);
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

/** Long pennants on the towers, streaming with the same wind as the grass. */
export function pennants(map: T.Texture): T.InstancedMesh {
  const [w, h] = [3.6, 1.15];
  const g = new T.PlaneGeometry(w, h, 18, 3).translate(w / 2, 0, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) * (1 - (p.getX(i) / w) * 0.9));
  const material = lucent(
    wool(map),
    0.5,
    "#fff0dc",
    (shader) => {
      shader.uniforms.time = day.time;
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", `#include <common>\nattribute vec2 own; uniform float time; varying vec2 vWeave; varying float vFold;
          vec3 stream(vec2 at, float own){ float u = at.x / ${w.toFixed(1)}, t = time * 5.2 + own * 4.;
            return vec3(at.x * (1. - .05 * u), at.y - u * u * .55 + sin(at.x * 1.7 - t * .8) * .1 * u, (sin(at.x * 2.6 - t) * .3 + sin(at.x * 4.7 - t * 1.3 + at.y) * .1) * u); }`)
        .replace("#include <uv_vertex>", "#include <uv_vertex>\nvWeave = position.xy; vFold = 0.;\nvMapUv = vec2((vMapUv.y * .5 + .2 + own.x) * .25, .05 + vMapUv.x * .1);")
        .replace("#include <beginnormal_vertex>", "vec3 c0 = stream(position.xy, own.y); vec3 objectNormal = normalize(cross(stream(position.xy + vec2(.05, 0.), own.y) - c0, stream(position.xy + vec2(0., .05), own.y) - c0));")
        .replace("#include <begin_vertex>", "vec3 transformed = c0;");
      woven(shader);
    },
    "pennant",
  );
  const mesh = new T.InstancedMesh(g, airy(material), TOWERS.length);
  const own = new Float32Array(TOWERS.length * 2);
  TOWERS.forEach((t, i) => {
    const [x, z] = round(t.a, TOWER_OUT);
    mesh.setMatrixAt(i, new T.Matrix4().makeRotationY(-0.42 + Math.sin(i * 5.1) * 0.12).setPosition(x, TURF + t.tall + t.half * 1.7 + 3, z));
    own.set([t.house, i * 0.9], i * 2);
  });
  g.setAttribute("own", new T.InstancedBufferAttribute(own, 2));
  mesh.frustumCulled = false;
  return mesh;
}

/** What the towers and stands are hung with. */
export const hangings = () => cloths(true);
