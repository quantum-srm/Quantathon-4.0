import * as T from "three";
import { Film } from "./film";
import { DOORS, DOOR, makeInside, type Inside } from "./inside";
import { rest } from "./kit";
import { makeMaterials, type Materials } from "./materials";
import { GATE, Lake, makeOutside, makeSky } from "./outside";
import { makeRoom, type Lamp, type Room } from "./rooms";

/**
 * Runs the castle: where the camera is for a given point in the scroll, which part of the castle is
 * drawn, which lamps are lit, and the walk through a house door and back.
 */

export type Frame = {
  /** How far along the way in the camera is now, 0 at the lake and 1 before the four doors. */
  way: number;
  /** Middle of each door and its height, in CSS pixels, or null while it is out of view. */
  doors: ({ x: number; y: number; tall: number } | null)[];
  /** The house whose room the camera is standing in, once it has arrived. */
  inRoom: number | null;
};

type Stop = { at: number; pos: number[]; look: number[]; fov: number; light: number; inside?: true };

/** The way in. Stops marked `inside` are in the gate's own frame. */
const WAY: Stop[] = [
  { at: 0, pos: [24, -30, 330], look: [24, 57, 0], fov: 42, light: 1.35 },
  { at: 0.12, pos: [10, -33, 232], look: [18, 28, 0], fov: 42, light: 1.35 },
  { at: 0.24, pos: [0, -27, 128], look: [4, 14, 0], fov: 44, light: 1.4 },
  { at: 0.34, pos: [34, -10, 84], look: [-4, 8, 4], fov: 46, light: 1.4 },
  { at: 0.42, pos: [45, 9, 46], look: [-10, 7, 8], fov: 48, light: 1.4 },
  { at: 0.49, pos: [30, 6.4, 22], look: [-15, 5, 9], fov: 50, light: 1.4 },
  { at: 0.55, pos: [21, 2.6, 11], look: [-17, 5, 10], fov: 52, light: 1.4 },
  { at: 0.65, pos: [2, 1.95, 10], look: [-17, 4.6, 10], fov: 54, light: 1.35 },
  { at: 0.72, pos: [0, 1.9, 7.5], look: [0, 3.6, -8], fov: 55, light: 1.2, inside: true },
  { at: 0.77, pos: [0, 1.9, -1.5], look: [0, 3.2, -18], fov: 56, light: 1.05, inside: true },
  { at: 0.85, pos: [0, 1.95, -15.5], look: [0, 6, -34], fov: 58, light: 1, inside: true },
  { at: 0.905, pos: [0, 2.1, -19.5], look: [0, 22, -37], fov: 62, light: 1, inside: true },
  { at: 0.95, pos: [0, 2.2, -20.4], look: [0, 15, -40], fov: 60, light: 1, inside: true },
  { at: 1, pos: [0, 2.3, -21], look: [0, 4.7, -46], fov: 57, light: 1.05, inside: true },
];

const WARM = "#ffbf82";
/** World positions while outside; the last two stay lit as you come in through the gate. */
const OUTSIDE: Lamp[] = [
  { at: [4, 4.6, 10], colour: "#ffa552", power: 80, reach: 22 },
  { at: [20, 4.6, 10], colour: "#ffa552", power: 80, reach: 22 },
  { at: [68, 7, 15], colour: "#ffa552", power: 240, reach: 40 },
  { at: [-59, -39.5, 65], colour: "#ffa552", power: 200, reach: 36 },
  { at: [-66, 4, 24], colour: "#ffa552", power: 160, reach: 34 },
  { at: [97, 5, 18], colour: "#ffa552", power: 160, reach: 36 },
  { at: [-10, 5, 10], colour: "#ffa552", power: 120, reach: 24 },
];
/** In the gate's frame. */
const INSIDE: Lamp[] = [
  { at: [0, 4.3, -13.5], colour: WARM, power: 46, reach: 15, flicker: true },
  { at: [-9.5, 5.5, -38.5], colour: WARM, power: 150, reach: 26, flicker: true },
  { at: [9.5, 5.5, -38.5], colour: WARM, power: 150, reach: 26, flicker: true },
  { at: [0, 12, -27], colour: WARM, power: 330, reach: 40 },
  { at: [0, 26, -33], colour: "#ffca98", power: 460, reach: 42 },
  { at: [0, 5, -42], colour: WARM, power: 70, reach: 16 },
  { at: [0, 4.3, -5.5], colour: WARM, power: 46, reach: 15, flicker: true },
];
const LAMPS = 8;

const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const between = (v: number, a: number, b: number) => ease(clamp((v - a) / (b - a)));

export type WorldOptions = { small: boolean; still: boolean; onFrame(frame: Frame): void };

export class CastleWorld {
  private scene = new T.Scene();
  private camera = new T.PerspectiveCamera(42, 1, 0.12, 3200);
  private film: Film;
  private materials!: Materials;
  private textures: T.Texture[] = [];
  private sky!: ReturnType<typeof makeSky>;
  private lake!: Lake;
  private out!: Awaited<ReturnType<typeof makeOutside>>;
  private inn!: Inside;
  private rooms: (Room | undefined)[] = [];
  private moonlight = new T.DirectionalLight("#bccdff", 5);
  private fill = new T.HemisphereLight("#5b7bb4", "#2a2620", 2.4);
  private lamps = Array.from({ length: LAMPS }, () => ({ light: new T.PointLight("#fff", 0, 10, 1.8), from: null as Lamp | null, to: null as Lamp | null, frame: "", swap: 1 }));
  private lit = "";
  private way!: { pos: T.CatmullRomCurve3; look: T.CatmullRomCurve3 };
  private target = 0;
  private now = 0;
  private house: number | null = null;
  private walk = 0;
  private shown: number | null = null;
  private hinted: number | null = null;
  private prepared = false;
  private ajar = [0, 0, 0, 0];
  private point = new T.Vector2();
  private lean = new T.Vector2();
  private running = 0;
  private last = 0;
  private time = 0;
  private size = { w: 1, h: 1, scale: 1 };
  private slow = 0;
  private quick = 0;
  private dead = false;
  private odd = false;
  private blink = 0;

  constructor(private renderer: T.WebGLRenderer, private o: WorldOptions) {
    renderer.toneMapping = T.NoToneMapping;
    renderer.outputColorSpace = T.LinearSRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    this.film = new Film(renderer, !o.small, o.small ? 0 : 4);
  }

  /** Cut the stone. Pauses between the big pieces so the page stays responsive. */
  async build() {
    const { materials, textures } = await makeMaterials(Math.min(8, this.renderer.capabilities.getMaxAnisotropy()));
    if (this.dead) return;
    this.materials = materials;
    this.textures = textures;
    const { scene } = this;
    scene.fog = new T.FogExp2("#0c1728", 0.0013);
    const moon = new T.Vector3(0.42, 0.36, -0.83).normalize();
    this.sky = makeSky(moon);
    this.lake = new Lake(this.o.small ? 512 : 1024, moon);
    scene.add(this.sky.mesh, this.lake.mesh);
    await rest();
    if (this.dead) return;
    this.out = await makeOutside(materials);
    scene.add(this.out.group);
    await rest();
    if (this.dead) return;
    this.inn = await makeInside(materials);
    this.inn.group.position.copy(GATE);
    this.inn.group.rotation.y = Math.PI / 2;
    scene.add(this.inn.group);
    this.inn.group.updateMatrixWorld(true);

    // The moon in the picture is behind the castle; this light comes from the viewer's left so the
    // walls that face the lake can be read, as a film would light it.
    const sun = this.moonlight;
    sun.position.set(-134, 110, 172);
    sun.target.position.set(30, 10, -10);
    sun.castShadow = true;
    sun.shadow.mapSize.setScalar(this.o.small ? 2048 : 4096);
    Object.assign(sun.shadow.camera, { left: -150, right: 170, top: 110, bottom: -110, near: 20, far: 520 });
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.3;
    scene.add(sun, sun.target, this.fill, ...this.lamps.map((l) => l.light));

    // A few warm lights in a dark room, for gilt, lead and polished leather to reflect.
    const around = new T.Scene();
    around.background = new T.Color(0.05, 0.055, 0.08);
    for (const [x, y, z, k] of [[3, 2, 1, 9], [-3, 2, -2, 6], [0, 4, 0, 5], [1, 1, -4, 7]]) {
      const b = new T.Mesh(new T.SphereGeometry(0.5, 12, 8), new T.MeshBasicMaterial({ color: new T.Color(k, k * 0.6, k * 0.32) }));
      b.position.set(x, y, z);
      around.add(b);
    }
    const maker = new T.PMREMGenerator(this.renderer);
    const env = maker.fromScene(around, 0.05).texture;
    maker.dispose();
    this.textures.push(env);
    scene.environment = env;
    scene.environmentIntensity = 0.3;

    const v = (s: Stop, p: number[]) => {
      const at = new T.Vector3(...(p as [number, number, number]));
      return s.inside ? this.inn.group.localToWorld(at) : at;
    };
    this.way = {
      pos: new T.CatmullRomCurve3(WAY.map((s) => v(s, s.pos)), false, "centripetal"),
      look: new T.CatmullRomCurve3(WAY.map((s) => v(s, s.look)), false, "centripetal"),
    };
    this.renderer.shadowMap.needsUpdate = true;
    await rest();
    // Pictures are unpacked in the background, then handed over one at a time.
    await Promise.all(this.textures.map((t) => (t.image instanceof HTMLImageElement ? t.image.decode().catch(() => {}) : null)));
    for (const texture of this.textures) {
      if (this.dead) return;
      if (texture.image) this.renderer.initTexture(texture);
      await rest();
    }
    // Let the graphics driver get everything ready on its own time instead of stopping the page.
    await this.film.prepare(this.scene, this.camera);
  }

  /** While the visitor reads the title: raise the four rooms and compile what they need. */
  private async later() {
    const pause = () => new Promise((r) => setTimeout(r, 120));
    for (let h = 0; h < 4; h++) {
      await pause();
      if (this.dead) return;
      this.raise(h);
    }
    await this.film.prepare(this.scene, this.camera);
  }

  resize(w: number, h: number) {
    this.size.w = w;
    this.size.h = h;
    this.fit();
  }
  private fit() {
    const { w, h, scale } = this.size;
    // Never more than about two million pixels: past that the eye gains little and the fan gains a lot.
    const most = this.o.small ? 0.85e6 : 2.1e6;
    const dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(most / (w * h)) || 1) * scale;
    const [x, y] = [Math.max(2, Math.round(w * dpr)), Math.max(2, Math.round(h * dpr))];
    this.renderer.setSize(x, y, false);
    this.film.resize(x, y);
    this.camera.aspect = w / h;
  }

  /** How far the page has been scrolled along the stage, 0 to 1. */
  setWay(p: number) {
    this.target = clamp(p);
    if (this.o.still) {
      if (Math.abs(this.now - this.target) > 0.2) this.blink = 1;
      this.now = this.target;
    }
  }
  setPointer(x: number, y: number) {
    this.point.set(x, y);
  }

  /** Walk into a house's room, or back out to the hall with null. */
  enter(house: number | null) {
    if (house === this.house) return;
    if (house !== null) {
      this.room(house);
      // From one room straight to another: start again at the hall, behind a blink.
      if (this.walk > 0.05 && this.shown !== house) {
        this.blink = 1;
        this.walk = 0.42;
      }
      this.shown = house;
    }
    this.house = house;
    if (this.o.still) {
      this.blink = 1;
      this.walk = house === null ? 0 : 1;
    }
  }

  /** Set a door ajar while the visitor points at it. */
  hint(house: number | null) {
    this.hinted = house;
    if (house !== null && this.materials && this.inn) this.room(house);
  }

  private room(house: number): Room {
    const r = this.raise(house);
    void r.furnish();
    return r;
  }
  /** The room itself, without its furniture. */
  private raise(house: number): Room {
    let r = this.rooms[house];
    if (!r) {
      r = this.rooms[house] = makeRoom(house, this.materials, () => {});
      const d = DOORS[house];
      r.group.position.set(d.x - Math.sin(d.ry) * 0.75, 0, d.z - Math.cos(d.ry) * 0.75);
      r.group.rotation.y = d.ry;
      r.group.visible = false;
      this.inn.group.add(r.group);
      r.group.updateMatrixWorld(true);
    }
    return r;
  }

  start() {
    if (this.running || this.dead) return;
    if (!this.prepared) {
      this.prepared = true;
      void this.later();
    }
    this.last = performance.now();
    const tick = (t: number) => {
      this.running = requestAnimationFrame(tick);
      const dt = Math.min(0.1, (t - this.last) / 1000);
      this.last = t;
      this.adapt(dt);
      this.step(dt);
    };
    this.running = requestAnimationFrame(tick);
  }
  stop() {
    cancelAnimationFrame(this.running);
    this.running = 0;
  }

  /** Draw fewer pixels when frames come late, and more again when there is time to spare. */
  private adapt(dt: number) {
    if (dt > 1 / 40) { this.slow++; this.quick = 0; } else if (dt < 1 / 55) { this.quick++; this.slow = Math.max(0, this.slow - 0.5); }
    if (this.slow > 24 && this.size.scale > 0.5) {
      this.size.scale = Math.max(0.5, this.size.scale * 0.85);
      this.slow = 0;
      this.fit();
    } else if (this.quick > 600 && this.size.scale < 1) {
      this.size.scale = Math.min(1, this.size.scale * 1.1);
      this.quick = 0;
      this.fit();
    }
  }

  private step(dt: number) {
    const { camera, inn, out } = this;
    const still = this.o.still;
    if (!still) this.time += dt;
    this.now += (this.target - this.now) * (1 - Math.exp(-dt * 4.2));
    if (Math.abs(this.target - this.now) < 0.00005) this.now = this.target;
    if (!still) this.walk = clamp(this.walk + (this.house === null ? -dt / 2 : dt / 3.4));
    this.blink = Math.max(0, this.blink - dt * 2.2);
    const p = this.now;

    // Where on the way.
    let i = 0;
    while (i < WAY.length - 2 && p > WAY[i + 1].at) i++;
    const t = clamp((p - WAY[i].at) / (WAY[i + 1].at - WAY[i].at));
    const u = (i + t) / (WAY.length - 1);
    const pos = this.way.pos.getPoint(u);
    const look = this.way.look.getPoint(u);
    let fov = T.MathUtils.lerp(WAY[i].fov, WAY[i + 1].fov, t);
    let light = T.MathUtils.lerp(WAY[i].light, WAY[i + 1].light, t);
    let reach = T.MathUtils.lerp(1.6, 0.8, between(p, 0.4, 0.7));

    // Through a house door.
    const w = ease(this.walk);
    const room = this.shown === null ? undefined : this.rooms[this.shown];
    if (room && w > 0) {
      const d = DOORS[this.shown!];
      const g = inn.group;
      const before = g.localToWorld(new T.Vector3(d.x + Math.sin(d.ry) * 5.5, 1.9, d.z + Math.cos(d.ry) * 5.5));
      const door = g.localToWorld(new T.Vector3(d.x - Math.sin(d.ry) * 9, 2, d.z - Math.cos(d.ry) * 9));
      const eye = room.group.localToWorld(new T.Vector3(...room.eye));
      const aim = room.group.localToWorld(new T.Vector3(...room.look));
      const a = clamp(w / 0.5);
      const b = clamp((w - 0.42) / 0.58);
      look.lerp(door, ease(clamp(w / 0.4))).lerp(aim, ease(b));
      pos.lerp(before, a).lerp(eye, b);
      fov = T.MathUtils.lerp(fov, 58, w);
      light = T.MathUtils.lerp(light, room.exposure, w);
      reach = T.MathUtils.lerp(reach, 0.5, w);
    }

    // Tall screens see less to the sides, so they are given a wider lens.
    const tall = Math.max(0, 1.25 - camera.aspect);
    camera.fov = Math.min(80, fov * (1 + tall * 0.42));
    // In a room the panel covers part of the picture: move the middle of the view clear of it.
    const shift = between(w, 0.45, 1);
    if (shift > 0) {
      const [vw, vh] = [this.size.w, this.size.h];
      const side = vw > 860;
      camera.setViewOffset(vw, vh, side ? -vw * 0.16 * shift : 0, side ? 0 : vh * 0.24 * shift, vw, vh);
    } else if (camera.view) camera.clearViewOffset();

    const k = 1 - Math.exp(-dt * 3);
    this.lean.lerp(this.point, k);
    camera.position.copy(pos);
    if (!still) camera.position.y += Math.sin(this.time * 0.7) * 0.02 * (p > 0.5 ? 1 : 12);
    camera.lookAt(look);
    const free = 0.05 + 0.06 * between(p, 0.8, 1);
    camera.rotateY(-this.lean.x * free);
    camera.rotateX(-this.lean.y * free * 0.6);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();

    // What is in view: outside, the way in, or one room.
    const inRoom = w > 0.62;
    const open = between(p, 0.6, 0.71);
    const isIn = p > 0.765;
    out.group.visible = !isIn;
    out.beyond.visible = open === 0;
    this.lake.mesh.visible = this.sky.mesh.visible = !isIn;
    inn.group.visible = p > 0.5;
    for (const o of inn.group.children) if (!this.rooms.some((r) => r?.group === o)) o.visible = !inRoom;
    this.rooms.forEach((r, h) => { if (r) r.group.visible = (h === this.shown && w > 0.01) || (w < 0.4 && this.ajar[h] > 0.01); });
    inn.gate[0].rotation.y = open * 1.62;
    inn.gate[1].rotation.y = -open * 1.62;
    inn.doors.forEach((pair, h) => {
      this.ajar[h] += ((h === this.hinted && p > 0.9 && w === 0 ? 0.2 : 0) - this.ajar[h]) * (still ? 1 : k);
      const q = Math.max(this.ajar[h], h === this.shown ? between(w, 0.03, 0.42) : 0);
      pair[0].rotation.y = q * 1.7;
      pair[1].rotation.y = -q * 1.7;
    });
    // Furniture is fetched one room at a time once the visitor is on the bridge.
    if (p > 0.45) for (let h = 0; h < 4; h++) if (Math.floor(this.time) % 4 === h) this.room(h);

    this.moonlight.intensity = T.MathUtils.lerp(5, 0, between(p, 0.68, 0.765));
    this.fill.intensity = T.MathUtils.lerp(2.4, 1.6, between(p, 0.68, 0.78));
    this.light(p, w, dt);
    inn.live(this.time);
    out.moving.live(this.time);
    if (room) room.live(this.time);
    for (const [name, mat] of Object.entries(this.materials)) if (name.startsWith("wire")) (mat as T.ShaderMaterial).uniforms.time.value = this.time;
    (this.materials.fire as T.ShaderMaterial).uniforms.time.value = this.time;
    this.sky.uniforms.time.value = this.time;
    this.sky.mesh.position.copy(camera.position);
    (this.lake.mesh.material.uniforms.time as T.IUniform<number>).value = this.time;

    if (!isIn && p < 0.6) {
      this.odd = !this.odd;
      if (this.odd || still) this.lake.reflect(this.renderer, this.scene, camera);
    }
    this.film.render(this.scene, camera, { exposure: light, reach, dark: this.blink * this.blink, bloom: 0.42 });
    this.o.onFrame({ way: p, doors: p > 0.9 && w < 0.02 ? this.doorsOnScreen() : [null, null, null, null], inRoom: w > 0.9 ? this.shown : null });
  }

  /** Point the fixed set of lamps at whatever part of the castle the visitor is in. */
  private light(p: number, w: number, dt: number) {
    const inRoom = this.shown !== null && w > 0.27;
    const zone = inRoom ? `room${this.shown}` : p > 0.57 ? "in" : "out";
    if (zone !== this.lit) {
      const list = inRoom ? this.rooms[this.shown!]!.lamps : zone === "in" ? [OUTSIDE[0], ...INSIDE] : OUTSIDE;
      const now = this.lit === "" || this.o.still;
      this.lit = zone;
      this.lamps.forEach((l, i) => {
        l.to = list[i] ?? null;
        l.frame = zone === "in" && i === 0 ? "out" : zone;
        l.swap = now ? 1 : 0;
        if (now) this.aim(l);
      });
    }
    this.lamps.forEach((l, i) => {
      const was = l.swap;
      l.swap = Math.min(1, l.swap + dt * 1.1);
      if (was < 0.5 && l.swap >= 0.5) this.aim(l);
      const f = l.from;
      const bright = Math.abs(l.swap - 0.5) * 2;
      const beat = f?.flicker ? 0.9 + 0.1 * Math.sin(this.time * 9 + i * 7) * Math.sin(this.time * 5.3 + i) : 1;
      l.light.intensity = f ? f.power * bright * beat : 0;
    });
  }

  private aim(l: CastleWorld["lamps"][number]) {
    l.from = l.to;
    if (!l.to) return;
    l.light.position.set(...l.to.at);
    if (l.frame === "in") this.inn.group.localToWorld(l.light.position);
    else if (l.frame !== "out") this.rooms[Number(l.frame.slice(4))]!.group.localToWorld(l.light.position);
    l.light.color.set(l.to.colour);
    l.light.distance = l.to.reach;
  }

  private doorsOnScreen(): Frame["doors"] {
    const { w, h } = this.size;
    return DOORS.map((d) => {
      const at = (y: number) => this.inn.group.localToWorld(new T.Vector3(d.x, y, d.z)).project(this.camera);
      const [top, foot] = [at(DOOR.spring + 2.8), at(0)];
      if (top.z > 1) return null;
      return { x: ((top.x + 1) / 2) * w, y: ((1 - foot.y) / 2) * h, tall: ((top.y - foot.y) / 2) * h };
    });
  }

  dispose() {
    this.dead = true;
    this.stop();
    this.scene.traverse((o) => {
      if (o instanceof T.Mesh) o.geometry.dispose();
    });
    for (const m of Object.values(this.materials ?? {})) m.dispose();
    for (const t of this.textures) t.dispose();
    this.lake?.dispose();
    this.film.dispose();
    this.moonlight.dispose();
    this.renderer.dispose();
  }

  /** For taking stills: jump straight to a place. */
  jump(p: number, house: number | null = null) {
    this.now = this.target = p;
    if (house !== null) this.room(house);
    this.house = this.shown = house;
    this.walk = house === null ? 0 : 1;
    this.blink = 0;
    this.lit = "";
    this.step(0.0001);
    this.step(0.0001);
  }
}
