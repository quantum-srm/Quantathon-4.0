import * as T from "three";
import { airy } from "../day";
import { OVAL, height } from "../headland";
import { rest } from "../kit";
import { NOISE } from "../noise";
import type { Scans } from "./surfaces";

/** The island itself: its shape pushed up out of a flat sheet, and turf, moss, scree and bare rock laid on by how steep it is. */

/**
 * The colour of the grass at a point, shared by the ground and by every blade that grows from it, so
 * the two cannot be told apart where the blades thin out. `wild` is 0 on the oval and 1 in the rough.
 */
export const TURF_COLOUR = /* glsl */ `
float wildAt(vec2 p){ return smoothstep(.992, 1.012, length(p / vec2(${OVAL.x}., ${OVAL.z}.)) + (n3(vec3(p * .8, 2.)) - .5) * .012); }
vec3 turf(vec2 p, float wild){
  float broad = n3(vec3(p * .055, 4.)), patchy = n3(vec3(p * .33, 8.)), fine = n3(vec3(p * 1.7, 1.));
  // The mower goes up and comes back: leaves laid away from you shine, leaves laid towards you do not.
  float row = (p.x + p.y * .12) / 3.4;
  float laid = smoothstep(-.12, .12, sin(row * 3.14159)) * 2. - 1.;
  vec3 mown = mix(vec3(.088,.158,.030), vec3(.138,.190,.040), broad * .65 + patchy * .35) * (1. + laid * .085) * (.88 + fine * .24);
  vec3 rough = mix(vec3(.078,.152,.030), vec3(.172,.196,.056), smoothstep(.35, .85, patchy * .5 + broad * .6)) * (.75 + fine * .5);
  // Trodden bare by the gate and the notice, and worn thin along the edge where people walk.
  float feet = smoothstep(.52, .8, n3(vec3(p * .45, 5.)) + 1.05 * exp(-dot(p - vec2(2., 31.), p - vec2(2., 31.)) * .009) - .25 + .22 * smoothstep(.9, .97, length(p / vec2(${OVAL.x}., ${OVAL.z}.))) * (1. - wild));
  vec3 bare = mix(vec3(.105,.078,.048), vec3(.17,.135,.085), fine);
  return mix(mix(mown, rough, wild), bare, feet * .72);
}`;


/** How far the ground is drawn: enough for the crags at both ends. */
const SHEET = { x0: -170, x1: 156, z0: -112, z1: 92 };

export async function makeGround(map: T.Texture, scans: Scans, small: boolean): Promise<T.Mesh> {
  const cell = small ? 2 : 1.05;
  const [w, d] = [SHEET.x1 - SHEET.x0, SHEET.z1 - SHEET.z0];
  const g = new T.PlaneGeometry(w, d, Math.round(w / cell), Math.round(d / cell)).rotateX(-Math.PI / 2).translate((SHEET.x0 + SHEET.x1) / 2, 0, (SHEET.z0 + SHEET.z1) / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    if (i % 900 === 0) await rest();
    p.setY(i, height(p.getX(i), p.getZ(i)));
  }
  await rest();
  g.computeVertexNormals();
  await rest();
  // A sheet can only be pushed up. To undercut the cliffs, their faces are pushed sideways too, bed by bed.
  const n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const flat = Math.hypot(n.getX(i), n.getZ(i));
    if (flat < 0.45) continue;
    const y = p.getY(i);
    const out = (Math.sin(y * 1.15 + Math.sin(p.getX(i) * 0.11) * 2) * 0.5 + Math.sin(y * 2.7 + p.getZ(i) * 0.3) * 0.28) * (flat - 0.45) * 2.2;
    p.setX(i, p.getX(i) + (n.getX(i) / flat) * out);
    p.setZ(i, p.getZ(i) + (n.getZ(i) / flat) * out);
  }
  g.computeVertexNormals();
  await rest();
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.colorSpace = T.SRGBColorSpace;
  const material = new T.MeshStandardMaterial({ roughness: 1, envMapIntensity: 0.75 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { turfMap: { value: map }, cliffMap: { value: scans.cliff }, cliffN: { value: scans.cliffN } });
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vAt, vUp;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvAt = position; vUp = normal;");
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>\nvarying vec3 vAt, vUp; uniform sampler2D turfMap, cliffMap, cliffN;${NOISE}${TURF_COLOUR}
        vec3 three(sampler2D m, vec3 p, vec3 b){ return texture2D(m, p.zy).rgb * b.x + texture2D(m, p.xz).rgb * b.y + texture2D(m, p.xy).rgb * b.z; }
        float grey(vec3 c){ return dot(c, vec3(.35,.45,.2)); }`,
      )
      .replace(
        "#include <map_fragment>",
        `vec3 up = normalize(vUp);
        float wild = wildAt(vAt.xz), far = length(vViewPosition);
        float broad = fbm(vAt * .16), fine = n3(vAt * 2.1);
        // The slope decides: turf where it is level, scree and heather on the shoulders, rock where nothing can hold.
        float slope = 1. - up.y + (broad - .45) * .22;
        float bare = smoothstep(.16, .34, slope), ledge = smoothstep(.55, .8, up.y + (fine - .5) * .3) * bare;
        // Turf: two sizes of the same photograph, turned against each other, so no tile can be made out.
        vec3 c = vec3(0.);
        if (bare < 1.) {
          vec3 near3 = texture2D(turfMap, vAt.xz * .43).rgb, wide3 = texture2D(turfMap, vec2(vAt.z * .8 - vAt.x * .6, vAt.x * .8 + vAt.z * .6) * .117).rgb;
          float leafy = dot(near3, vec3(.3,.6,.1)) * .62 + dot(wide3, vec3(.3,.6,.1)) * .38;
          c = turf(vAt.xz, wild) * (.38 + leafy * 4.);
          float high = smoothstep(22., 44., vAt.y);
          c = mix(c, mix(vec3(.10,.085,.035), vec3(.13,.062,.05), broad) * (.5 + leafy * 3.4), high * .8);
          // The edge of the pitch, in chalk worn thin.
          float line = abs(length(vAt.xz / vec2(${OVAL.x}., ${OVAL.z}.)) - .965) * ${OVAL.z}.;
          float soft = max(.02, fwidth(line)); // Far off, a line thinner than a pixel only pales it.
          c = mix(c, vec3(.55,.55,.48), (1. - smoothstep(.07, .07 + soft, line)) * min(1., .15 / soft) * smoothstep(.2, .75, n3(vec3(vAt.xz * 1.9, 7.))) * .75);
          c *= mix(1., .74, wild);
        }
        vec3 rockN = vec3(0.); float rocky = 0.;
        if (bare > 0.) {
          vec3 b = pow(abs(up), vec3(4.)); b /= b.x + b.y + b.z;
          vec3 near3 = three(cliffMap, vAt * .34, b), wide3 = three(cliffMap, vAt * .072, b);
          rocky = grey(wide3) * .55 + grey(near3) * .45;
          // The scan is a warm brown. This is lake stone: grey, in tilted beds, rusty where water seeps.
          float bed = n3(vec3(vAt.x * .03, (vAt.y + vAt.x * .1 + broad * 4.) * .7, vAt.z * .03));
          float seep = smoothstep(.55, .8, n3(vAt * vec3(.4,.05,.4)));
          vec3 r = mix(vec3(rocky) * vec3(.98,1.,1.04), (wide3 * .5 + near3 * .5) * vec3(.95,.84,.72), .22 + seep * .5) * (.62 + bed * .85);
          r *= .34 + .62 * smoothstep(.1, .5, grey(wide3) * 1.4);
          float moss = smoothstep(.5, .75, up.y * .55 + broad * .65 + ledge * .3 - smoothstep(10., 45., vAt.y) * .12) * smoothstep(.25, .6, fine);
          r = mix(r, mix(vec3(.034,.046,.016), vec3(.078,.084,.028), fine), moss * .8);
          // Pale rings of lichen, and the first snow on the crags.
          r = mix(r, vec3(.34,.35,.27), smoothstep(.7, .82, n3(vAt * 1.1)) * .35 * (1. - moss));
          float snow = smoothstep(46., 62., vAt.y + (broad - .5) * 26.) * smoothstep(.45, .7, up.y + (fine - .5) * .2);
          r = mix(r, vec3(.70,.75,.82), snow);
          c = mix(c, r, bare);
          vec3 lean = (three(cliffN, vAt * .34, b) * 2. - 1.) * (1. - smoothstep(30., 90., far)) + (three(cliffN, vAt * .072, b) * 2. - 1.) * .9;
          rockN = (vec3(0., lean.y, lean.x) * b.x + vec3(lean.x, 0., -lean.y) * b.y + vec3(lean.x, lean.y, 0.) * b.z) * bare * (1. - snow * .7);
        }
        // Dark and shining where the lake has just been.
        float wet = 1. - smoothstep(.15, 1.5, vAt.y + (n3(vec3(vAt.xz * .7, 3.)) - .5) * 1.1);
        c *= 1. - wet * .62;
        c = mix(c, vec3(.03,.045,.018), smoothstep(.2, .7, wet) * .4 * fine);
        diffuseColor.rgb = c;`,
      )
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(mix(1., .82 - rocky * .2, bare), .2, wet);")
      .replace(
        "#include <normal_fragment_maps>",
        `normal = normalize(normal + mat3(viewMatrix) * mat3(turned) * rockN * 1.1);`,
      );
    // The island is turned as a whole: relief worked out in its own frame has to be turned with it.
    shader.vertexShader = shader.vertexShader.replace("varying vec3 vAt, vUp;", "varying vec3 vAt, vUp; flat varying mat3 turned;").replace("#include <begin_vertex>", "#include <begin_vertex>\nturned = mat3(modelMatrix);");
    shader.fragmentShader = shader.fragmentShader.replace("varying vec3 vAt, vUp;", "varying vec3 vAt, vUp; flat varying mat3 turned;");
  };
  material.customProgramCacheKey = () => "island";
  const mesh = new T.Mesh(g, airy(material));
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
