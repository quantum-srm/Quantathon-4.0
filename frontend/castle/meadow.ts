import * as T from "three";
import { airy, day, lucent } from "./day";
import { OVAL, beyond, height, inland, oval } from "./headland";
import { rest, seeded } from "./kit";
import { bloom, breeze, spray, spruce } from "./nature";
import { NOISE } from "./noise";

/** The ground of the flying field: mown turf, the rough round it, reeds at the water and trees behind. */

/**
 * The colour of the grass at a point, shared by the ground and by every blade that grows from it, so
 * the two cannot be told apart where the blades thin out. `wild` is 0 on the oval and 1 in the rough.
 */
const TURF_COLOUR = /* glsl */ `
float wildAt(vec2 p){ return smoothstep(.992, 1.012, length(p / vec2(${OVAL.x}., ${OVAL.z}.)) + (n3(vec3(p * .8, 2.)) - .5) * .012); }
vec3 turf(vec2 p, float wild){
  float broad = n3(vec3(p * .055, 4.)), patchy = n3(vec3(p * .33, 8.)), fine = n3(vec3(p * 1.7, 1.));
  // The mower goes up and comes back: leaves laid away from you shine, leaves laid towards you do not.
  float row = (p.x + p.y * .12) / 3.4;
  float laid = smoothstep(-.12, .12, sin(row * 3.14159)) * 2. - 1.;
  vec3 mown = mix(vec3(.088,.158,.030), vec3(.138,.190,.040), broad * .65 + patchy * .35) * (1. + laid * .13) * (.88 + fine * .24);
  vec3 rough = mix(vec3(.078,.152,.030), vec3(.172,.196,.056), smoothstep(.35, .85, patchy * .5 + broad * .6)) * (.75 + fine * .5);
  return mix(mown, rough, wild);
}`;

/** Gusts cross the field as waves, so neighbouring blades bend together. */
const GUST = /* glsl */ `float gustAt(vec2 p){ return n3(vec3(p * .09 - time * vec2(.62, .30), time * .12)) * 1.5 - .35 + .22 * sin(time * 2.3 + p.x * .9 + p.y * .6); }`;

async function ground(map: T.Texture, small: boolean): Promise<T.Mesh> {
  const [w, d, nx, nz] = [210, 170, small ? 105 : 168, small ? 85 : 136];
  const g = new T.PlaneGeometry(w, d, nx, nz).rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    if (i % 1500 === 0) await rest();
    p.setY(i, height(p.getX(i), p.getZ(i)));
  }
  await rest();
  g.computeVertexNormals();
  await rest();
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.colorSpace = T.SRGBColorSpace;
  const material = new T.MeshStandardMaterial({ roughness: 1, envMapIntensity: 0.2 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.turfMap = { value: map };
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vAt;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvAt = position;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vAt; uniform sampler2D turfMap;${NOISE}${TURF_COLOUR}`)
      .replace(
        "#include <map_fragment>",
        `float wild = wildAt(vAt.xz);
        // Two sizes of the same photograph, turned against each other, so no tile can be made out.
        vec3 near3 = texture2D(turfMap, vAt.xz * .43).rgb, wide3 = texture2D(turfMap, vec2(vAt.z * .8 - vAt.x * .6, vAt.x * .8 + vAt.z * .6) * .117).rgb;
        float leafy = dot(near3, vec3(.3,.6,.1)) * .62 + dot(wide3, vec3(.3,.6,.1)) * .38;
        vec3 c = turf(vAt.xz, wild) * (.45 + leafy * 3.6);
        // Lines of chalk, worn thin in places: the edge and the ring in the middle.
        float rim = abs(length(vAt.xz / vec2(${OVAL.x}., ${OVAL.z}.)) - .965) * ${OVAL.z}., mid = length(vAt.xz);
        float line = min(rim, abs(mid - 6.));
        float soft = max(.02, fwidth(line)); // Far off, a line thinner than a pixel only pales it.
        c = mix(c, vec3(.62,.63,.56), (1. - smoothstep(.09, .09 + soft, line)) * min(1., .18 / soft) * (.45 + .5 * n3(vec3(vAt.xz * 2.3, 7.))));
        // Under tall grass there is shade.
        c *= mix(1., .74, wild);
        // Earth and small stones where the lake laps, dark while it is wet.
        float damp = vAt.y + (n3(vec3(vAt.xz * 1.1, 3.)) - .5) * .35;
        vec3 earth = mix(vec3(.085,.066,.045), vec3(.17,.145,.115), n3(vec3(vAt.xz * 5., 6.))) * (.7 + .6 * n3(vec3(vAt.xz * 17., 2.)));
        c = mix(earth, c, smoothstep(.28, .72, damp));
        c *= mix(.42, 1., smoothstep(.02, .3, damp));
        diffuseColor.rgb = c;`,
      )
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(.45, 1., smoothstep(.02, .3, damp));")
      .replace(
        "#include <normal_fragment_maps>",
        `float close = 1. - smoothstep(12., 60., length(vViewPosition));
        vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition); float lift = n3(vec3(vAt.xz * 1.3, 5.)) * .05; // Only broad rolls: under a low sun any steeper bump turns into a dark speck.
        vec3 r1 = cross(py, normal), r2 = cross(normal, px); float det = dot(px, r1);
        normal = normalize(abs(det) * normal - sign(det) * (dFdx(lift) * r1 + dFdy(lift) * r2) * close);`,
      );
  };
  material.customProgramCacheKey = () => "turf";
  const mesh = new T.Mesh(g, airy(material));
  mesh.receiveShadow = true;
  return mesh;
}

type Blade = { x: number; z: number; tall: number; wide: number; lean: number; turn: number; ear?: number };

/** One plant: thin curved leaves, each a few triangles, and stems with an ear of seed on some. `across` is kept apart so far blades can be drawn wide enough to see. */
function plant(blades: Blade[], bends: number): T.BufferGeometry {
  const pos: number[] = [];
  const across: number[] = [];
  const kind: number[] = [];
  const idx: number[] = [];
  for (const b of blades) {
    const [c, s] = [Math.cos(b.turn), Math.sin(b.turn)];
    const k = pos.length / 3;
    const n = b.ear ? bends + 2 : bends;
    for (let q = 0; q <= n; q++) {
      const t = q / n;
      const out = b.lean * t * t * b.tall;
      const half = b.ear ? (t > 0.78 && t < 1 ? b.ear : b.wide * 0.35) : b.wide * (1 - t ** 1.6);
      for (const w of [-1, 1]) {
        pos.push(b.x + c * out, b.tall * t * (1 - b.lean * b.lean * 0.18 * t), b.z + s * out);
        across.push(-s * w * half, 0, c * w * half);
        kind.push(t, b.ear && t > 0.6 ? 1 : 0);
      }
      if (q < n) idx.push(k + q * 2, k + q * 2 + 1, k + q * 2 + 2, k + q * 2 + 1, k + q * 2 + 3, k + q * 2 + 2);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new T.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute("across", new T.Float32BufferAttribute(across, 3));
  g.setAttribute("kind", new T.Float32BufferAttribute(kind, 2));
  g.setIndex(idx);
  return g;
}

/** `bend` is how far the wind lays it over; `straw` how dry its tips are; `gone` how many metres off it has sunk into the ground, which is painted to match. */
function blades(name: string, bend: number, straw: number, dark: number, wide: number, gone: number) {
  const material = lucent(
    new T.MeshStandardMaterial({ roughness: 0.75, side: T.DoubleSide, envMapIntensity: 0.25 }),
    1.5,
    "#e6f07a",
    (shader) => {
      shader.uniforms.time = day.time;
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", `#include <common>\nattribute vec3 across; attribute vec2 kind; uniform float time; varying vec3 vLeaf;${NOISE}${TURF_COLOUR}${GUST}\n#define WIDTH ${wide.toFixed(3)}`)
        .replace(
          "#include <begin_vertex>",
          `vec2 root = instanceMatrix[3].xz;
          float gust = gustAt(root);
          // Never thinner than a good part of a pixel: finer leaves would only flicker.
          float far = length((modelViewMatrix * instanceMatrix * vec4(position, 1.)).xyz);
          float there = 1. - smoothstep(${(gone * 0.55).toFixed(1)}, ${gone.toFixed(1)}, far);
          vec3 transformed = (position + across * max(1., far * WIDTH)) * there;
          float over = kind.x * kind.x * ${bend.toFixed(3)} * gust;
          // The instance is turned, the wind is not.
          mat3 turned = mat3(instanceMatrix); float size = dot(turned[1], turned[1]);
          transformed += transpose(turned) * vec3(over, -abs(over) * .3, over * .45) / size;
          vec3 base = turf(root, wildAt(root));
          vLeaf = mix(base * ${dark.toFixed(2)}, base * 1.2, kind.x) * (.82 + .36 * h31(vec3(root * 7., 1.)));
          vLeaf = mix(vLeaf, vec3(.30,.225,.105), max(kind.y * .8, kind.x * kind.x * ${straw.toFixed(2)} * (.4 + n3(vec3(root * .5, 3.)))) * .85);
          vLeaf *= 1. + max(0., gust) * kind.x * .3;`,
        );
      shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vLeaf;").replace("#include <map_fragment>", "diffuseColor.rgb = vLeaf;");
    },
    name,
  );
  return airy(material);
}

const spot = new T.Object3D();
const set = (x: number, y: number, z: number, turn: number, s: number, high = s, tip = 0) => {
  spot.position.set(x, y, z);
  spot.rotation.set(tip, turn, 0);
  spot.scale.set(s, high, s);
  spot.updateMatrix();
  return spot.matrix.clone();
};
const many = (g: T.BufferGeometry, m: T.Material, at: T.Matrix4[]) => {
  const mesh = new T.InstancedMesh(g, m, at.length);
  at.forEach((a, i) => mesh.setMatrixAt(i, a));
  mesh.receiveShadow = true;
  // Wide leaves reach past the bounds worked out from thin ones.
  mesh.frustumCulled = false;
  return mesh;
};

/** `clear` are places where nothing tall may grow: posts and stones stand there. */
export async function makeMeadow(map: T.Texture, small: boolean, clear: { x: number; z: number; r: number }[]): Promise<{ group: T.Group; fine: T.Object3D[] }> {
  const group = new T.Group();
  const land = await ground(map, small);
  group.add(land);
  await rest();
  const r = seeded(77);
  const free = (x: number, z: number) => clear.every((c) => Math.hypot(x - c.x, z - c.z) > c.r);

  // Mown grass, thick near where visitors stand and thinning into the photograph with distance.
  const cut: T.Matrix4[] = [];
  const most = small ? 5000 : 20000;
  for (let i = 0; i < 400000 && cut.length < most; i++) {
    if (i % 4000 === 0) await rest();
    const [x, z] = [(r() * 2 - 1) * OVAL.x, (r() * 2 - 1) * OVAL.z];
    if (oval(x, z) > 1.02) continue;
    const off = Math.hypot((x - 2) * 0.62, z - 30);
    if (r() > Math.exp(-off / 10)) continue;
    cut.push(set(x, height(x, z) - 0.015, z, r() * 6.283, 0.8 + r() * 0.5, 0.75 + r() * 0.6));
  }
  await rest();
  // The rough: tussocks shoulder to shoulder, tallest a little way in from the oval.
  const tall: T.Matrix4[] = [];
  const flowers: T.Matrix4[] = [];
  const reeds: T.Matrix4[] = [];
  for (let i = 0; i < (small ? 16000 : 56000); i++) {
    if (i % 2500 === 0) await rest();
    // Half of it goes to the strip inside the gate, where visitors stand.
    const [x, z] = i % 2 ? [-90 + r() * 180, -70 + r() * 140] : [(r() + r() + r() - 1.5) * 24, 27 + (r() + r()) * 9];
    const d = inland(x, z);
    if (d < -2.4) continue;
    const o = oval(x, z);
    if (d < 1.1) {
      // Reeds stand in the shallows, in beds with open water between.
      const bed = Math.sin(x * 0.19 + 1) + Math.sin(z * 0.23 + x * 0.06);
      if (bed > 0.25 && r() < 0.34) reeds.push(set(x, Math.min(0, height(x, z)) - 0.05, z, r() * 6.283, 0.85 + r() * 0.35, 0.7 + r() * 0.6, (r() - 0.5) * 0.12));
      continue;
    }
    if (o < 1.004 || !free(x, z)) continue;
    // Nothing grows in the dark under the stands.
    const out = beyond(x, z);
    if (out > 4.6 && out < 18 && !(z > 0 && Math.abs(x) < 19)) continue;
    const grown = Math.min(1, (o - 1) * 9) * Math.min(1, d / 3);
    if (r() < 0.62) tall.push(set(x, height(x, z) - 0.03, z, r() * 6.283, 0.85 + r() * 0.5, (0.45 + 0.75 * grown) * (0.75 + r() * 0.5)));
    else if (r() < 0.16 && grown > 0.3) flowers.push(set(x, height(x, z) + 0.34 + r() * 0.2, z, r() * 6.283, 0.075 + r() * 0.05, 0.09, (r() - 0.5) * 1.1));
  }
  const tuft = (n: number, of: (i: number) => Blade) => Array.from({ length: n }, (_, i) => of(i));
  const short = plant(tuft(small ? 6 : 8, () => ({ x: (r() - 0.5) * 0.24, z: (r() - 0.5) * 0.24, tall: 0.055 + r() * 0.05, wide: 0.004, lean: 0.2 + r() * 0.7, turn: r() * 6.283 })), 1);
  const long = plant(tuft(small ? 9 : 15, (i) => ({ x: (r() - 0.5) * 0.42, z: (r() - 0.5) * 0.42, tall: i % 9 === 0 ? 0.68 + r() * 0.24 : 0.3 + r() * 0.36, wide: 0.0085, lean: i % 9 === 0 ? 0.04 + r() * 0.16 : 0.2 + r() * 0.8, turn: r() * 6.283, ear: i % 9 === 0 ? 0.012 : undefined })), 2);
  const reed = plant(tuft(7, (i) => ({ x: (r() - 0.5) * 0.7, z: (r() - 0.5) * 0.7, tall: 1.2 + r() * 0.9, wide: 0.012, lean: 0.05 + r() * 0.28, turn: r() * 6.283, ear: i % 4 === 0 ? 0.022 : undefined })), 3);
  const petal = airy(lucent(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: T.DoubleSide }), 2.2, "#ffd9b8", undefined, "petal"));
  const heads = many(bloom(6), petal, flowers);
  const tint = new T.Color();
  // Poppies, cornflowers and moon daisies, a colour to a drift.
  flowers.forEach((m, i) => heads.setColorAt(i, tint.set(["#ff4a32", "#fff4e6", "#fff4e6", "#7c94ff", "#ffcf4a"][Math.floor((Math.sin(m.elements[12] * 0.31) + Math.sin(m.elements[14] * 0.27) + 2) * 1.24 + r() * 0.6) % 5])));
  const fine = [many(short, blades("mown", 0.012, 0.08, 0.75, 0.13, 34), cut), many(long, blades("rough", 0.17, 0.2, 0.45, 0.085, 80), tall), heads, many(reed, blades("reed", 0.2, 0.3, 0.35, 0.05, 170), reeds)];
  group.add(...fine);
  await rest();

  // Spruces round the shore, outside the stands, in clumps, with young ones at their feet.
  const trees: T.Matrix4[] = [];
  for (let i = 0; i < 9000 && trees.length < (small ? 60 : 130); i++) {
    if (i % 700 === 0) await rest();
    const [x, z] = [-90 + r() * 180, -70 + r() * 140];
    if (inland(x, z) < 3 || beyond(x, z) < 21) continue;
    // The way in is kept open, and so is the castle behind the far stands.
    if ((z > 0 && Math.abs(x) < 30) || (z < 0 && Math.abs(x) < 34 && r() < 0.85)) continue;
    if (Math.sin(x * 0.21) + Math.cos(z * 0.17) + r() * 0.9 < 0.35) continue;
    if (trees.some((t) => Math.hypot(t.elements[12] - x, t.elements[14] - z) < 1.7)) continue;
    const s = r() < 0.3 ? 2 + r() * 2 : 5.5 + r() * r() * 9;
    const wide = s * (0.9 + r() * 0.35);
    spot.position.set(x, height(x, z) - 0.25, z);
    spot.rotation.set((r() - 0.5) * 0.07, r() * 6.283, (r() - 0.5) * 0.07);
    spot.scale.set(wide, s, wide);
    spot.updateMatrix();
    trees.push(spot.matrix.clone());
  }
  const size = small ? 128 : 256;
  const needles = airy(lucent(new T.MeshStandardMaterial({ map: spray(size), roughness: 0.95, side: T.DoubleSide, alphaTest: 0.42, alphaToCoverage: true, envMapIntensity: 0.4 }), 0.9, "#d8f07a", breeze("position.y * position.y * .012", `${size}., ${size * 2}.`), "spruce"));
  const wood = many(spruce(small ? 11 : 16, small ? 6 : 7, 2), needles, trees);
  trees.forEach((_, i) => wood.setColorAt(i, tint.setHSL(0.24 + r() * 0.09, 0.18 + r() * 0.2, 0.62 + r() * 0.3)));
  wood.castShadow = true;
  group.add(wood);
  return { group, fine };
}

