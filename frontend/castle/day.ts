import * as T from "three";
import { NOISE } from "./noise";

/**
 * The time of day. The light goes round from golden hour through dusk, a moonlit night, dawn and a
 * clear morning, and everything out of doors reads its colours from the uniforms kept here.
 */

/** The lake's level. */
export const WATER = -44;

type Hour = {
  /** When it comes in the round, 0 to 1. */
  at: number;
  /** Where the sun is seen, and where the light that shapes the castle comes from. */
  sun: number[];
  from: number[];
  key: string;
  power: number;
  sky: string;
  earth: string;
  fill: number;
  /** Sky at the horizon and overhead, the glow round the sun, and the colour far things fade to. */
  low: number[];
  high: number[];
  glow: number[];
  haze: number[];
  mist: number;
  night: number;
  glass: number;
  light: number;
};

/** The light stands well to one side of where the sun is seen, as a film would place it, so the walls facing the lake can be read. */
const HOURS: Hour[] = [
  { at: 0, sun: [-0.46, 0.14, -0.87], from: [-210, 74, 128], key: "#ffbf86", power: 10.5, sky: "#8c9cd6", earth: "#5a4636", fill: 2.5, low: [1.05, 0.5, 0.2], high: [0.075, 0.14, 0.33], glow: [1.5, 0.66, 0.2], haze: [0.36, 0.25, 0.22], mist: 0.5, night: 0, glass: 0.95, light: 0.9 },
  { at: 0.17, sun: [-0.52, -0.05, -0.85], from: [-220, 34, 120], key: "#ff9466", power: 2.6, sky: "#6470b0", earth: "#2c2430", fill: 2.4, low: [0.52, 0.2, 0.15], high: [0.022, 0.045, 0.15], glow: [0.75, 0.25, 0.1], haze: [0.1, 0.085, 0.15], mist: 0.5, night: 0.45, glass: 1, light: 1.1 },
  { at: 0.34, sun: [-0.4, -0.5, -0.76], from: [-164, 100, 182], key: "#bccdff", power: 5, sky: "#5b7bb4", earth: "#2a2620", fill: 2.4, low: [0.05, 0.1, 0.2], high: [0.006, 0.013, 0.045], glow: [0, 0, 0], haze: [0.03, 0.055, 0.105], mist: 0.4, night: 1, glass: 1, light: 1.3 },
  { at: 0.56, sun: [0.4, -0.4, -0.82], from: [-164, 100, 182], key: "#bccdff", power: 5, sky: "#5b7bb4", earth: "#2a2620", fill: 2.4, low: [0.06, 0.1, 0.2], high: [0.007, 0.015, 0.05], glow: [0.05, 0.02, 0.03], haze: [0.035, 0.055, 0.105], mist: 0.5, night: 1, glass: 1, light: 1.3 },
  { at: 0.72, sun: [0.47, 0.06, -0.88], from: [215, 66, 128], key: "#ffc4a4", power: 6.5, sky: "#9a94c4", earth: "#4a3a3c", fill: 2.4, low: [0.9, 0.42, 0.34], high: [0.09, 0.14, 0.33], glow: [1.25, 0.5, 0.3], haze: [0.32, 0.25, 0.3], mist: 0.9, night: 0.1, glass: 0.9, light: 0.95 },
  { at: 0.86, sun: [0.1, 0.72, 0.6], from: [60, 170, 170], key: "#fff0da", power: 11, sky: "#a9c4f0", earth: "#7a7058", fill: 3.2, low: [0.62, 0.78, 0.98], high: [0.07, 0.2, 0.52], glow: [0.7, 0.66, 0.56], haze: [0.36, 0.47, 0.62], mist: 0.35, night: 0, glass: 0.4, light: 0.85 },
];

export const day = {
  time: { value: 0 },
  airSun: { value: new T.Vector3(0, 0.2, -1) },
  airMoon: { value: new T.Vector3(0.42, 0.36, -0.83).normalize() },
  airLow: { value: new T.Color() },
  airHigh: { value: new T.Color() },
  airGlow: { value: new T.Color() },
  airHaze: { value: new T.Color() },
  /** Where the shaping light comes from, and its colour and strength together. */
  airFrom: { value: new T.Vector3(0, 1, 0) },
  airKey: { value: new T.Color() },
  airFill: { value: new T.Color() },
  airNight: { value: 0 },
  /** How thick the haze is, and the mist on the lake. Both are nothing indoors. */
  airThick: { value: new T.Vector2(1, 1) },
};

/** What the lights and the camera need to know, beside the uniforms. */
export const hour = { power: 0, key: new T.Color(), sky: new T.Color(), earth: new T.Color(), fill: 0, glass: 1, light: 1, mist: 1, from: new T.Vector3() };

const swing = (out: T.Vector3, a: number[], b: number[], t: number) => {
  const [p, q] = [new T.Vector3(...a), new T.Vector3(...b)];
  const long = T.MathUtils.lerp(p.length(), q.length(), t);
  return out.copy(p.normalize().lerp(q.normalize(), t)).normalize().multiplyScalar(long);
};

/**
 * Set the hour. `glide` lets the light's direction travel with the sun; without it the light fades,
 * as behind a cloud, and comes back from its new place, so shadows are drawn only a few times a round.
 */
export function setHour(round: number, glide: boolean) {
  const at = round - Math.floor(round);
  const i = HOURS.findLastIndex((h) => h.at <= at);
  const [a, b] = [HOURS[i], HOURS[(i + 1) % HOURS.length]];
  const x = (at - a.at) / ((b.at || 1) - a.at);
  const t = x * x * (3 - 2 * x);
  const mix = (p: number, q: number) => p + (q - p) * t;
  const tint = (to: T.Color, p: number[], q: number[]) => to.setRGB(mix(p[0], q[0]), mix(p[1], q[1]), mix(p[2], q[2]));
  const blend = (to: T.Color, p: string, q: string) => to.set(p).lerp(new T.Color(q), t);

  swing(day.airSun.value, a.sun, b.sun, t).normalize();
  // From sun to moon and back the light always fades: they are not in the same place.
  const same = a.from.every((v, k) => v === b.from[k]);
  const jump = !same && (!glide || (a.night > 0.7) !== (b.night > 0.7));
  if (jump) hour.from.set(...((t < 0.5 ? a : b).from as [number, number, number]));
  else swing(hour.from, a.from, b.from, t);
  hour.power = mix(a.power, b.power) * (jump ? Math.min(1, Math.abs(t * 2 - 1) * 1.25) : 1);
  // Under a jump each side keeps its own colour.
  hour.key.set(jump ? (t < 0.5 ? a : b).key : a.key);
  if (!jump) blend(hour.key, a.key, b.key);
  blend(hour.sky, a.sky, b.sky);
  blend(hour.earth, a.earth, b.earth);
  hour.fill = mix(a.fill, b.fill);
  hour.glass = mix(a.glass, b.glass);
  hour.light = mix(a.light, b.light);
  hour.mist = mix(a.mist, b.mist);
  tint(day.airLow.value, a.low, b.low);
  tint(day.airHigh.value, a.high, b.high);
  tint(day.airGlow.value, a.glow, b.glow);
  tint(day.airHaze.value, a.haze, b.haze);
  day.airNight.value = mix(a.night, b.night);
  day.airFrom.value.copy(hour.from).normalize();
  day.airKey.value.copy(hour.key).multiplyScalar(hour.power / Math.PI);
  day.airFill.value.copy(hour.sky).multiplyScalar(hour.fill / Math.PI);
}

export const DAY = /* glsl */ `
uniform vec3 airSun, airMoon, airLow, airHigh, airGlow, airHaze, airFrom, airKey, airFill;
uniform float airNight, time; uniform vec2 airThick;
`;

/** Haze with distance, warmer towards the sun, and mist lying on the lake. `ray` runs from the eye to the point. */
export const AIR = /* glsl */ `
vec3 air(vec3 c, vec3 ray){
  if (airThick.x + airThick.y <= 0.) return c;
  float far = length(ray); vec3 v = ray / far;
  float toward = pow(max(dot(v, airSun), 0.), 5.);
  vec3 tint = airHaze + airGlow * toward * .3;
  float haze = 1. - exp(-far * far * airThick.x * 1.1e-6);
  // The mist thins out upwards; this is how much of it the ray goes through.
  const float H = 7.;
  float a = max(0., cameraPosition.y - (${WATER}.)), b = max(0., a + ray.y);
  float through = abs(ray.y) > .02 ? abs(exp(-a / H) - exp(-b / H)) * H / abs(ray.y) : exp(-a / H);
  vec2 at = (cameraPosition + ray).xz;
  float wisp = .35 + 1.3 * smoothstep(.25, .8, n3(vec3(at * .017 + time * .012, time * .02)));
  float mist = 1. - exp(-far * through * airThick.y * .011 * wisp);
  c = mix(c, tint, haze);
  return mix(c, tint * 1.25 + airFill * .12, mist * .92);
}
`;

/** Give a built-in material the air. Call last, after any other change to its shader. */
export function airy<M extends T.Material>(material: M): M {
  const before = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    Object.assign(shader.uniforms, day);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vRay;")
      .replace("#include <fog_vertex>", "#include <fog_vertex>\nvRay = transpose(mat3(viewMatrix)) * mvPosition.xyz;");
    const noise = shader.fragmentShader.includes("float n3(") ? "" : NOISE;
    shader.fragmentShader = shader.fragmentShader
      .replace("void main() {", `varying vec3 vRay;${noise}${DAY}${AIR}\nvoid main() {`)
      .replace("#include <fog_fragment>", "gl_FragColor.rgb = air(gl_FragColor.rgb, vRay);");
  };
  material.customProgramCacheKey = () => `air/${key}`;
  return material;
}

/** Let light through a thin thing, such as a petal or a spray of needles, when it stands between you and the sun. */
export function lucent<M extends T.MeshStandardMaterial>(material: M, amount: number, colour: string, extra?: M["onBeforeCompile"], name = ""): M {
  const c = new T.Color(colour);
  material.onBeforeCompile = (shader, renderer) => {
    extra?.call(material, shader, renderer);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <lights_physical_pars_fragment>",
        `#include <lights_physical_pars_fragment>
        void RE_Direct_Leaf(const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight){
          // A lantern a hand away would burn a petal out.
          IncidentLight light = directLight; light.color = min(light.color, vec3(3.2));
          RE_Direct_Physical(light, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
          float behind = pow(saturate(dot(geometryViewDir, -normalize(directLight.direction + geometryNormal * .3))), 2.5);
          float soaked = saturate(dot(-geometryNormal, directLight.direction)) * .35;
          reflectedLight.directDiffuse += min(directLight.color, vec3(5.)) * material.diffuseColor * vec3(${c.r.toFixed(3)}, ${c.g.toFixed(3)}, ${c.b.toFixed(3)}) * (behind + soaked) * RECIPROCAL_PI * ${amount.toFixed(2)};
        }
        #undef RE_Direct
        #define RE_Direct RE_Direct_Leaf`,
      )
      // Both faces of a leaf take the light the way its plant as a whole does.
      .replace("#include <normal_fragment_begin>", T.ShaderChunk.normal_fragment_begin.replace("gl_FrontFacing ? 1.0 : - 1.0", "1.0"));
  };
  material.customProgramCacheKey = () => `lucent${amount}${colour}${name}`;
  return material;
}
