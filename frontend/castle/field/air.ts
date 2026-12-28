import * as T from "three";
import { AIR, DAY, airy, day, lucent } from "../day";
import { TURF } from "../headland";
import { seeded } from "../kit";
import { NOISE } from "../noise";
import { FIRES } from "./plan";

/**
 * What hangs in the air of the field: flames, smoke, sparks, dust and falling leaves. All of it lives
 * on the graphics card: each particle works out where it is from the time alone, so none is ever moved by the page.
 */

const quads = (n: number, own: (i: number) => number[], size: number) => {
  const g = new T.InstancedBufferGeometry();
  const card = new T.PlaneGeometry(1, 1);
  g.index = card.index;
  g.setAttribute("position", card.attributes.position);
  g.setAttribute("uv", card.attributes.uv);
  g.setAttribute("own", new T.InstancedBufferAttribute(new Float32Array(Array.from({ length: n }, (_, i) => own(i)).flat()), size));
  g.instanceCount = n;
  return g;
};
const free = (g: T.BufferGeometry, m: T.Material) => {
  const mesh = new T.Mesh(g, m);
  mesh.frustumCulled = false;
  return mesh;
};

/** Smoke: soft puffs that rise, spread and lean with the wind, lit by the sun from one side and by the fire from below. */
function smoke(small: boolean): T.Mesh {
  const each = small ? 7 : 16;
  const r = seeded(12);
  const g = quads(FIRES.length * each, (i) => { const f = FIRES[Math.floor(i / each)]; return [f.x, TURF + f.y + 0.45, f.z, (i % each) / each + r() * 0.04]; }, 4);
  return free(
    g,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: day,
      vertexShader: `attribute vec4 own; varying vec2 at; varying float age, seed; varying vec3 vRay; uniform float time;
        void main(){
          seed = fract(own.w * 57.31 + own.x * .37); age = fract(own.w + time * .085); at = uv * 2. - 1.;
          float up = age * 9.5 + age * age * 3.;
          vec3 p = own.xyz + vec3(.55, 0., .25) * age * age * 11. + vec3(sin(time * .7 + seed * 40. + age * 6.), 0., cos(time * .6 + seed * 31. + age * 5.)) * age * .9; p.y += up;
          float s = .55 + age * 4.4, a = seed * 6.3 + time * (.1 + seed * .15);
          vec4 v = modelViewMatrix * vec4(p, 1.); v.xy += mat2(cos(a), sin(a), -sin(a), cos(a)) * position.xy * s;
          vRay = transpose(mat3(viewMatrix)) * v.xyz; gl_Position = projectionMatrix * v; }`,
      fragmentShader: `varying vec2 at; varying float age, seed; varying vec3 vRay; ${NOISE}${DAY}${AIR}
        void main(){
          float d = length(at); vec3 q = vec3(at * 1.7, seed * 20. + time * .22);
          float n = fbm(q + fbm(q * 1.6) * .8), body = smoothstep(1., .15, d + (n - .5) * 1.3);
          float a = body * smoothstep(0., .1, age) * pow(1. - age, 1.6) * .42;
          if (a < .004) discard;
          // Thicker towards the sun side: a cheap stand-in for light soaking through the puff.
          float lit = clamp(.55 + (n - fbm(q + vec3(.35, .3, 0.))) * 3.2, 0., 1.4);
          vec3 c = vec3(.30,.29,.28) * (airKey * lit * .55 + airFill * .9) + vec3(1.5,.55,.14) * pow(1. - age, 9.) * .9;
          gl_FragColor = vec4(air(c, vRay), a);
        }`,
    }),
  );
}

/** Flames, three cards to a basket, always turned to the eye. */
function flames(): T.Mesh {
  const g = quads(FIRES.length * 3, (i) => { const f = FIRES[Math.floor(i / 3)]; return [f.x, TURF + f.y + 0.1, f.z, i * 0.37]; }, 4);
  return free(
    g,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: day,
      vertexShader: `attribute vec4 own; varying vec2 at; varying float seed; void main(){ at = vec2(uv.x * 2. - 1., uv.y); seed = own.w;
        vec4 v = viewMatrix * modelMatrix * vec4(own.xyz + vec3(sin(own.w * 50.), 0., cos(own.w * 50.)) * .1, 1.); v.xy += vec2(position.x * .95, (position.y + .5) * 1.7); gl_Position = projectionMatrix * v; }`,
      fragmentShader: `varying vec2 at; varying float seed; uniform float time; ${NOISE}
        void main(){ vec2 p = at; p.x += (n3(vec3(p.y * 2.2 - time * 2.4, seed * 9., time * .7)) - .5) * .7 * p.y;
          float n = fbm(vec3(p.x * 2.4, p.y * 2. - time * 2.1, seed * 7. + time * .4)) * 1.4 + fbm(vec3(p.x * 6., p.y * 4.5 - time * 3.6, seed)) * .5;
          float body = n - p.y * 1.2 - p.x * p.x * (1.1 + p.y * 2.2) + .02, a = smoothstep(.1, .6, body) * smoothstep(0., .08, p.y);
          gl_FragColor = vec4(mix(vec3(1.3,.2,.02), vec3(4.6,2.3,.62), smoothstep(.2, .85, body)) * a * .8, 1.); }`,
    }),
  );
}

/** Sparks from the fires, and round the visitor specks of dust and seed that catch the sun. */
function specks(small: boolean): T.Mesh {
  const [sparks, dust] = small ? [60, 140] : [220, 700];
  const r = seeded(44);
  const g = quads(sparks + dust, (i) => {
    if (i < sparks) { const f = FIRES[i % FIRES.length]; return [f.x, TURF + f.y + 0.3, f.z, r(), 1]; }
    return [r() * 36, r() * 16, r() * 36, r(), 0];
  }, 5);
  // Five numbers do not fit one attribute: the kind goes in its own.
  const all = g.attributes.own.array as Float32Array;
  const n = sparks + dust;
  g.setAttribute("own", new T.InstancedBufferAttribute(new Float32Array(Array.from({ length: n * 4 }, (_, i) => all[Math.floor(i / 4) * 5 + (i % 4)])), 4));
  g.setAttribute("kind", new T.InstancedBufferAttribute(new Float32Array(Array.from({ length: n }, (_, i) => all[i * 5 + 4])), 1));
  return free(
    g,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: day,
      vertexShader: `attribute vec4 own; attribute float kind; varying vec2 at; varying vec3 lit; uniform vec3 airKey, airSun, airFill; uniform float time;
        void main(){ at = position.xy * 2.; vec3 p; float s;
          if (kind > .5) { float age = fract(own.w * 7. + time * (.22 + own.w * .3)); float w = own.w * 60.;
            p = own.xyz + vec3(sin(w + time * 1.7) * .5 + age * 2.2, age * (4. + own.w * 5.), cos(w * 1.3 + time * 1.3) * .5 + age) * vec3(age + .15, 1., age + .15);
            s = .035; lit = vec3(7.,2.6,.5) * pow(1. - age, 1.5) * (.6 + .4 * sin(time * 17. + w)); p = (modelMatrix * vec4(p, 1.)).xyz; }
          else { vec3 box = vec3(36., 16., 36.);
            vec3 q = own.xyz + vec3(time * (.35 + own.w * .3), sin(time * .3 + own.w * 30.) * .8, time * .2 + sin(time * .23 + own.w * 50.));
            p = cameraPosition + mod(q - cameraPosition, box) - box * .5; s = .012 + own.w * .016;
            float toward = pow(max(dot(normalize(p - cameraPosition), airSun), 0.), 4.);
            lit = (airKey * (.10 + toward * .9) + airFill * .05) * (.4 + .6 * abs(sin(time * (1. + own.w * 2.) + own.w * 90.))); }
          vec4 v = viewMatrix * vec4(p, 1.); float far = -v.z; s = max(s, far * .0009); lit *= smoothstep(.4, 1.6, far) * (kind > .5 ? 1. : 1. - smoothstep(12., 18., far));
          v.xy += position.xy * s * 2.; gl_Position = projectionMatrix * v; }`,
      fragmentShader: "varying vec2 at; varying vec3 lit; void main(){ float d = dot(at, at); if (d > 1.) discard; gl_FragColor = vec4(lit * (1. - d) * (1. - d), 1.); }",
    }),
  );
}

/** Leaves on the wind, thin enough for the sun to shine through. */
function leaves(small: boolean): T.Mesh {
  const s = new T.Shape();
  s.moveTo(0, -0.5).bezierCurveTo(0.36, -0.25, 0.3, 0.2, 0, 0.5).bezierCurveTo(-0.3, 0.2, -0.36, -0.25, 0, -0.5);
  const g = new T.ShapeGeometry(s, 4);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, Math.abs(p.getX(i)) * 0.5 - p.getY(i) ** 2 * 0.3);
  g.computeVertexNormals();
  const n = small ? 24 : 90;
  const material = lucent(new T.MeshStandardMaterial({ roughness: 0.6, side: T.DoubleSide, envMapIntensity: 0.7 }), 2.4, "#ffd27a", (shader) => {
    shader.uniforms.time = day.time;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float time; varying vec2 vLeafAt; varying float vTone;")
      .replace("#include <begin_vertex>", `vec4 own = instanceMatrix[3]; float w = instanceMatrix[0].x * 6.0; vLeafAt = position.xy; vTone = fract(w * 3.7);
        float a = time * (1.1 + fract(w) * 1.6) + w * 9., b = sin(time * 1.3 + w * 5.) * 1.1;
        vec3 q = position * (.10 + fract(w * 1.9) * .09);
        q.yz = mat2(cos(a), sin(a), -sin(a), cos(a)) * q.yz; q.xy = mat2(cos(b), sin(b), -sin(b), cos(b)) * q.xy;
        vec3 box = vec3(120., 26., 84.); vec3 fall = own.xyz + vec3(time * 2.1 + sin(time * .9 + w * 3.) * 1.6, -time * (.7 + fract(w) * .5), time * .9 + cos(time * .8 + w * 4.) * 1.4);
        // The matrix puts it in its place again, so that is taken off here.
        vec3 transformed = inverse(mat3(instanceMatrix)) * (q + mod(fall, box) - vec3(60., -${(TURF + 0.2).toFixed(1)}, 42.) - own.xyz);`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vLeafAt; varying float vTone;")
      .replace("#include <map_fragment>", `float vein = smoothstep(.035, 0., abs(vLeafAt.x)) + smoothstep(.12, 0., abs(fract((vLeafAt.y + abs(vLeafAt.x) * .8) * 6.) - .5)) * .35;
        diffuseColor.rgb = mix(mix(vec3(.34,.13,.03), vec3(.42,.27,.05), vTone), vec3(.13,.17,.04), step(.72, vTone)) * (1. - vein * .45);`);
  }, "falling");
  const mesh = new T.InstancedMesh(g, airy(material), n);
  const r = seeded(9);
  const o = new T.Matrix4();
  for (let i = 0; i < n; i++) mesh.setMatrixAt(i, o.makeScale(0.2 + r() * 0.8, 1, 1).setPosition(r() * 120, r() * 26, r() * 84));
  mesh.frustumCulled = false;
  return mesh;
}

export const fieldAir = (small: boolean): T.Object3D[] => [leaves(small), smoke(small), flames(), specks(small)];
