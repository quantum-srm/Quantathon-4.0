import * as T from "three";
import { AIR, DAY, WATER, airy, day, lucent } from "./day";
import { seeded } from "./kit";
import { NOISE } from "./noise";

/** The land round the castle: mountains across the water, spruces with every needle, flowers and grass. */

/** Draw a pattern once on the graphics card and keep it as a picture. `at` runs from 0 to 1 across it. */
export function bake(renderer: T.WebGLRenderer, size: number, body: string, tile: boolean): T.WebGLRenderTarget {
  const target = new T.WebGLRenderTarget(size, size, {
    type: T.HalfFloatType,
    depthBuffer: false,
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
    ...(tile ? { wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping } : {}),
  });
  const material = new T.ShaderMaterial({ depthTest: false, vertexShader: "varying vec2 at; void main(){ at = uv; gl_Position = vec4(position.xy, 0., 1.); }", fragmentShader: `varying vec2 at; ${NOISE}${body}` });
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  const kept = renderer.getRenderTarget();
  renderer.setRenderTarget(target);
  renderer.render(quad, new T.Camera());
  renderer.setRenderTarget(kept);
  quad.geometry.dispose();
  material.dispose();
  return target;
}

/* Mountains ------------------------------------------------------------------------------------- */

/** The mountains' picture covers this many metres a side, centred on the castle. */
const SPAN = 3200;
const TALL = 300;

/**
 * A smooth ring of ground, pushed up into mountains by a height picture: height in the first
 * channel, the slope in the next two, and how sharp the ridge is in the last.
 */
export function mountains(renderer: T.WebGLRenderer, small: boolean): { mesh: T.Mesh; relief: T.WebGLRenderTarget } {
  const relief = bake(
    renderer,
    small ? 512 : 1024,
    `
    float ridge(vec2 p){ float s = 0., a = .5, keep = 1.;
      for (int i = 0; i < 7; i++) { float n = 1. - abs(n3(vec3(p, 3.7)) * 2. - 1.); n *= n; s += n * a * keep; keep = clamp(n * 1.6, 0., 1.); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3; a *= .5; }
      return s; }
    float high(vec2 p){
      float r = length(p);
      vec2 q = p * .0026 + (vec2(n3(vec3(p * .002, 1.)), n3(vec3(p * .002, 9.))) - .5) * 1.4;
      // Up from the shore in long shoulders; no two bays the same distance off.
      float shore = 410. + n3(vec3(p * .004, 5.)) * 190.;
      float rise = smoothstep(shore, shore + 430., r);
      return rise * (.10 + pow(ridge(q), 1.35) * (.5 + .75 * n3(vec3(p * .0011, 2.)))) - .05 * (1. - rise);
    }
    void main(){
      vec2 p = (at - .5) * ${SPAN}.; float e = ${SPAN / (small ? 512 : 1024)};
      float h = high(p);
      gl_FragColor = vec4(h, dFdx(h) / e * ${TALL}., dFdy(h) / e * ${TALL}., ridge(p * .02));
    }`,
    false,
  );
  const [around, out] = small ? [220, 26] : [420, 54];
  const pos: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= out; j++)
    for (let i = 0; i <= around; i++) {
      const a = (i / around) * Math.PI * 2;
      const r = 400 + (j / out) ** 1.25 * 1080;
      pos.push(Math.cos(a) * r, 0, Math.sin(a) * r);
      const k = j * (around + 1) + i;
      if (i < around && j < out) idx.push(k, k + 1, k + around + 1, k + 1, k + around + 2, k + around + 1);
    }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  const mesh = new T.Mesh(
    g,
    new T.ShaderMaterial({
      side: T.DoubleSide,
      uniforms: { ...day, relief: { value: relief.texture } },
      vertexShader: `uniform sampler2D relief; varying vec3 vAt; varying vec2 vMap;
        void main(){
          vMap = position.xz / ${SPAN}. + .5;
          vAt = vec3(position.x, ${WATER}. + textureLod(relief, vMap, 0.).x * ${TALL}., position.z);
          gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.);
        }`,
      fragmentShader: `uniform sampler2D relief; varying vec3 vAt; varying vec2 vMap; ${NOISE}${DAY}${AIR}
        void main(){
          vec4 r = texture2D(relief, vMap);
          vec3 n = normalize(vec3(-r.y, 1., -r.z));
          float up = vAt.y - (${WATER}.);
          // Crags too small for the height picture, fading before they shrink to less than a pixel.
          float close = 1. - smoothstep(500., 1500., length(vAt - cameraPosition));
          vec3 q = vAt * .055; float k = fbm(q);
          n = normalize(n - (vec3(fbm(q + vec3(.12,0.,0.)), fbm(q + vec3(0.,.12,0.)), fbm(q + vec3(0.,0.,.12))) - k) * 4.5 * (.35 + .65 * close) * smoothstep(.95, .6, n.y));
          float patchy = n3(vAt * .03), fine = n3(vAt * vec3(.16, .3, .16));
          vec3 rock = mix(vec3(.10,.095,.10), vec3(.23,.205,.185), r.w * .8 + fine * .35);
          vec3 heath = mix(vec3(.075,.085,.035), vec3(.17,.115,.055), patchy);
          vec3 c = mix(rock, heath, smoothstep(.62, .84, n.y + (patchy - .5) * .2) * (1. - smoothstep(70., 150., up)));
          // Dark forest up to the tree line.
          float trees = (1. - smoothstep(38., 74., up + (patchy - .5) * 60.)) * smoothstep(.55, .72, n.y);
          c = mix(c, vec3(.022,.034,.022) * (.55 + fine * 1.1), trees);
          // Snow where it is high and not too steep, reaching lower in the gullies.
          float snow = smoothstep(98., 150., up + (patchy - .5) * 60. - r.w * 26.) * smoothstep(.42, .66, n.y + fine * .16);
          c = mix(c, vec3(.78,.83,.92), snow);
          vec3 lit = airKey * max(dot(n, airFrom), 0.) * 1.15 + airFill * (.55 + .45 * n.y);
          // The low sun behind catches the edges of the ridges.
          lit += airGlow * pow(max(dot(normalize(vAt - cameraPosition), airSun), 0.), 8.) * (1. - n.y) * .8;
          gl_FragColor = vec4(air(c * lit, vAt - cameraPosition), 1.);
        }`,
    }),
  );
  mesh.frustumCulled = false;
  return { mesh, relief };
}

/* Trees ----------------------------------------------------------------------------------------- */

/** A spray of spruce, drawn needle by needle on clear glass: the stem runs up the middle, tip at the top. */
export function spray(size: number): T.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size * 2;
  const g = c.getContext("2d")!;
  const r = seeded(29);
  g.scale(size / 128, size / 128);
  g.lineCap = "round";
  const twig = (x: number, y: number, a: number, long: number, wide: number) => {
    const n = Math.round(long * 1.15);
    const [dx, dy] = [Math.cos(a), Math.sin(a)];
    for (const pass of [0, 1])
      for (let i = 0; i < n; i++) {
        const t = i / n;
        const [px, py] = [x + dx * long * t, y + dy * long * t + t * t * 3];
        for (const s of [-1, 1]) {
          const lean = a + s * (0.75 + r() * 0.35);
          const l = wide * (1 - t * 0.55) * (0.75 + r() * 0.5);
          const tip = t > 0.72 ? 26 : 0;
          const v = (pass ? 62 : 34) + r() * 26 + tip;
          g.strokeStyle = `rgb(${v * 0.72 + tip * 0.5},${v * 1.18},${v * 0.6})`;
          g.lineWidth = 1.15;
          g.beginPath();
          g.moveTo(px, py);
          g.lineTo(px + Math.cos(lean) * l, py + Math.sin(lean) * l);
          g.stroke();
        }
      }
    g.strokeStyle = "#4a3422";
    g.lineWidth = 1.1;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + dx * long, y + dy * long + 3);
    g.stroke();
  };
  // Side shoots alternate, longest a third of the way out.
  for (let i = 0; i < 15; i++) {
    const t = 0.03 + (i / 15) * 0.86;
    const long = 58 * Math.sin(Math.PI * Math.min(1, 0.22 + t * 0.8)) ** 0.8 * (0.8 + r() * 0.25);
    for (const s of [-1, 1]) twig(64, 252 - t * 246 - (s > 0 ? 5 : 0), -Math.PI / 2 + s * (1.02 - t * 0.3), long, 7);
  }
  twig(64, 252, -Math.PI / 2, 240, 8);
  // Bark, for the trunk, in the bottom corner.
  g.fillStyle = "#3a2a1e";
  g.fillRect(0, 246, 9, 10);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** One spruce, a metre tall: a trunk, and boughs that leave it level and droop to their tips. */
export function spruce(tiers: number, each: number, bends: number): T.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const r = seeded(5);
  const bark = [0.03, 0.02];
  for (let i = 0; i < 4; i++) {
    const [a, b] = [(i / 4) * 6.2832, ((i + 1) / 4) * 6.2832];
    const k = pos.length / 3;
    pos.push(Math.cos(a) * 0.016, 0, Math.sin(a) * 0.016, Math.cos(b) * 0.016, 0, Math.sin(b) * 0.016, 0, 0.93, 0);
    nor.push(Math.cos(a), 0, Math.sin(a), Math.cos(b), 0, Math.sin(b), 0, 1, 0);
    uv.push(...bark, ...bark, ...bark);
    idx.push(k, k + 2, k + 1);
  }
  for (let t = 0; t < tiers; t++) {
    const f = t / tiers;
    for (let i = 0; i < each; i++) {
      const a = (i / each) * 6.2832 + t * 2.4 + (r() - 0.5) * 0.5;
      const y = 0.1 + f * 0.84 + (r() - 0.5) * (0.6 / tiers);
      const long = (0.03 + 0.235 * (1 - f) ** 0.85) * (0.78 + r() * 0.42);
      const wide = Math.min(long * 0.62, (2.1 * long) / each + 0.02) * (bends > 1 ? 1 : 1.35);
      const droop = 0.18 + 0.38 * (1 - f) + r() * 0.12;
      const [cx, sx] = [Math.cos(a), Math.sin(a)];
      const k = pos.length / 3;
      const roll = (r() - 0.5) * 0.7;
      for (let q = 0; q <= bends; q++) {
        const s = q / bends;
        const out = long * s;
        const down = y + long * (0.22 * s - droop * s * s * 1.5);
        for (const w of [-1, 1]) {
          pos.push(cx * out - sx * w * wide, down + w * wide * roll * 0.5 - Math.abs(w) * wide * 0.12, sx * out + cx * w * wide);
          // Lit as one round tree, not as so many flat cards.
          const n = new T.Vector3(cx * (0.35 + s * 0.65) - sx * w * 0.25, 0.75, sx * (0.35 + s * 0.65) + cx * w * 0.25).normalize();
          nor.push(n.x, n.y, n.z);
          uv.push(w * 0.5 + 0.5, 0.03 + s * 0.97);
        }
        if (q < bends) idx.push(k + q * 2, k + q * 2 + 1, k + q * 2 + 2, k + q * 2 + 1, k + q * 2 + 3, k + q * 2 + 2);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new T.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/** Bends the tops of plants in the wind, and keeps small leaves from fading away with distance. */
export const breeze = (bend: string, size: string) => (shader: { vertexShader: string; fragmentShader: string; uniforms: Record<string, T.IUniform> }) => {
  shader.uniforms.time = day.time;
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nuniform float time;")
    .replace("#include <begin_vertex>", `#include <begin_vertex>
      { vec3 root = instanceMatrix[3].xyz; float gust = sin(time * 1.1 + root.x * .13 + root.z * .09) + .5 * sin(time * 2.7 + root.x * .7 + position.x * 9.);
        transformed.xz += ${bend} * gust * vec2(1., .5); }`);
  shader.fragmentShader = shader.fragmentShader.replace(
    "#include <alphatest_fragment>",
    `{ vec2 px = vMapUv * vec2(${size}); float blur = max(0., .5 * log2(max(dot(dFdx(px), dFdx(px)), dot(dFdy(px), dFdy(px))))); diffuseColor.a = saturate(diffuseColor.a * (1. + blur * .42)); }
    #include <alphatest_fragment>`,
  );
};

/** What the plants need to know about the ground: its height and how steep it is. */
export type Land = { height(x: number, z: number): number; steep(x: number, z: number): number };

export function forest(land: Land, small: boolean): T.Object3D[] {
  const size = small ? 128 : 256;
  const map = spray(size);
  const material = airy(
    lucent(new T.MeshStandardMaterial({ map, roughness: 0.95, side: T.DoubleSide, alphaTest: 0.42, alphaToCoverage: true, envMapIntensity: 0.4 }), 0.9, "#d8f07a", breeze("position.y * position.y * .012", `${size}., ${size * 2}.`), "spruce"),
  );
  const r = seeded(3);
  const near: T.Matrix4[] = [];
  const far: T.Matrix4[] = [];
  const o = new T.Object3D();
  const most = small ? 1000 : 2800;
  // Trees stand in groups: a patch of ground either suits them or does not.
  const wood = (x: number, z: number) => Math.sin(x * 0.061 + 1.3) * Math.cos(z * 0.073) + Math.sin(x * 0.023 - z * 0.031) * 0.8 + Math.sin((x + z) * 0.17) * 0.35;
  for (let i = 0; i < 26000 && near.length + far.length < most; i++) {
    const [x, z] = [-155 + r() * 410, -145 + r() * 250];
    const y = land.height(x, z);
    if (y < WATER + 1.6 || wood(x, z) < -0.35 + r() * 0.5 || land.steep(x, z) > 1.75) continue;
    // Not in the courts, nor in the way over the gorge.
    if (y > -6 && z > -52 && x > -112 && x < 142) continue;
    if (Math.abs(x - 7) < 24 && z > -4) continue;
    if (x < -54 && x > -92 && z > 24 && z < 62) continue;
    o.position.set(x, y - 0.5, z);
    o.rotation.set((r() - 0.5) * 0.09, r() * 6.28, (r() - 0.5) * 0.09);
    const s = (4.5 + r() * r() * 11) * (y > 14 ? 0.75 : 1);
    o.scale.set(s * (0.85 + r() * 0.5), s, s * (0.85 + r() * 0.5));
    o.updateMatrix();
    (z > 6 && x > -75 && x < 95 ? near : far).push(o.matrix.clone());
  }
  return [near, far].map((spots, k) => {
    const g = k ? spruce(small ? 7 : 9, 5, 1) : spruce(small ? 11 : 16, small ? 6 : 7, 2);
    const mesh = new T.InstancedMesh(g, material, spots.length);
    const tint = new T.Color();
    spots.forEach((s, i) => {
      mesh.setMatrixAt(i, s);
      mesh.setColorAt(i, tint.setHSL(0.24 + r() * 0.09, 0.18 + r() * 0.2, 0.62 + r() * 0.3));
    });
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  });
}

/* Flowers and grass ------------------------------------------------------------------------------ */

/** One open flower, a metre across, facing up: two rounds of cupped petals. */
export function bloom(petals: number): T.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const [along, across] = [4, 2];
  for (let i = 0; i < petals; i++) {
    const inner = i % 2;
    const a = (i / petals) * 6.2832;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const k = pos.length / 3;
    for (let q = 0; q <= along; q++)
      for (let w = -1; w <= 1; w++) {
        const t = q / along;
        const out = t * (inner ? 0.36 : 0.5);
        const wide = Math.sin(Math.min(1, t * 1.12) * 2.75) ** 0.8 * (inner ? 0.13 : 0.19) + 0.015;
        const up = (inner ? 0.42 : 0.26) * Math.sin(t * 1.9) - (inner ? 0 : 0.1 * t * t) + w * w * 0.06 * t;
        pos.push(c * out - s * w * wide, up, s * out + c * w * wide);
        const n = new T.Vector3(-c * 0.6, 1, -s * 0.6).normalize();
        nor.push(n.x, n.y, n.z);
        // Dark at the throat, pale at the lip.
        const v = 0.35 + 0.65 * t + (w === 0 ? -0.1 * t : 0);
        col.push(v, v * (0.75 + 0.25 * t), v * (0.7 + 0.3 * t));
        if (q < along && w < 1) idx.push(k + q * 3 + w + 1, k + q * 3 + w + 2, k + q * 3 + w + 4, k + q * 3 + w + 2, k + q * 3 + w + 5, k + q * 3 + w + 4);
      }
  }
  // The heart, a small gold button.
  const k = pos.length / 3;
  pos.push(0, 0.14, 0);
  nor.push(0, 1, 0);
  col.push(2.2, 1.5, 0.35);
  for (let i = 0; i <= 7; i++) {
    const a = (i / 7) * 6.2832;
    pos.push(Math.cos(a) * 0.075, 0.09, Math.sin(a) * 0.075);
    nor.push(Math.cos(a), 0.6, Math.sin(a));
    col.push(1.5, 0.85, 0.2);
    if (i) idx.push(k, k + i + 1, k + i);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new T.Float32BufferAttribute(nor, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}

/** Leaves cut out of one picture: blades of grass on the left half, a leafy shoot on the right. */
function greenery(): T.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 128;
  const g = c.getContext("2d")!;
  const r = seeded(41);
  for (let i = 0; i < 46; i++) {
    const x = 12 + r() * 104;
    const [h, lean] = [50 + r() * 72, (r() - 0.5) * 46];
    const v = 70 + r() * 80;
    g.fillStyle = `rgb(${v * 0.85},${v},${v * 0.38})`;
    g.beginPath();
    g.moveTo(x - 2.2, 128);
    g.quadraticCurveTo(x + lean * 0.2, 128 - h * 0.6, Math.min(125, Math.max(3, x + lean)), 128 - h);
    g.quadraticCurveTo(x + lean * 0.3 + 3, 128 - h * 0.55, x + 2.2, 128);
    g.fill();
  }
  g.strokeStyle = "#4b5a2a";
  g.lineWidth = 2;
  for (const [x, lean] of [[178, -22], [192, 4], [206, 24]]) {
    g.beginPath();
    g.moveTo(192, 128);
    g.quadraticCurveTo(x, 80, x + lean, 10);
    g.stroke();
    for (let i = 0; i < 9; i++) {
      const t = 0.12 + i * 0.1;
      const [px, py] = [(1 - t) ** 2 * 192 + 2 * t * (1 - t) * x + t * t * (x + lean), (1 - t) ** 2 * 128 + 2 * t * (1 - t) * 80 + t * t * 10];
      for (const s of [-1, 1]) {
        const v = 78 + r() * 70;
        g.save();
        g.translate(px, py);
        g.rotate(s * (0.9 + r() * 0.4) + (s < 0 ? Math.PI : 0));
        g.fillStyle = `rgb(${v * 0.55},${v},${v * 0.36})`;
        g.beginPath();
        g.ellipse(9, 0, 10, 4.6, 0, 0, 7);
        g.fill();
        g.restore();
      }
    }
  }
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}

/** Two crossed cards, a metre across and as tall, standing on y = 0, cut from half of the picture. */
function tuft(right: boolean): T.BufferGeometry {
  const g = new T.BufferGeometry();
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (const a of [0.3, 1.87]) {
    const k = pos.length / 3;
    const [c, s] = [Math.cos(a) / 2, Math.sin(a) / 2];
    pos.push(-c, 0, -s, c, 0, s, c, 1, s, -c, 1, -s);
    for (let i = 0; i < 4; i++) nor.push(0, 1, 0);
    const u = right ? 0.5 : 0;
    uv.push(u, 0, u + 0.5, 0, u + 0.5, 1, u, 1);
    idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new T.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/** The houses' colours and white, as petals. */
const PETALS = ["#ff4a3d", "#7f9dff", "#ffb02e", "#fff2e4", "#ff86b4"];

/** `beds` are runs of trough along the bridge: where each starts, how long it is, and which side. */
export function garden(land: Land, beds: { x: number; z: number; y: number; long: number }[], small: boolean): T.Object3D[] {
  const r = seeded(17);
  const o = new T.Object3D();
  const place = (x: number, y: number, z: number, s: number, lean: number, high = 1) => {
    o.position.set(x, y, z);
    o.rotation.set((r() - 0.5) * lean, r() * 6.28, (r() - 0.5) * lean);
    o.scale.set(s, s * high, s);
    o.updateMatrix();
    return o.matrix.clone();
  };
  const flowers: T.Matrix4[] = [];
  const shoots: T.Matrix4[] = [];
  const blades: T.Matrix4[] = [];
  for (const bed of beds) {
    const n = Math.round(bed.long * (small ? 9 : 17));
    for (let i = 0; i < n; i++) {
      const [x, z] = [bed.x + r() * bed.long, bed.z + (r() - 0.5) * 0.5];
      flowers.push(place(x, bed.y + 0.12 + r() * 0.42, z, 0.15 + r() * 0.11, 1.5));
      if (i % 2) shoots.push(place(x, bed.y - 0.03, z, 0.5 + r() * 0.3, 0.7, 0.9));
    }
  }
  const most = small ? 700 : 3200;
  for (let i = 0; i < 14000 && blades.length < most; i++) {
    const [x, z] = [-110 + r() * 250, 8 + r() * 75];
    const y = land.height(x, z);
    if (y < WATER + 0.8 || land.steep(x, z) > 1.1) continue;
    blades.push(place(x, y - 0.1, z, 0.9 + r() * 1.3, 0.3, 0.6 + r() * 0.5));
    if (r() < 0.22) flowers.push(place(x, y + 0.7 + r() * 0.5, z, 0.3 + r() * 0.25, 0.9));
  }
  const petal = airy(lucent(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: T.DoubleSide }), 2.6, "#ffd9b8", undefined, "petal"));
  const leaf = airy(lucent(new T.MeshStandardMaterial({ map: greenery(), roughness: 0.8, side: T.DoubleSide, alphaTest: 0.45, alphaToCoverage: true }), 1.7, "#e2f58a", breeze("position.y * position.y * .05", "256., 128."), "leaf"));
  const tint = new T.Color();
  const make = (g: T.BufferGeometry, m: T.Material, spots: T.Matrix4[], colour: (i: number) => T.Color) => {
    const mesh = new T.InstancedMesh(g, m, spots.length);
    spots.forEach((s, i) => {
      mesh.setMatrixAt(i, s);
      mesh.setColorAt(i, colour(i));
    });
    mesh.receiveShadow = true;
    return mesh;
  };
  const green = () => tint.setHSL(0.17 + r() * 0.1, 0.25, 0.6 + r() * 0.3);
  return [
    // Flowers of a colour grow in drifts.
    make(bloom(small ? 8 : 10), petal, flowers, (i) => tint.set(PETALS[Math.floor(i / 13 + r() * 1.4) % PETALS.length])),
    make(tuft(true), leaf, shoots, green),
    make(tuft(false), leaf, blades, green),
  ];
}
