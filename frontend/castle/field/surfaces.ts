import * as T from "three";
import { airy } from "../day";
import { NOISE } from "../noise";

/** What the stadium is made of: weathered planks, forged iron, aged bronze and cut stone with real depth in its joints. Scanned textures from Poly Haven. */

export type Scans = Record<"plank" | "plankN" | "cliff" | "cliffN" | "block" | "blockN" | "blockRH" | "rust", T.Texture>;

/** Every scan is fetched once and shared: the notices on the pier are cut from the same stone as the stadium. `each` is how many times it repeats in a metre. */
const kept = new Map<string, { texture: T.Texture; ready: Promise<unknown> }>();
function scan(name: string, colour: boolean, small: boolean, each: [number, number] = [1, 1]): { texture: T.Texture; ready: Promise<unknown> } {
  const had = kept.get(name);
  if (had) return had;
  let texture!: T.Texture;
  const ready = new Promise((ok, no) => (texture = new T.TextureLoader().load(`/castle/field/${name}.webp`, ok, undefined, no)));
  ready.catch(() => kept.delete(name));
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.repeat.set(...each);
  texture.anisotropy = small ? 4 : 8;
  if (colour) texture.colorSpace = T.SRGBColorSpace;
  const one = { texture, ready };
  kept.set(name, one);
  return one;
}
const TILE = 2.4;
const cut = (small: boolean) => ({ block: scan("block", true, small, [1 / TILE, 1 / TILE]), blockN: scan("block-n", false, small, [1 / TILE, 1 / TILE]), blockRH: scan("block-rh", false, small), rust: scan("rust", true, small, [1.1, 1.1]) });
const textures = <K extends string>(all: Record<K, { texture: T.Texture }>) => Object.fromEntries(Object.entries<{ texture: T.Texture }>(all).map(([k, v]) => [k, v.texture])) as Record<K, T.Texture>;

export async function loadScans(small: boolean): Promise<Scans> {
  const board: [number, number] = [1 / 1.9, 1 / 2.4];
  const all = { ...cut(small), plank: scan("plank", true, small, board), plankN: scan("plank-n", false, small, board), cliff: scan("cliff", true, small), cliffN: scan("cliff-n", false, small) };
  await Promise.all(Object.values(all).map((s) => s.ready));
  return textures(all);
}
/** Only what a notice is cut from, at once: the pictures fill in as they arrive. */
export const stoneScans = (small: boolean) => textures({ cliff: scan("cliff", true, small), cliffN: scan("cliff-n", false, small), rust: scan("rust", true, small, [1.1, 1.1]) });

type Shader = Parameters<T.Material["onBeforeCompile"]>[0];
const placed = (shader: Shader) => {
  shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vAt;").replace("#include <fog_vertex>", "#include <fog_vertex>\nvAt = (modelMatrix * vec4(transformed, 1.)).xyz;");
  shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vAt;${NOISE}`);
};
const once = <M extends T.Material>(m: M, key: string, change: (s: Shader) => void): M => {
  m.onBeforeCompile = change;
  m.customProgramCacheKey = () => key;
  return airy(m);
};

/** Boards that have stood out in all weathers: silvered on top, black where water runs, green near the ground. */
export function timber(s: Scans, color: string): T.Material {
  return once(new T.MeshStandardMaterial({ map: s.plank, normalMap: s.plankN, color, roughness: 0.9, normalScale: new T.Vector2(1.5, 1.5), envMapIntensity: 0.9 }), "timber", (shader) => {
    placed(shader);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <map_fragment>", `#include <map_fragment>
        float broad = n3(vAt * .22), runs = n3(vec3(vAt.x * 2.6, vAt.y * .16, vAt.z * 2.6)), foot = 1. - smoothstep(0., 2.6, vAt.y + 30. - broad * 2.);
        diffuseColor.rgb *= .62 + broad * .6 + runs * .45;
        // Every board has weathered in its own way: some gone silver, some still brown. Long splits follow the grain.
        float own = n3(vec3(vMapUv.x * 2.3, vMapUv.y * .12, 5.));
        diffuseColor.rgb = mix(diffuseColor.rgb * vec3(.86,.68,.5), vec3(dot(diffuseColor.rgb, vec3(.33))) * vec3(1.16,1.13,1.06), smoothstep(.3, .65, own));
        float along = n3(vec3(vMapUv.x * 46., vMapUv.y * 1.5, 2.)), close = 1. - smoothstep(18., 60., length(vViewPosition));
        diffuseColor.rgb *= 1. - .72 * close * smoothstep(.76, .84, along);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.72,.95,.55), foot * .75);
        float wet = smoothstep(.62, .85, runs) * .5 + foot * .3;
        diffuseColor.rgb *= 1. - wet * .45;`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = roughness * (1. - wet * .45) * (.86 + runs * .2);");
  });
}

/** Forged iron: bare and dull-bright on the edges people touch, flaking to rust in patches. */
export function iron(s: Pick<Scans, "rust">): T.Material {
  return once(new T.MeshStandardMaterial({ map: s.rust, metalness: 1, roughness: 0.5, envMapIntensity: 1.1 }), "iron", (shader) => {
    placed(shader);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <map_fragment>", `vec3 seen = texture2D(map, vMapUv + vAt.xz * .13).rgb;
        // Where the scan is pale the metal is bare; where it is orange it has rusted.
        float rusty = smoothstep(.12, .5, (seen.r - seen.b) * 1.25) * smoothstep(.25, .6, n3(vAt * .7) + .12);
        float pits = n3(vAt * 9.);
        diffuseColor.rgb = mix(vec3(.21,.20,.195) * (.7 + pits * .5), vec3(.16,.062,.024) * (.6 + pits * .9), rusty);`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(.36 + pits * .22, .94, rusty);")
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = 1. - rusty * .92;");
  });
}

/** Bronze that has hung over a lake: warm where hands and wind keep it clean, green in the hollows. */
export function bronze(): T.Material {
  return once(new T.MeshStandardMaterial({ color: "#a8743a", metalness: 1, roughness: 0.36, envMapIntensity: 1.25 }), "bronze", (shader) => {
    placed(shader);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <map_fragment>", `float green = smoothstep(.52, .78, fbm(vAt * 1.9) + n3(vec3(vAt.x * 3., vAt.y * .5, vAt.z * 3.)) * .22); float worn = n3(vAt * 7.);
        diffuseColor.rgb = mix(diffuseColor.rgb * (.65 + worn * .55), vec3(.10,.22,.17) * (.7 + worn * .6), green * .8);`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(roughness * (.7 + worn * .7), .92, green);")
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = 1. - green * .85;");
  });
}

/**
 * Cut stone, with parallax occlusion mapping: each line of sight is followed down into the scanned
 * relief, so joints and chips hide what is behind them and cast shadow on themselves.
 */
export function stone(s: Pick<Scans, "block" | "blockN" | "blockRH">, small: boolean, color = "#cfc6b6"): T.Material {
  return once(new T.MeshStandardMaterial({ map: s.block, normalMap: s.blockN, color, roughness: 0.9, normalScale: new T.Vector2(1.3, 1.3), envMapIntensity: 0.9 }), `stone${small}`, (shader) => {
    placed(shader);
    shader.uniforms.relief = { value: s.blockRH };
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform sampler2D relief;")
      .replace("void main() {", `${small ? "" : `
        float hollow(vec2 p, vec2 a, vec2 b){ return 1. - textureGrad(relief, p, a, b).g; }
        /** Where the line of sight meets the relief, and how much light reaches it there. */
        vec3 sink(vec2 uv, vec3 toEye, vec3 toSun, vec3 n){
          vec2 a = dFdx(uv), b = dFdy(uv);
          float near = 1. - smoothstep(16., 34., length(toEye)); if (near <= 0.) return vec3(uv, 1.);
          vec3 px = dFdx(-toEye), py = dFdy(-toEye), r1 = cross(py, n), r2 = cross(n, px); float det = dot(px, r1);
          vec3 gu = (r1 * a.x + r2 * b.x) / det, gv = (r1 * a.y + r2 * b.y) / det;
          const float DEEP = .055; vec3 v = normalize(toEye);
          vec2 slide = -vec2(dot(v, gu), dot(v, gv)) / max(dot(v, n), .22) * DEEP * near;
          float was = 0., k = 0., h = hollow(uv, a, b), last = h;
          for (int i = 0; i < 18; i++) { if (k >= h) break; was = k; last = h; k += 1. / 18.; h = hollow(uv + slide * k, a, b); }
          float over = k - h, under = last - was; k = mix(was, k, clamp(under / max(over + under, .0001), 0., 1.));
          vec2 at = uv + slide * k;
          vec2 up = vec2(dot(toSun, gu), dot(toSun, gv)) / max(dot(toSun, n), .25) * DEEP; float lit = 1.;
          for (int i = 1; i < 6; i++) { float q = float(i) / 6.; lit = min(lit, 1. - clamp((k * (1. - q) - hollow(at + up * k * q, a, b)) * 5., 0., .75)); }
          return vec3(at, mix(1., lit, near)); }`}
        void main() {`)
      .replace("#include <map_fragment>", `${small ? "vec3 sunk = vec3(vMapUv, 1.);" : "vec3 sunk = sink(vMapUv, vViewPosition, normalize((viewMatrix * vec4(airFrom, 0.)).xyz), normalize(vNormal));"}
        diffuseColor *= texture2D(map, sunk.xy); vec2 rh = texture2D(relief, sunk.xy).rg;
        float broad = fbm(vAt * .35), runs = n3(vec3(vAt.x * 1.7, vAt.y * .14, vAt.z * 1.7));
        diffuseColor.rgb *= (.5 + broad * .8) * (.7 + runs * .5) * mix(.45, 1., smoothstep(.05, .45, rh.g)) * sunk.z;
        // Moss gets a hold in the joints first.
        float moss = smoothstep(.55, .72, fbm(vAt * 1.1 + 7.) + (1. - rh.g) * .3) * .75;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(.35,.5,.15))) * vec3(1.,.99,.94), .35);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.022,.030,.010), vec3(.052,.056,.018), n3(vAt * 5.)) * (.5 + rh.g * 1.1), moss);`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = clamp(rh.r * .5 + .5 + moss * .2, .72, 1.);")
      .replace("#include <normal_fragment_maps>", T.ShaderChunk.normal_fragment_maps.replaceAll("vNormalMapUv", "sunk.xy"));
  });
}
