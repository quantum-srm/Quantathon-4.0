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
  private pass: Record<"shade" | "mist" | "blur" | "down" | "up" | "final", T.ShaderMaterial>;
  /** The picture smeared along its own movement, and how far each moving thing went since the last one. */
  private moved: T.WebGLRenderTarget;
  private going: T.WebGLRenderTarget;
  private pace: T.ShaderMaterial;
  private was = { view: new T.Matrix4(), eye: new T.Vector3(1e9, 0, 0), swift: new T.Matrix4(), at: 0 };

  constructor(private renderer: T.WebGLRenderer, private contact: boolean, samples: number) {
    this.scene = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples });
    if (contact) this.scene.depthTexture = new T.DepthTexture(4, 4, T.UnsignedIntType);
    this.shade = new T.WebGLRenderTarget(4, 4, { depthBuffer: false });
    this.mist = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, depthBuffer: false });
    this.moved = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, depthBuffer: false });
    this.going = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, depthBuffer: false, minFilter: T.NearestFilter, magFilter: T.NearestFilter });
    this.pace = new T.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      side: T.DoubleSide,
      uniforms: { now: { value: new T.Matrix4() }, before: { value: new T.Matrix4() }, back: { value: new T.Matrix4() }, depth: { value: this.scene.depthTexture } },
      vertexShader: `uniform mat4 now, before, back; varying vec4 a, b;
        void main(){ vec4 p = vec4(position, 1.);
          #ifdef USE_INSTANCING
          p = instanceMatrix * p;
          #endif
          p = modelMatrix * p; a = now * p; b = before * back * p; gl_Position = a; }`,
      fragmentShader: `varying vec4 a, b; uniform highp sampler2D depth;
        void main(){ vec3 q = a.xyz / a.w * .5 + .5; if (q.z > textureLod(depth, q.xy, 0.).x + .0004) discard; gl_FragColor = vec4(a.xy / a.w - b.xy / b.w, 0., 1.); }`,
    });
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
        { depth: this.scene.depthTexture, blocked: null, toWorld: new T.Matrix4(), toLight: new T.Matrix4(), close: null, toClose: new T.Matrix4(), closer: 0, isle: new T.Vector4(), eye: new T.Vector3(), seed: 0 },
        `uniform highp sampler2D depth; uniform highp sampler2DShadow blocked, close; uniform float closer; uniform vec4 isle; uniform mat4 toWorld, toLight, toClose; uniform vec3 eye; uniform float seed; ${NOISE}${DAY}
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
            // Mist that settles in the bowl of the stadium, and spills over the edge of the cliffs.
            if (isle.w > 0. && p.y < isle.y + 14.) { vec3 q = p - isle.xyz; float out2 = length(q.xz);
              if (q.y > -16. && q.y < 22. && out2 < 130.) thick += isle.w * airThick.y * .036 * smoothstep(130., 60., out2) * exp(-abs(q.y) / (q.y > 0. ? 4.2 : 7.)) * smoothstep(.34, .72, n3(p * vec3(.05,.13,.05) + vec3(time * .07, 0., time * .03))); }
            if (thick < .00002) continue;
            vec3 s = (toLight * vec4(p, 1.)).xyz;
            float lit = s.x > 0. && s.x < 1. && s.y > 0. && s.y < 1. && s.z < 1. ? texture(blocked, vec3(s.xy, s.z - .002)) : 1.;
            if (closer > .5) { vec3 c = (toClose * vec4(p, 1.)).xyz; vec3 e = abs(c - .5); if (max(e.x, max(e.y, e.z)) < .49) lit = texture(close, vec3(c.xy, c.z - .001)); }
            float kept = exp(-thick * step);
            got += clear * (1. - kept) * (sun * lit + sky);
            clear *= kept;
          }
          gl_FragColor = vec4(got, clear);
        }`,
      ),
      // Along the way each point has come since the last picture: the camera's own movement, or that of a thing that flies.
      blur: make(
        { map: this.scene.texture, depth: this.scene.depthTexture, going: this.going.texture, back: new T.Matrix4(), much: 1, movers: 0, px: new T.Vector2() },
        `uniform sampler2D map, going; uniform highp sampler2D depth; uniform mat4 back; uniform float much, movers; uniform vec2 px;
        void main(){
          vec3 here = vec3(at, textureLod(depth, at, 0.).x) * 2. - 1.;
          vec4 q = back * vec4(here, 1.); vec2 v = here.xy - q.xy / q.w;
          if (movers > .5) { float best = 0.; for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) { vec4 g = texture2D(going, at + vec2(x, y) * px * 2.5); if (g.a > .5 && dot(g.xy, g.xy) >= best) { best = dot(g.xy, g.xy); v = g.xy; } } }
          v *= much * .5; float run = length(v); v *= min(1., .018 / max(run, .00001));
          vec3 c = texture2D(map, at).rgb;
          if (run > .0008) { float turn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5;
            for (int i = 0; i < 9; i++) c += min(texture2D(map, at + v * ((float(i) + .5 + turn) / 9. - .5)).rgb, vec3(12.)); c /= 10.; }
          gl_FragColor = vec4(c, 1.); }`,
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
        { map: this.scene.texture, shade: this.shade.texture, glow: this.glow[0].texture, mist: this.mist.texture, misty: 0, contact: contact ? 1 : 0, heat: Array.from({ length: 4 }, () => new T.Vector4()), depth: this.scene.depthTexture, exposure: 1, px: new T.Vector2(), seed: 0, dark: 0, bloom: 0.5 },
        `${NOISE}uniform float time; uniform vec4 heat[4]; uniform highp sampler2D depth; uniform sampler2D map, shade, glow, mist; uniform float misty, contact, exposure, seed, dark, bloom; uniform vec2 px;
        vec3 curve(vec3 v){
          v = mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777) * v;
          vec3 a = v * (v + .0245786) - .000090537, b = v * (.983729 * v + .4329510) + .238081; v = a / b;
          return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602) * v, 0., 1.);
        }
        void main(){
          // Hot air over a fire bends what is seen through it. Each: where on the picture, how big, how far in depth.
          vec2 bend = vec2(0.);
          for (int i = 0; i < 4; i++) { vec4 h = heat[i]; if (h.z <= 0.) continue; vec2 q = (at - h.xy) / vec2(h.z * .55, h.z * 2.4); float in1 = smoothstep(1., .2, abs(q.x)) * smoothstep(-.05, .12, q.y) * smoothstep(1., .25, q.y);
            if (in1 > 0. && textureLod(depth, at, 0.).x > h.w) { vec3 s = vec3((at - h.xy) / h.z * vec2(5., 3.) - vec2(0., time * 2.6), float(i)); bend += (vec2(n3(s), n3(s + 7.)) - .5) * in1 * h.z * .13; } }
          vec3 c = texture2D(map, at + bend).rgb;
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
    if (this.contact) {
      this.moved.setSize(w, h);
      this.going.setSize(Math.ceil(w / 4), Math.ceil(h / 4));
    }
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

  render(scene: T.Scene, camera: T.PerspectiveCamera, look: { exposure: number; reach: number; dark: number; bloom: number; sun: T.DirectionalLight; near?: T.DirectionalLight; /** Where mist gathers, and how much. */ isle?: T.Vector4; swift?: T.Object3D | null; /** Tops of fires, in the world. */ fires?: T.Vector3[] }) {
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
      const close = look.near?.shadow.map?.depthTexture;
      u.close.value = close ?? blocked;
      u.closer.value = close ? 1 : 0;
      if (close) u.toClose.value.copy(look.near!.shadow.matrix);
      if (look.isle) u.isle.value.copy(look.isle);
      else u.isle.value.w = 0;
      u.eye.value.setFromMatrixPosition(camera.matrixWorld);
      u.seed.value = pass.final.uniforms.seed.value;
      this.run("mist", this.mist);
    }
    pass.final.uniforms.misty.value = misty ? 1 : 0;
    let from = this.contact ? this.smear(camera, look.swift ?? null) : this.scene;
    pass.final.uniforms.map.value = from.texture;
    this.warm(camera, look.fires ?? []);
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

  /** Smear the picture along its movement, if there is enough of it to see. */
  private smear(camera: T.PerspectiveCamera, swift: T.Object3D | null): T.WebGLRenderTarget {
    const { was, pass, renderer } = this;
    const now = performance.now();
    const view = new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    const eye = new T.Vector3().setFromMatrixPosition(camera.matrixWorld);
    const dt = (now - was.at) / 1000;
    const jumped = eye.distanceTo(was.eye) > 6 || dt > 0.12 || dt <= 0;
    const u = pass.blur.uniforms;
    // As a film camera would, whatever the screen's own pace: the shutter is open for a forty-eighth of a second.
    u.much.value = Math.min(2, 1 / 48 / Math.max(dt, 0.004)) * 1.4;
    u.back.value.copy(was.view).multiply(new T.Matrix4().copy(view).invert());
    const corner = (x: number, y: number) => { const p = new T.Vector4(x, y, 0.98, 1).applyMatrix4(u.back.value); return Math.hypot(p.x / p.w - x, p.y / p.w - y); };
    const stirred = Math.max(corner(0, 0), corner(0.8, 0.8), corner(-0.8, -0.8)) * u.much.value > 0.002;
    const flies = swift !== null && swift.visible;
    let out = this.scene;
    if (!jumped && (stirred || flies)) {
      if (flies) {
        swift.updateMatrixWorld();
        const p = this.pace.uniforms;
        p.now.value.copy(view);
        p.before.value.copy(was.view);
        p.back.value.copy(was.swift).multiply(new T.Matrix4().copy(swift.matrixWorld).invert());
        // Drawn alone: the thing is lent to an empty stage for a moment.
        const [home, place] = [swift.parent, swift.matrixWorld.clone()];
        const kept = new Map<T.Mesh, T.Material | T.Material[]>();
        swift.traverse((o) => { if (o instanceof T.Mesh) { kept.set(o, o.material); o.material = this.pace; } });
        const alone = new T.Scene();
        alone.matrixWorldAutoUpdate = false;
        alone.children.push(swift);
        renderer.setRenderTarget(this.going);
        const colour = renderer.getClearColor(new T.Color());
        const alpha = renderer.getClearAlpha();
        renderer.setClearColor(0, 0);
        renderer.clear();
        renderer.render(alone, camera);
        renderer.setClearColor(colour, alpha);
        for (const [o, m] of kept) o.material = m;
        swift.parent = home;
        swift.matrixWorld.copy(place);
      }
      u.movers.value = flies ? 1 : 0;
      u.px.value.set(1 / this.going.width, 1 / this.going.height);
      this.run("blur", this.moved);
      out = this.moved;
    }
    was.view.copy(view);
    was.eye.copy(eye);
    was.at = now;
    if (swift) was.swift.copy(swift.matrixWorld);
    return out;
  }

  /** The four fires that look largest from here shimmer. */
  private warm(camera: T.PerspectiveCamera, fires: T.Vector3[]) {
    const heat = this.pass.final.uniforms.heat.value as T.Vector4[];
    const seen = this.contact
      ? fires.map((f) => { const far = -f.clone().applyMatrix4(camera.matrixWorldInverse).z; const p = f.clone().project(camera); return { p, far }; }).filter(({ far }) => far > 1).sort((a, b) => a.far - b.far)
      : [];
    heat.forEach((h, i) => {
      const s = seen[i];
      if (s) h.set(s.p.x / 2 + 0.5, s.p.y / 2 + 0.5, 1.1 / (s.far * 2 * Math.tan((camera.fov * Math.PI) / 360)), s.p.z / 2 + 0.5);
      else h.set(0, 0, 0, 0);
    });
  }

  dispose() {
    this.pace.dispose();
    for (const t of [this.moved, this.going, this.scene, this.shade, this.mist, ...this.glow]) t.dispose();
    this.scene.depthTexture?.dispose();
    for (const p of Object.values(this.pass)) p.dispose();
    this.quad.geometry.dispose();
  }
}
