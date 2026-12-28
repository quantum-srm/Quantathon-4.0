import * as T from "three";
import { DAY, WATER, day } from "./day";
import { NOISE } from "./noise";

/**
 * What happens between the scene and the screen: contact shadows worked out from depth, sunlight and
 * mist followed through the air, a soft glow around lights, then the tone curve, a vignette and a little grain.
 */
const VERTEX = "varying vec2 at; void main(){ at = uv; gl_Position = vec4(position.xy, 0., 1.); }";

export class Film {
  private scene: T.WebGLRenderTarget;
  private shade: T.WebGLRenderTarget;
  private mist: T.WebGLRenderTarget;
  private glow: T.WebGLRenderTarget[];
  private quad = new T.Mesh(new T.PlaneGeometry(2, 2));
  private stage = new T.Scene();
  private flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private pass: Record<"shade" | "mist" | "down" | "up" | "final", T.ShaderMaterial>;

  constructor(private renderer: T.WebGLRenderer, private contact: boolean, samples: number) {
    this.scene = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples });
    if (contact) this.scene.depthTexture = new T.DepthTexture(4, 4, T.UnsignedIntType);
    this.shade = new T.WebGLRenderTarget(4, 4, { depthBuffer: false });
    this.mist = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, depthBuffer: false });
    this.glow = Array.from({ length: contact ? 6 : 5 }, () => new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, depthBuffer: false }));
    const make = (uniforms: Record<string, unknown>, fragmentShader: string, blend = false) =>
      new T.ShaderMaterial({
        uniforms: { ...day, ...Object.fromEntries(Object.entries(uniforms).map(([k, value]) => [k, { value }])) },
        vertexShader: VERTEX,
        fragmentShader: `varying vec2 at; ${fragmentShader}`,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
        ...(blend ? { blending: T.AdditiveBlending, transparent: true } : {}),
      });
    this.pass = {
      shade: make(
        { depth: this.scene.depthTexture, unproject: new T.Matrix4(), project: new T.Matrix4(), size: new T.Vector2(), reach: 1 },
        `uniform highp sampler2D depth; uniform mat4 unproject, project; uniform vec2 size; uniform float reach;
        vec3 spot(vec2 p){ vec4 v = unproject * vec4(vec3(p, textureLod(depth, p, 0.).x) * 2. - 1., 1.); return v.xyz / v.w; }
        void main(){
          vec3 o = spot(at);
          if (o.z < -400.) { gl_FragColor = vec4(1.); return; }
          vec2 px = 1. / size;
          vec3 r = spot(at + vec2(px.x, 0.)), l = spot(at - vec2(px.x, 0.)), u = spot(at + vec2(0., px.y)), d = spot(at - vec2(0., px.y));
          vec3 dx = abs(r.z - o.z) < abs(l.z - o.z) ? r - o : o - l;
          vec3 dy = abs(u.z - o.z) < abs(d.z - o.z) ? u - o : o - d;
          vec3 n = normalize(cross(dx, dy));
          float turn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) * 6.2832;
          float wide = reach * (1. + max(0., -o.z - 40.) * .012);
          float hid = 0.;
          for (int i = 0; i < 14; i++) {
            float t = (float(i) + .5) / 14.; float a = turn + float(i) * 2.39996;
            vec4 clip = project * vec4(o + vec3(cos(a), sin(a), 0.) * wide * sqrt(t), 1.);
            vec3 q = spot(clip.xy / clip.w * .5 + .5) - o;
            float len = length(q);
            hid += max(0., dot(n, q / max(len, .0001)) - .12) * smoothstep(wide * 1.6, wide * .3, len);
          }
          gl_FragColor = vec4(vec3(pow(clamp(1. - hid / 14. * 2.6, 0., 1.), 1.35)), 1.);
        }`,
      ),
      // Walk along each line of sight, and at every step ask how thick the mist is and whether the sun gets there.
      mist: make(
        { depth: this.scene.depthTexture, blocked: null, toWorld: new T.Matrix4(), toLight: new T.Matrix4(), eye: new T.Vector3(), seed: 0 },
        `uniform highp sampler2D depth; uniform highp sampler2DShadow blocked; uniform mat4 toWorld, toLight; uniform vec3 eye; uniform float seed; ${NOISE}${DAY}
        void main(){
          vec4 w = toWorld * vec4(vec3(at, textureLod(depth, at, 0.).x) * 2. - 1., 1.);
          vec3 ray = w.xyz / w.w - eye; float far = length(ray); vec3 v = ray / far; far = min(far, 520.);
          float turn = fract(52.9829189 * fract(dot(gl_FragCoord.xy + seed * 61., vec2(.06711056, .00583715))));
          float toward = max(dot(v, airSun), 0.), along = max(dot(v, airFrom), 0.);
          vec3 sun = airKey * (.07 + .5 * pow(along, 3.)), sky = airFill * .22 + airGlow * (.05 + .32 * pow(toward, 6.)) + airHaze * .35;
          vec3 got = vec3(0.); float clear = 1., was = 0.;
          for (int i = 0; i < 22; i++) {
            float q = (float(i) + turn) / 22., t = far * q * sqrt(q), step = t - was; was = t;
            vec3 p = eye + v * t; float up = max(0., p.y - (${WATER}.));
            float wisp = 0.;
            if (up < 34.) wisp = exp(-up / 8.) * smoothstep(.36, .74, n3(p * vec3(.022,.07,.022) + vec3(time * .05, 0., time * .02)) * .62 + n3(p * vec3(.075,.16,.075) - vec3(0., time * .05, time * .07)) * .38);
            float thick = airThick.x * .00034 * exp(-up / 90.) + airThick.y * .026 * wisp;
            if (thick < .00002) continue;
            vec3 s = (toLight * vec4(p, 1.)).xyz;
            float lit = s.x > 0. && s.x < 1. && s.y > 0. && s.y < 1. && s.z < 1. ? texture(blocked, vec3(s.xy, s.z - .002)) : 1.;
            float kept = exp(-thick * step);
            got += clear * (1. - kept) * (sun * lit + sky);
            clear *= kept;
          }
          gl_FragColor = vec4(got, clear);
        }`,
      ),
      down: make(
        { map: null, px: new T.Vector2(), first: 0 },
        `uniform sampler2D map; uniform vec2 px; uniform float first;
        vec3 get(vec2 p){ vec3 c = min(texture2D(map, p).rgb, vec3(24.)); if (first > .5) { float b = max(c.r, max(c.g, c.b)); c *= smoothstep(.55, 1.7, b); } return c; }
        void main(){ gl_FragColor = vec4((get(at) * 4. + get(at + px) + get(at - px) + get(at + vec2(px.x, -px.y)) + get(at - vec2(px.x, -px.y))) / 8., 1.); }`,
      ),
      up: make(
        { map: null, px: new T.Vector2(), much: 1 },
        `uniform sampler2D map; uniform vec2 px; uniform float much;
        void main(){ vec3 c = vec3(0.);
          for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) c += texture2D(map, at + vec2(x, y) * px).rgb * (x == 0 ? 2. : 1.) * (y == 0 ? 2. : 1.);
          gl_FragColor = vec4(c / 16. * much, 1.); }`,
        true,
      ),
      final: make(
        { map: this.scene.texture, shade: this.shade.texture, glow: this.glow[0].texture, mist: this.mist.texture, misty: 0, contact: contact ? 1 : 0, exposure: 1, px: new T.Vector2(), seed: 0, dark: 0, bloom: 0.5 },
        `uniform sampler2D map, shade, glow, mist; uniform float misty, contact, exposure, seed, dark, bloom; uniform vec2 px;
        vec3 curve(vec3 v){
          v = mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777) * v;
          vec3 a = v * (v + .0245786) - .000090537, b = v * (.983729 * v + .4329510) + .238081; v = a / b;
          return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602) * v, 0., 1.);
        }
        void main(){
          vec3 c = texture2D(map, at).rgb;
          if (contact > .5) {
            float s = 0.; for (int x = -2; x < 2; x++) for (int y = -2; y < 2; y++) s += texture2D(shade, at + (vec2(x, y) + .5) * px).r;
            s /= 16.;
            // Lamps and glass make their own light, so they take no shadow.
            c *= mix(s, 1., smoothstep(.7, 2., max(c.r, c.g)));
          }
          if (misty > .5) {
            vec4 m = vec4(0.); for (int x = -2; x < 2; x++) for (int y = -2; y < 2; y++) m += texture2D(mist, at + (vec2(x, y) + .5) * px);
            m /= 16.; c = c * m.a + m.rgb;
          }
          c += texture2D(glow, at).rgb * bloom;
          c = curve(c * exposure);
          c = mix(c * 12.92, 1.055 * pow(max(c, vec3(.0031308)), vec3(1. / 2.4)) - .055, step(.0031308, c));
          vec2 q = at - .5; c *= 1. - dot(q, q) * .62;
          c += (fract(sin(dot(at + seed, vec2(12.9898, 78.233))) * 43758.5453) - .5) * .018;
          gl_FragColor = vec4(c * (1. - dark), 1.);
        }`,
      ),
    };
    this.quad.frustumCulled = false;
    this.stage.add(this.quad);
  }

  resize(w: number, h: number) {
    this.scene.setSize(w, h);
    this.shade.setSize(Math.ceil(w / 2), Math.ceil(h / 2));
    this.mist.setSize(this.shade.width, this.shade.height);
    let [x, y] = [w, h];
    for (const g of this.glow) {
      x = Math.max(2, Math.ceil(x / 2));
      y = Math.max(2, Math.ceil(y / 2));
      g.setSize(x, y);
    }
  }

  private run(name: keyof Film["pass"], to: T.WebGLRenderTarget | null) {
    this.quad.material = this.pass[name];
    this.renderer.setRenderTarget(to);
    this.renderer.render(this.stage, this.flat);
  }

  /** Compile every material for this film's own target, without blocking where the browser can do that. `part` limits it to one thing in the scene. */
  prepare(scene: T.Scene, camera: T.Camera, part?: T.Object3D): Promise<unknown> {
    this.renderer.setRenderTarget(this.scene);
    const done = part ? this.renderer.compileAsync(part, camera, scene) : this.renderer.compileAsync(scene, camera);
    this.renderer.setRenderTarget(null);
    return done;
  }

  render(scene: T.Scene, camera: T.PerspectiveCamera, look: { exposure: number; reach: number; dark: number; bloom: number; sun: T.DirectionalLight }) {
    const { renderer, pass } = this;
    renderer.setRenderTarget(this.scene);
    renderer.clear();
    renderer.render(scene, camera);
    const auto = renderer.autoClear;
    renderer.autoClear = false;
    if (this.contact) {
      const u = pass.shade.uniforms;
      u.unproject.value.copy(camera.projectionMatrixInverse);
      u.project.value.copy(camera.projectionMatrix);
      u.size.value.set(this.shade.width, this.shade.height);
      u.reach.value = look.reach;
      this.run("shade", this.shade);
    }
    const blocked = look.sun.shadow.map?.depthTexture;
    const misty = this.contact && day.airThick.value.y > 0 && !!blocked;
    if (misty) {
      const u = pass.mist.uniforms;
      u.blocked.value = blocked;
      u.toWorld.value.copy(camera.matrixWorld).multiply(camera.projectionMatrixInverse);
      u.toLight.value.copy(look.sun.shadow.matrix);
      u.eye.value.setFromMatrixPosition(camera.matrixWorld);
      u.seed.value = pass.final.uniforms.seed.value;
      this.run("mist", this.mist);
    }
    pass.final.uniforms.misty.value = misty ? 1 : 0;
    let from = this.scene;
    this.glow.forEach((g, i) => {
      pass.down.uniforms.map.value = from.texture;
      pass.down.uniforms.px.value.set(1 / from.width, 1 / from.height);
      pass.down.uniforms.first.value = i ? 0 : 1;
      this.run("down", g);
      from = g;
    });
    for (let i = this.glow.length - 1; i > 0; i--) {
      pass.up.uniforms.map.value = this.glow[i].texture;
      pass.up.uniforms.px.value.set(1 / this.glow[i].width, 1 / this.glow[i].height);
      pass.up.uniforms.much.value = 0.72;
      this.run("up", this.glow[i - 1]);
    }
    const f = pass.final.uniforms;
    f.exposure.value = look.exposure;
    f.dark.value = look.dark;
    f.bloom.value = look.bloom;
    f.px.value.set(1 / this.shade.width, 1 / this.shade.height);
    f.seed.value = (f.seed.value + 0.137) % 1;
    this.run("final", null);
    renderer.autoClear = auto;
  }

  dispose() {
    for (const t of [this.scene, this.shade, this.mist, ...this.glow]) t.dispose();
    this.scene.depthTexture?.dispose();
    for (const p of Object.values(this.pass)) p.dispose();
    this.quad.geometry.dispose();
  }
}
