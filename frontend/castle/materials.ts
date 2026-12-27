import * as T from "three";
import { airy } from "./day";
import { NOISE } from "./noise";
import { quantumMaterials } from "./quantum";


/** Set for phones: the same stone without the costlier staining. */
let plain = false;

/**
 * Stains a surface by where it stands: broad patches, and rain streaks running down it. `courses` is
 * how many courses one tile of the texture holds: patches of wall then borrow a different part of the
 * tile, moved by whole courses, so the joints still meet and the repeat does not show.
 */
function weathered<M extends T.MeshStandardMaterial>(material: M, amount: number, courses = 0): M {
  const simple = plain;
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vAt;")
      .replace("#include <fog_vertex>", "#include <fog_vertex>\nvAt = (modelMatrix * vec4(transformed, 1.)).xyz;");
    if (simple) {
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", `#include <common>\nvarying vec3 vAt;${NOISE}`)
        .replace("#include <map_fragment>", `#include <map_fragment>\ndiffuseColor.rgb *= mix(1., .62 + n3(vAt * .16) * .38 + n3(vec3((vAt.x + vAt.z) * 1.3, vAt.y * .1, (vAt.x - vAt.z) * 1.3)) * .32, ${amount.toFixed(2)});`);
      return;
    }
    const shift = courses ? `vec2(.37, ${(2 / courses).toFixed(4)})` : "vec2(.41, .27)";
    const swap = (chunk: string, map: string, uv: string) =>
      chunk.replace(`texture2D( ${map}, ${uv} )`, `mix(texture2D( ${map}, ${uv} ), texture2D( ${map}, ${uv} + ${shift} ), borrowed)`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vAt;${NOISE}`)
      .replace(
        "#include <map_fragment>",
        `float borrowed = smoothstep(.47, .53, n3(vAt * vec3(.42, .5, .42) + 9.));
        ${swap(T.ShaderChunk.map_fragment, "map", "vMapUv")}
        float patches = fbm(vAt * .11);
        float streak = fbm(vec3((vAt.x + vAt.z) * .9, vAt.y * .07, (vAt.x - vAt.z) * .9));
        diffuseColor.rgb *= mix(1., .5 + patches * .7 + smoothstep(.35, .7, streak) * .35, ${amount.toFixed(2)});`,
      )
      .replace("#include <normal_fragment_maps>", swap(T.ShaderChunk.normal_fragment_maps, "normalMap", "vNormalMapUv"));
  };
  material.customProgramCacheKey = () => `weathered${amount}/${courses}/${simple}`;
  return material;
}

/** Rock, textured from three sides so cliffs never smear. */
function rock(map: T.Texture): T.MeshStandardMaterial {
  const material = new T.MeshStandardMaterial({ color: "#8d8a88", roughness: 0.95 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.rockMap = { value: map };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vAt; varying vec3 vUp;")
      .replace("#include <fog_vertex>", "#include <fog_vertex>\nvAt = (modelMatrix * vec4(transformed, 1.)).xyz; vUp = normalize(mat3(modelMatrix) * objectNormal);");
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vAt; varying vec3 vUp; uniform sampler2D rockMap;${NOISE}
        vec3 broad(vec3 p, vec3 b){ return texture2D(rockMap, p.zy, 2.5).rgb*b.x + texture2D(rockMap, p.xz, 2.5).rgb*b.y + texture2D(rockMap, p.xy, 2.5).rgb*b.z; }
        // Broken buttresses: ridges that run mostly upright, crossed by the level breaks of the beds.
        float crag(vec3 p){ vec3 q = p + (n3(p * .21) - .5) * 4.; float s = 0., a = .5;
          for (int i = 0; i < 4; i++) { float n = 1. - abs(n3(q * vec3(.30,.10,.30)) * 2. - 1.); s += a * n * n; q = q.zyx * 2.1 + 3.7; a *= .52; }
          float b = p.y * .42 + p.x * .05 + n3(p * vec3(.12,.05,.12)) * 3.; b -= floor(b);
          return s + .22 * smoothstep(0., .8, b) * (1. - smoothstep(.9, 1., b)); }
        vec3 three(vec3 p, vec3 b){ return texture2D(rockMap, p.zy).rgb*b.x + texture2D(rockMap, p.xz).rgb*b.y + texture2D(rockMap, p.xy).rgb*b.z; }`,
      )
      .replace(
        "#include <map_fragment>",
        `vec3 side = pow(abs(normalize(vUp)), vec3(4.)); side /= side.x + side.y + side.z;
        vec3 stone3 = three(vAt * .085, side) * .6 + three(vAt * .31, side) * .5;
        float craggy = crag(vAt);
        float lumps = fbm(vAt * .22), fuzz = fbm(vAt * 2.3);
        // Beds of paler and darker stone, tilted, and pale rings of lichen.
        float bed = n3(vec3(vAt.x * .02, (vAt.y + vAt.x * .12 + lumps * 5.) * .55, vAt.z * .02));
        // The map is a warm brown; this cliff is grey, with a little rust where water runs.
        float grey = dot(stone3, vec3(.35,.45,.2));
        stone3 = mix(vec3(grey) * vec3(1.,1.02,1.06), stone3 * vec3(1.1,.95,.8), .25 + .5 * smoothstep(.55, .8, n3(vAt * vec3(.35,.05,.35))));
        stone3 *= (.62 + bed * .85) * (.38 + 1.0 * craggy);
        stone3 = mix(stone3, vec3(.34,.35,.27), smoothstep(.66, .8, n3(vAt * .9)) * smoothstep(.5, .7, lumps) * .5);
        // Moss on every ledge that holds water, thickest in the damp near the lake.
        float damp = 1. - smoothstep(-44., -14., vAt.y);
        float moss = smoothstep(.34, .62, vUp.y + (lumps - .5) * 1.1 + damp * .22) * smoothstep(.2, .55, fuzz + damp * .2);
        vec3 green = mix(vec3(.045,.07,.018), vec3(.15,.19,.045), fuzz * fuzz * 1.5);
        stone3 = mix(stone3, green * 1.7, moss * .85);
        stone3 *= 1. - .55 * (1. - smoothstep(.2, 2.6, vAt.y + 44. - lumps * 1.5));
        float grass = smoothstep(.72, .93, vUp.y + (lumps - .5) * .5);
        vec3 turf = vec3(.075,.095,.035) * (.6 + fbm(vAt * 1.7) * 1.1);
        diffuseColor.rgb *= mix(stone3, turf * 1.6, grass * .85);
        // The first snow lies on the hill behind, wherever it is flat enough to stay.
        float snow = smoothstep(9., 22., vAt.y + (lumps - .5) * 18.) * smoothstep(.5, .78, vUp.y + (fuzz - .5) * .3);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.72,.77,.84), snow);`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `// Read from blurred copies, and flatter with distance: finer relief than a pixel turns to noise.
        float near = 1. - smoothstep(20., 110., length(vViewPosition));
        float lift = dot(broad(vAt * .04, side), vec3(1.)) * 1.6 + dot(broad(vAt * .13, side), vec3(1.)) * .45 * near + craggy * 1.5 * (1. - grass * .8);
        vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition);
        vec3 r1 = cross(py, normal), r2 = cross(normal, px); float det = dot(px, r1);
        vec3 slope = sign(det) * (dFdx(lift) * r1 + dFdy(lift) * r2);
        normal = normalize(abs(det) * normal - slope * mix(.45, .8, near));`,
      );
  };
  return material;
}

/** Diamond leading over old, uneven glass. Drawn once and shared by every window. */
function leading(): T.Texture {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff";
  g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 8; y++)
    for (let x = 0; x < 8; x++) {
      const v = 150 + ((x * 53 + y * 97 + x * y * 31) % 105);
      g.fillStyle = `rgb(${v},${v - 6},${v - 16})`;
      g.save();
      g.translate(x * 32 + (y % 2) * 16, y * 32);
      g.rotate(Math.PI / 4);
      g.fillRect(-13, -13, 26, 26);
      g.restore();
    }
  g.strokeStyle = "#241a10";
  g.lineWidth = 4;
  for (let i = -8; i <= 16; i++) {
    g.beginPath();
    g.moveTo(i * 32, 0);
    g.lineTo(i * 32 + 256, 256);
    g.moveTo(i * 32, 0);
    g.lineTo(i * 32 - 256, 256);
    g.stroke();
  }
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}

/** A log fire, drawn on a card. Set `uniforms.time` to keep it burning. */
function fire(): T.ShaderMaterial {
  return new T.ShaderMaterial({
    uniforms: { time: { value: 0 } },
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    vertexShader: "varying vec2 at; void main(){ at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `varying vec2 at; uniform float time; ${NOISE}
      void main(){
        vec2 p = vec2((at.x - .5) * 2., at.y);
        float n = fbm(vec3(p.x * 2.6, p.y * 2.2 - time * 1.7, time * .55)) * 1.5 + fbm(vec3(p.x * 6., p.y * 5. - time * 3.1, 3.)) * .5;
        float body = n - p.y * 1.25 - p.x * p.x * (.7 + p.y * 1.5) + .12;
        float a = smoothstep(.12, .62, body) * smoothstep(0., .05, p.y);
        vec3 c = mix(vec3(1.5,.22,.02), vec3(6.,3.2,.8), smoothstep(.2, .8, body));
        gl_FragColor = vec4(c * a, a);
      }`,
  });
}

export type Materials = Record<string, T.Material>;

/** A woven carpet: a field of small lozenges inside three borders, in one house's colours. */
export function carpet(field: string, border: string, round: boolean): T.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = round ? 1024 : 704;
  const g = c.getContext("2d")!;
  const [w, h] = [c.width, c.height];
  const gold = "#b08a4a";
  const outline = (inset: number) => {
    g.beginPath();
    if (round) g.arc(w / 2, h / 2, w / 2 - inset, 0, 7);
    else g.rect(inset, inset, w - inset * 2, h - inset * 2);
  };
  for (const [inset, colour] of [[0, "#17100c"], [14, border], [30, gold], [36, border], [104, gold], [112, "#17100c"], [122, field]] as const) {
    outline(inset);
    g.fillStyle = colour;
    g.fill();
  }
  const motif = (x: number, y: number, s: number, a: string, b: string) => {
    g.save();
    g.translate(x, y);
    for (const [k, col] of [[1, a], [0.68, b], [0.36, a]] as const) {
      g.fillStyle = col;
      g.beginPath();
      for (let i = 0; i < 16; i++) {
        const r = s * k * (i % 2 ? 0.62 : 1);
        g.lineTo(Math.cos((i * Math.PI) / 8) * r, Math.sin((i * Math.PI) / 8) * r);
      }
      g.fill();
    }
    g.restore();
  };
  g.save();
  outline(122);
  g.clip();
  for (let y = 0, k = 0; y <= h; y += 44, k++) for (let x = (k % 2) * 32; x <= w; x += 64) motif(x, y, 15, border, gold);
  motif(w / 2, h / 2, h * 0.27, border, gold);
  motif(w / 2, h / 2, h * 0.17, field, border);
  g.restore();
  if (round) for (let i = 0; i < 40; i++) motif(w / 2 + Math.cos((i / 40) * 6.2832) * (w / 2 - 70), h / 2 + Math.sin((i / 40) * 6.2832) * (h / 2 - 70), 22, field, gold);
  else {
    for (let x = 70; x < w - 40; x += 68) for (const y of [70, h - 70]) motif(x, y, 22, field, gold);
    for (let y = 138; y < h - 100; y += 68) for (const x of [70, w - 70]) motif(x, y, 22, field, gold);
  }
  // Threads, and the wear of many feet.
  const d = g.getImageData(0, 0, w, h);
  for (let i = 0; i < d.data.length; i += 4) {
    const [x, y] = [(i / 4) % w, Math.floor(i / 4 / w)];
    const v = 0.82 + ((x + y) % 3 === 0 ? -0.12 : 0) + Math.sin(x * 0.013) * Math.sin(y * 0.017) * 0.08 + (((x * 7919 + y * 104729) % 97) / 97) * 0.14;
    for (let q = 0; q < 3; q++) d.data[i + q] *= v;
  }
  g.putImageData(d, 0, 0);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** The four houses' cloth colours, in track order. */
export const HOUSE_CLOTH = ["#a3182a", "#2a5cc8", "#1b8a58", "#d98a12"];

export async function makeMaterials(sharp: number, small = false): Promise<{ materials: Materials; textures: T.Texture[] }> {
  plain = small;
  const loader = new T.TextureLoader();
  const textures: T.Texture[] = [];
  const load = async (name: string, tile: number, colour: boolean) => {
    const t = await loader.loadAsync(`/castle/${name}.webp`);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.repeat.set(1 / tile, 1 / tile);
    t.anisotropy = sharp;
    if (colour) t.colorSpace = T.SRGBColorSpace;
    textures.push(t);
    return t;
  };
  const pair = async (name: string, tile: number) => {
    const [map, normalMap] = await Promise.all([load(name, tile, true), load(`${name}-n`, tile, false)]);
    return { map, normalMap };
  };
  const [blocks, floor, rubble, rough, slate, wood, door, velvet, parquet, damask, crag, pictures, parchment] = await Promise.all([
    pair("blocks", 2.6),
    pair("blocks", 4.4),
    pair("rubble", 2.4),
    pair("ashlar", 2.6),
    pair("slate", 3),
    pair("wood", 1.4),
    pair("door", 2.1),
    pair("velvet", 0.6),
    pair("parquet", 1.6),
    pair("damask", 0.9),
    load("rock", 1, true),
    loader.loadAsync("/castle/portraits.webp"),
    loader.loadAsync("/magic/parchment.webp"),
  ]);
  pictures.colorSpace = T.SRGBColorSpace;
  pictures.anisotropy = sharp;
  const lead = leading();
  lead.wrapS = lead.wrapT = T.RepeatWrapping;
  lead.repeat.set(0.62, 0.62);
  parchment.colorSpace = T.SRGBColorSpace;
  textures.push(pictures, lead, parchment);

  const std = (o: T.MeshStandardMaterialParameters) => new T.MeshStandardMaterial(o);
  const materials: Materials = {
    stone: weathered(std({ ...blocks, color: "#d8cdbd", roughness: 0.92, normalScale: new T.Vector2(1.2, 1.2) }), 0.85, 5),
    trim: weathered(std({ ...blocks, color: "#f0e4d0", roughness: 0.85, normalScale: new T.Vector2(0.6, 0.6) }), 0.5, 5),
    rubble: weathered(std({ ...rubble, color: "#c9d0c2", roughness: 0.8, normalScale: new T.Vector2(1.4, 1.4) }), 0.6),
    plaster: weathered(std({ ...rough, color: "#e0b070", roughness: 0.95 }), 0.4),
    slate: weathered(std({ ...slate, color: "#aebccb", roughness: 0.6, side: T.DoubleSide }), 0.55),
    floor: std({ ...floor, color: "#a89c8e", roughness: 0.42, normalScale: new T.Vector2(0.8, 0.8) }),
    parquet: std({ ...parquet, color: "#9a6b42", roughness: 0.4 }),
    wood: std({ ...wood, color: "#8f6a4c", roughness: 0.5 }),
    door: std({ ...door, color: "#b98d62", roughness: 0.65, normalScale: new T.Vector2(1.5, 1.5) }),
    iron: std({ color: "#2a2826", metalness: 0.8, roughness: 0.5 }),
    lead: std({ color: "#59626c", metalness: 0.45, roughness: 0.5 }),
    gilt: std({ color: "#c08a3a", metalness: 0.85, roughness: 0.38 }),
    pictures: std({ map: pictures, roughness: 0.5 }),
    rock: rock(crag),
    glass: new T.MeshBasicMaterial({ map: lead, vertexColors: true, color: new T.Color(3.4, 1.75, 0.62), side: T.DoubleSide }),
    night: new T.MeshBasicMaterial({ map: lead, vertexColors: true, color: new T.Color(0.22, 0.4, 0.95), side: T.DoubleSide }),
    deep: new T.MeshBasicMaterial({ map: lead, vertexColors: true, color: new T.Color(0.1, 0.85, 0.5), side: T.DoubleSide }),
    flame: new T.MeshBasicMaterial({ color: new T.Color(9, 4.4, 1.3) }),
    wax: std({ color: "#efe2c2", roughness: 0.6, emissive: "#ff9a3c", emissiveIntensity: 0.18 }),
    leather: std({ color: "#ffffff", vertexColors: true, roughness: 0.62, side: T.DoubleSide }),
    // Sheets make their own light, so words laid over them can always be read.
    parchment: new T.MeshBasicMaterial({ map: parchment, color: new T.Color(1.35, 1.15, 0.86) }),
    board: std({ ...wood, color: "#2b2926", roughness: 0.75 }),
    banner: std({ ...velvet, color: "#1b2c5c", emissive: "#16254f", emissiveIntensity: 0.25, roughness: 0.9 }),
    ticket: new T.MeshBasicMaterial({ map: parchment, color: new T.Color(1.5, 1.0, 0.3) }),
    dark: new T.MeshBasicMaterial({ color: "#030304" }),
    fire: fire(),
    ...quantumMaterials(),
    ...Object.fromEntries(HOUSE_CLOTH.map((color, i) => [`cloth${i}`, std({ ...velvet, color, emissive: color, emissiveIntensity: 0.1, roughness: 0.85, side: T.DoubleSide })])),
    ...Object.fromEntries(HOUSE_CLOTH.map((color, i) => [`paper${i}`, std({ ...damask, color, roughness: 0.75 })])),
  };
  for (const m of Object.values(materials)) if (m instanceof T.MeshStandardMaterial || m === materials.glass) airy(m);
  return { materials, textures };
}
