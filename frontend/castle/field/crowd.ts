import * as T from "three";
import { airy, day } from "../day";
import { seeded } from "../kit";
import { TURF } from "../headland";
import { DYES } from "./cloth";
import { STAND, benchAt, houseAt, round } from "./plan";

/** Everyone in the stands: one seated figure, drawn many times over by the graphics card, each with its own robe, scarf, height and temper. */

/** What each part of a figure is, for the shader to colour and move: a robe, skin, hair, a scarf, or an arm that can go up. */
const PART = { robe: 0, skin: 1, hair: 2, scarf: 3, arm: 4 };

function figure(small: boolean): T.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const part: number[] = [];
  const add = (g: T.BufferGeometry, kind: number) => {
    const flat = g.index ? g.toNonIndexed() : g;
    pos.push(...flat.attributes.position.array);
    nor.push(...flat.attributes.normal.array);
    for (let i = 0; i < flat.attributes.position.count; i++) part.push(kind);
  };
  const n = small ? 6 : 9;
  const turned = (p: number[][], at = [0, 0, 0], sx = 1, sz = 1) => new T.LatheGeometry(p.map(([a, b]) => new T.Vector2(a, b)), n).scale(sx, 1, sz).translate(at[0], at[1], at[2]);
  // Seated, facing +z: hips on the bench, robe over the knees and down to the boards.
  add(turned([[0.2, -0.02], [0.21, 0.12], [0.185, 0.3], [0.2, 0.46], [0.13, 0.55], [0.055, 0.58]], [0, 0, 0], 1.15, 0.8), PART.robe);
  add(new T.CapsuleGeometry(0.1, 0.3, 2, n).rotateX(Math.PI / 2).translate(-0.1, 0.06, 0.2), PART.robe);
  add(new T.CapsuleGeometry(0.1, 0.3, 2, n).rotateX(Math.PI / 2).translate(0.1, 0.06, 0.2), PART.robe);
  add(new T.CylinderGeometry(0.17, 0.2, 0.46, n, 1, true).translate(0, -0.2, 0.36), PART.robe);
  add(turned([[0.05, 0.55], [0.045, 0.64]]), PART.skin);
  add(new T.SphereGeometry(0.098, n, small ? 5 : 7).scale(0.9, 1.15, 1).translate(0, 0.73, 0.01), PART.skin);
  add(new T.SphereGeometry(0.112, n, 5, 0, Math.PI * 2, 0, 1.75).scale(0.96, 1.12, 1.05).rotateX(-0.45).translate(0, 0.75, -0.012), PART.hair);
  add(new T.TorusGeometry(0.075, 0.034, 5, n).rotateX(Math.PI / 2 - 0.2).translate(0, 0.585, 0.01), PART.scarf);
  add(new T.BoxGeometry(0.075, 0.3, 0.03).translate(0.05, 0.42, 0.165), PART.scarf);
  for (const s of [-1, 1]) add(new T.CapsuleGeometry(0.048, 0.34, 2, small ? 5 : 6).rotateX(-0.75).translate(s * 0.225, 0.36, 0.1), PART.arm);
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new T.Float32BufferAttribute(nor, 3));
  g.setAttribute("part", new T.Float32BufferAttribute(part, 1));
  return g;
}

/** `cheer` rises when something is caught, and dies away. */
export function crowd(small: boolean): { mesh: T.InstancedMesh; cheer: { value: number } } {
  const r = seeded(61);
  const at: { x: number; y: number; z: number; ry: number; house: number }[] = [];
  const pitch = small ? 1.7 : 0.62;
  for (let k = 0; k < STAND.rows; k++) {
    const out = STAND.first + k * STAND.deep;
    let a = STAND.from + 0.6;
    while (a < STAND.to - 0.6) {
      const [x, z, ry] = round(a, out);
      const [x1, z1] = round(a + 1, out);
      a += (pitch * (0.85 + r() * 0.45)) / Math.hypot(x1 - x, z1 - z);
      // Friends sit together, and there is room between one lot and the next.
      if (Math.sin(a * 0.9 + k * 1.7) + Math.sin(a * 0.37 - k) + r() * 1.5 < 0.05) continue;
      at.push({ x, y: TURF + benchAt(a, k) + 0.05, z, ry: ry + Math.PI + (r() - 0.5) * 0.7, house: r() < 0.86 ? houseAt(a) : Math.floor(r() * 4) });
    }
  }
  const cheer = { value: 0 };
  const material = new T.MeshStandardMaterial({ roughness: 0.9, envMapIntensity: 0.7 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { time: day.time, cheer, dyes: { value: DYES.map((c) => new T.Color(c).multiplyScalar(1.5)) } });
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>
        attribute float part; attribute vec3 own; uniform float time, cheer; uniform vec3 dyes[4]; varying vec3 vWorn; varying vec3 vFace;
        float pick(float k){ return fract(sin(own.y * 91.7 + k * 47.3) * 4375.5453); }`)
      .replace("#include <begin_vertex>", `vec3 transformed = position; vFace = vec3(position.x, position.y - .73, part > .5 && part < 1.5 && position.y > .64 ? position.z : -1.);
        float t = time * (1.4 + own.z) + own.y * 40., up = clamp(cheer * 1.6 - pick(9.) * .6, 0., 1.);
        // Nobody sits quite still: they breathe, sway, turn their heads after the broom, and jump up for a catch.
        float turnTo = part > .5 && part < 2.5 ? sin(time * .37 + own.y * 5.) * .55 : 0.;
        transformed.xz = mat2(cos(turnTo), -sin(turnTo), sin(turnTo), cos(turnTo)) * transformed.xz;
        transformed.x += sin(t * .6) * .02 * max(0., position.y);
        transformed.z += cos(t * .43) * .015 * max(0., position.y);
        float wave = max(up, step(.93, pick(4.)) * smoothstep(.2, .8, sin(time * .5 + own.y * 30.)));
        if (part > 3.5) { vec3 s = vec3(sign(position.x) * .22, .5, 0.); vec3 q = transformed - s; float a = -wave * (2.4 + sin(t * 6.) * .25); q.yz = mat2(cos(a), sin(a), -sin(a), cos(a)) * q.yz; transformed = s + q; }
        transformed.y += up * (.22 + .12 * abs(sin(t * 4.))) * step(-.1, position.y);
        // Robes are black, brown or slate; some wear their house's colour outright.
        vec3 robe = mix(vec3(.022,.021,.025), pick(1.) < .5 ? vec3(.055,.038,.026) : vec3(.045,.05,.062), pick(2.));
        vec3 dye = dyes[int(own.x + .5)];
        if (pick(3.) < .3) robe = dye * .55;
        vec3 skin = mix(vec3(.62,.36,.24), vec3(.13,.06,.035), pick(5.) * pick(5.)), hair = mix(vec3(.018,.012,.009), vec3(.30,.15,.05), pick(6.) * pick(6.));
        // Scarves are striped with old gold.
        vec3 scarf = mix(dye * 1.3, vec3(.55,.40,.16), step(.5, fract(position.y * 11. + position.x * 5.)));
        vWorn = part < .5 || part > 3.5 ? robe : part < 1.5 ? skin : part < 2.5 ? (pick(7.) < .22 ? dye : hair) : scarf;
        vWorn *= .55 + .45 * smoothstep(-.4, .5, position.y);`);
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vWorn; varying vec3 vFace;").replace("#include <map_fragment>", `diffuseColor.rgb = vWorn;
        // A face: brows, eyes, the shadow under the nose and a mouth. Enough to be looked at from the pitch.
        if (vFace.z > .03) { vec2 f = vec2(abs(vFace.x), vFace.y);
          float eye = smoothstep(.017, .009, length((f - vec2(.034, .012)) * vec2(.8, 1.5))), brow = smoothstep(.007, .002, abs(f.y - .033 + f.x * .08)) * step(.014, f.x) * step(f.x, .055);
          float nose = smoothstep(.014, .004, length((f - vec2(0., -.021)) * vec2(1., 1.8))), mouth = smoothstep(.006, .002, abs(f.y + .048 - f.x * .12)) * step(f.x, .026);
          diffuseColor.rgb *= 1. - eye * .85 - brow * .55 - nose * .3 - mouth * .5; diffuseColor.r += .05 * vWorn.r * smoothstep(.03, .01, length(f - vec2(.045, -.02))); }`);
  };
  material.customProgramCacheKey = () => "crowd";
  const g = figure(small);
  const mesh = new T.InstancedMesh(g, airy(material), at.length);
  const own = new Float32Array(at.length * 3);
  const o = new T.Object3D();
  at.forEach((p, i) => {
    o.position.set(p.x, p.y, p.z);
    o.rotation.set(0, p.ry, 0);
    const s = 0.9 + r() * 0.24;
    o.scale.set(s * (0.95 + r() * 0.15), s, s);
    o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix);
    own.set([p.house, r(), r()], i * 3);
  });
  g.setAttribute("own", new T.InstancedBufferAttribute(own, 3));
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  return { mesh, cheer };
}
