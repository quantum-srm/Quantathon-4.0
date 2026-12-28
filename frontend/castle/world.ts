import * as T from "three";
import type { Field } from "./field";
import { Film } from "./film";
import { FACING, FIELD, TURF, flight, stand } from "./headland";
import { DOORS, DOOR, makeInside, type Inside } from "./inside";
import { makeAtom, makeBroom } from "./broom";
import { pair } from "./candles";
import { day, hour, setHour } from "./day";
import { rest } from "./kit";
import { Gaze } from "./gaze";
import { NearShadow, cascades } from "./shadows";
import { SkyLight } from "./skylight";
import { cutStone } from "./notice";
import { makeMaterials, type Materials } from "./materials";
import { qubit } from "./qubit";
import { GATE, Lake, makeOutside, makeSky } from "./outside";
import { makeRoom, type Lamp, type Room } from "./rooms";
import { makeWing, spots, type Place, type Sheet, type Spot, type Wing } from "./wing";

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
  /** For each sheet in view, the CSS matrix that lays its words over it, and how solid they are. */
  sheets: ({ matrix: string; solid: number } | null)[];
};
type Pose = { pos: T.Vector3; look: T.Vector3; fov: number };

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
  { at: 0.92, pos: [0, 2.1, -19.5], look: [0, 13, -38], fov: 60, light: 1, inside: true },
  { at: 1, pos: [0, 2.3, -21], look: [0, 4.7, -46], fov: 57, light: 1.05, inside: true },
];

/** How fast the stops go by at each stop, chosen so the camera never lurches as it passes one (Fritsch and Carlson). */
const PACE = (() => {
  const step = WAY.slice(1).map((s, i) => 1 / (s.at - WAY[i].at));
  return WAY.map((_, i) => (i === 0 ? step[0] : i === WAY.length - 1 ? step[i - 1] : 2 / (1 / step[i - 1] + 1 / step[i])));
})();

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

/** Seconds for the light to go all the way round, from one golden hour to the next. */
const ROUND = 130;
const UP = new T.Vector3(0, 1, 0);
/** Indoors the sky's share of the light never changes. */
const INDOORS = { sky: new T.Color("#5b7bb4"), earth: new T.Color("#2a2620") };
const GLASS = new T.Color(3.4, 1.75, 0.62);

const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const between = (v: number, a: number, b: number) => ease(clamp((v - a) / (b - a)));

export type WorldOptions = { small: boolean; still: boolean; onFrame(frame: Frame): void; /** How much of the castle is built, 0 to 1. */ onBuild?(done: number): void };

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
  /** The fine shadows near the visitor. A phone makes do with the wide ones. */
  private near: NearShadow | null = null;
  private skylight!: SkyLight;
  /** The cracks of the old stones. */
  private worn: T.WebGLRenderTarget | null = null;
  private lamplit!: T.Texture;
  readonly gaze = new Gaze();
  private lamps: { light: T.PointLight; from: Lamp | null; to: Lamp | null; frame: string; swap: number }[];
  /** The door a phone is showing, and how the camera stands before it. */
  private facing = 0;
  private stand = new T.Vector3();
  private toward = new T.Vector3();
  private lift = 0;
  private beside = true;
  private sheets: Sheet[] = [];
  private where: (Spot | null)[] = [];
  private wing: Wing | null = null;
  /** The flying field's own frame, there from the start; what stands on it is fetched on the way. */
  private meadow = new T.Group();
  private field: Field | "coming" | null = null;
  /** True once the field may be seen: it never appears while someone is looking at where it will be. */
  private grown = false;
  private wide = false;
  /** How far into the saddle the visitor is, 0 to 1. */
  private ridden = 0;
  private flyers: { broom: T.Group; atom: T.Group; rings: T.Object3D[] } | null = null;
  private idle = 0;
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
  /** How far round the day has gone (every visit begins at an hour of its own), and where the light was when its shadows were last drawn. */
  private round: number;
  private cast = new T.Vector3();
  private since = 1;
  private relief: T.WebGLRenderTarget | null = null;

  constructor(private renderer: T.WebGLRenderer, private o: WorldOptions) {
    renderer.toneMapping = T.NoToneMapping;
    renderer.outputColorSpace = T.LinearSRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    // Reduced motion keeps the one hour the still pictures were taken at.
    this.round = o.still ? 0 : Math.random();
    cascades();
    if (!o.small) this.near = new NearShadow(4096);
    this.film = new Film(renderer, !o.small, o.small ? 2 : 4);
    // Every lamp is paid for by every point on the screen, so a phone gets fewer.
    this.lamps = Array.from({ length: o.small ? 5 : LAMPS }, () => ({ light: new T.PointLight("#fff", 0, 10, 1.8), from: null, to: null, frame: "", swap: 1 }));
  }

  /** Cut the stone. Pauses between the big pieces so the page stays responsive. */
  async build() {
    const { materials, textures } = await makeMaterials(Math.min(this.o.small ? 4 : 8, this.renderer.capabilities.getMaxAnisotropy()), this.o.small);
    if (this.dead) return;
    const built = (done: number) => this.o.onBuild?.(done);
    built(0.2);
    this.materials = materials;
    this.textures = textures;
    const { scene } = this;
    setHour(this.round, !this.o.small);
    this.sky = makeSky();
    this.skylight = new SkyLight(this.renderer, this.sky, this.o.small ? 64 : 128);
    this.lake = new Lake(this.renderer, this.o.small ? 384 : 1024);
    this.meadow.position.copy(FIELD);
    this.meadow.rotation.y = FACING;
    this.meadow.visible = false;
    this.meadow.updateMatrixWorld(true);
    scene.add(this.sky, this.lake.mesh, this.meadow);
    await rest();
    if (this.dead) return;
    this.out = await makeOutside(this.renderer, materials, this.o.small);
    this.relief = this.out.relief;
    built(0.5);
    scene.add(this.out.group);
    await rest();
    if (this.dead) return;
    this.inn = await makeInside(materials);
    built(0.62);
    this.inn.group.position.copy(GATE);
    this.inn.group.rotation.y = Math.PI / 2;
    scene.add(this.inn.group);
    this.inn.group.updateMatrixWorld(true);

    const sun = this.moonlight;
    sun.target.position.set(30, 10, -10);
    sun.castShadow = true;
    sun.shadow.mapSize.setScalar(this.o.small ? 2048 : 4096);
    Object.assign(sun.shadow.camera, { left: -175, right: 175, top: 135, bottom: -120, near: 20, far: 560 });
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.3;
    // Wide enough an edge to look like the sun's own, not a cut-out.
    sun.shadow.radius = this.o.small ? 1.6 : 3.2;
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.autoUpdate = false;
    // The sun has to come first: the shader takes the second light's map for the first one's (`shadows.ts`).
    scene.add(sun, sun.target, this.fill, ...this.lamps.map((l) => l.light));
    if (this.near) scene.add(this.near.light, this.near.light.target);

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
    scene.environment = this.lamplit = env;
    scene.environmentIntensity = 0.3;

    const v = (s: Stop, p: number[]) => {
      const at = new T.Vector3(...(p as [number, number, number]));
      return s.inside ? this.inn.group.localToWorld(at) : at;
    };
    this.way = {
      pos: new T.CatmullRomCurve3(WAY.map((s) => v(s, s.pos)), false, "centripetal"),
      look: new T.CatmullRomCurve3(WAY.map((s) => v(s, s.look)), false, "centripetal"),
    };
    await rest();
    // Pictures are unpacked in the background, then handed over one at a time.
    await Promise.all(this.textures.map((t) => (t.image instanceof HTMLImageElement ? t.image.decode().catch(() => {}) : null)));
    for (const texture of this.textures) {
      if (this.dead) return;
      if (texture.image) this.renderer.initTexture(texture);
      await rest();
    }
    built(0.72);
    // Let the graphics driver get everything ready on its own time instead of stopping the page.
    await this.film.prepare(this.scene, this.camera);
    built(0.94);
  }

  /** While the visitor reads the title: raise the four rooms and compile what they need. */
  private async later() {
    const pause = () => new Promise((r) => setTimeout(r, 120));
    await pause();
    if (this.dead) return;
    this.beyond();
    for (let h = 0; h < 4; h++) {
      await pause();
      if (this.dead) return;
      this.raise(h);
    }
    const bark = await Promise.all(["bark", "bark-normal"].map((n) => new T.TextureLoader().loadAsync(`/magic/${n}.webp`)));
    this.textures.push(...bark);
    if (this.dead) return;
    const { atom, rings } = makeAtom();
    this.flyers = { broom: makeBroom(bark[0], bark[1]), atom, rings };
    this.flyers.broom.scale.setScalar(0.8);
    atom.scale.setScalar(0.32);
    this.inn.group.add(this.flyers.broom, atom);
    await this.film.prepare(this.scene, this.camera);
  }

  /** The tower, the pier and the library, built the first time they are needed. */
  private beyond(): Wing {
    if (!this.wing) {
      this.worn = cutStone(this.renderer, this.o.small);
      this.wing = makeWing(this.materials, this.sheets, this.where, this.o.small);
      this.wing.group.visible = false;
      this.scene.add(this.wing.group);
      const n = this.sheets.findIndex((s) => s.place === "hall");
      if (n >= 0) this.inn.sheet(this.where[n]!);
    }
    return this.wing;
  }

  /** Fetch and raise the flying field, a little at a time. */
  private async plant() {
    if (this.field) return;
    this.field = "coming";
    try {
      const { makeField } = await import("./field");
      const at = (gold: boolean) => this.where[this.sheets.findIndex((s) => s.place === "field" && !s.gold === !gold)] ?? null;
      const field = await makeField(this.materials, { ticket: at(true), board: at(false) }, this.o.small);
      if (this.dead) return field.dispose();
      for (const t of field.textures) {
        this.renderer.initTexture(t);
        await rest();
      }
      // Compiled out of sight, so that the first look at it does not stop the picture.
      this.meadow.add(field.group);
      this.meadow.updateMatrixWorld(true);
      // One thing at a time: all at once, the graphics card would keep the walk waiting.
      for (const part of field.group.children) {
        await this.film.prepare(this.scene, this.camera, part);
        await rest();
        if (this.dead) return field.dispose();
      }
      if (this.dead) return field.dispose();
      this.field = field;
    } catch (error) {
      // The words can be read without it, so a lost connection costs only the view.
      console.warn("The flying field could not be fetched", error);
      window.setTimeout(() => (this.field = null), 8000);
    }
  }

  private frameOf(place: Place): T.Object3D {
    if (place === "field") return this.meadow;
    return place === "tower" || place === "pier" || place === "library" ? this.beyond().places[place] : this.inn.group;
  }

  /** Where to stand at a stop after the doors: square to its sheet, near enough to read it on this screen. */
  private pose(n: number): Pose {
    const s = this.sheets[n];
    const frame = this.frameOf(s.place);
    const spot = this.where[n];
    const fov = 50;
    if (!spot) return { pos: frame.localToWorld(new T.Vector3(0, 2.6, -19.6)), look: frame.localToWorld(new T.Vector3(0, 6, -46)), fov: 58 };
    const { aspect } = this.camera;
    const upright = aspect < 1.25;
    const up = Math.tan((fov * Math.PI) / 360);
    const away = Math.max(spot.w / (2 * (upright ? Math.min(0.84, 0.5 / aspect) : Math.max(0.27, 0.36 / aspect)) * up * aspect), spot.h / (2 * 0.68 * up));
    if (s.place === "field") {
      const at = stand(s.gold === true, spot, away, upright, aspect);
      return { pos: frame.localToWorld(at.pos), look: frame.localToWorld(at.look), fov };
    }
    const [sin, cos] = [Math.sin(spot.ry), Math.cos(spot.ry)];
    // On a wide screen the sheet stands to one side, so its surroundings are seen too.
    // On the pier the view turns inwards, to the castle, and a little up at it.
    const outdoors = s.place === "pier";
    const turn = outdoors ? (s.end ? 0 : -Math.sign(spot.at.x) * 0.3) : (n % 2 ? 1 : -1) * 0.2;
    const aside = upright || s.place === "hall" ? 0 : turn * away;
    const raise = away * (s.place === "hall" ? 0.13 : 0.035);
    const up2 = outdoors ? away * 0.1 : 0;
    const { x, y, z } = spot.at;
    return {
      pos: frame.localToWorld(new T.Vector3(x + sin * away, y + raise, z + cos * away)),
      look: frame.localToWorld(new T.Vector3(x + cos * aside, y + raise + up2, z - sin * aside)),
      fov,
    };
  }

  /** Between two stops. Neighbours in one place are walked between; from place to place you go through the dark. */
  private tour(p: number): Pose & { place: Place; dark: number } {
    const doors: Pose = { pos: this.way.pos.getPoint(1), look: this.way.look.getPoint(1), fov: 57 };
    const at = (n: number): Pose => (n < 0 ? doors : this.pose(n));
    const placeOf = (n: number): Place => (n < 0 ? "hall" : this.sheets[n].place);
    const n = Math.min(this.sheets.length - 1, Math.floor(p) - 2);
    const t = p - 2 - n;
    if (n === this.sheets.length - 1 || t === 0) return { ...at(n), place: placeOf(n), dark: 0 };
    const [a, b] = [at(n), at(n + 1)];
    const [from, to] = [placeOf(n), placeOf(n + 1)];
    const inHall = (q: Place) => q === "hall" || q === "desk";
    if (from === to || (inHall(from) && inHall(to) && n >= 0)) return { pos: a.pos.lerp(b.pos, t), look: a.look.lerp(b.look, t), fov: T.MathUtils.lerp(a.fov, b.fov, t), place: t < 0.5 ? from : to, dark: 0 };
    // The field lies across the lake, under the same sky: you fly there, and nothing fades.
    const flown = from === "pier" && to === "field";
    if (flown) return { ...flight(a, b, t), fov: T.MathUtils.lerp(a.fov, b.fov, t) + Math.sin(Math.PI * t) * 6, place: t < 0.5 ? from : to, dark: 0 };
    // Between places the picture fades. Until it has, the camera only moves where there is room to walk:
    // never at a wall. Each move is along the place's own open length.
    const ahead = (o: Pose) => o.look.clone().sub(o.pos).setY(0).normalize();
    if (t < 0.5) {
      const e = ease(t * 2);
      const move = from === "tower" ? new T.Vector3(0, 0.9, 0) : from === "pier" || from === "field" ? new T.Vector3(0, 4.5, -2) : from === "library" ? new T.Vector3(0, 0, 1.6) : ahead(a).multiplyScalar(2.4);
      return { pos: a.pos.addScaledVector(move, e), look: a.look.addScaledVector(move, from === "tower" ? e * 1.6 : e), fov: a.fov, place: from, dark: between(t, 0.22, 0.46) };
    }
    const e = 1 - ease((t - 0.5) * 2);
    const back = to === "tower" ? new T.Vector3(0, -0.5, 0) : to === "pier" || to === "field" || to === "library" ? new T.Vector3(0, 0, 2.6) : ahead(b).multiplyScalar(-1.6);
    return { pos: b.pos.addScaledVector(back, e), look: b.look.addScaledVector(back, e), fov: b.fov, place: to, dark: 1 - between(t, 0.52, 0.74) };
  }

  /** Lay the words of the sheets near this stop over the sheets themselves. */
  private overlay(p: number, place: Place, lit: number): Frame["sheets"] {
    const { w, h } = this.size;
    const { camera } = this;
    const screen = new T.Matrix4().set(w / 2, 0, 0, w / 2, 0, -h / 2, 0, h / 2, 0, 0, 1, 0, 0, 0, 0, 1);
    screen.multiply(camera.projectionMatrix).multiply(camera.matrixWorldInverse);
    return this.sheets.map((s, n) => {
      const spot = this.where[n];
      // From the board the ticket is too far off to read, so its words are let go sooner.
      const solid = s.place === "field" ? clamp((0.8 - Math.abs(p - 2 - n)) * 4) * clamp(1 - this.ridden * 8) * lit : s.place === "hall" && p - 2 - n > 0.97 ? 0 : clamp((1.15 - Math.abs(p - 2 - n)) * 4) * lit;
      if (!spot || solid === 0 || p < 1.4 || (s.place === "hall" ? place !== "hall" && place !== "desk" : s.place !== place && !(s.place === "field" && place === "pier"))) return null;
      const m = this.frameOf(s.place).matrixWorld.clone();
      m.multiply(new T.Matrix4().makeRotationY(spot.ry).setPosition(spot.at));
      const [cx, cy] = [spot.w / 2, spot.h / 2];
      // Behind the eye there is no picture to lay it on.
      for (const x of [-cx, cx]) if (new T.Vector3(x, 0, 0).applyMatrix4(m).applyMatrix4(camera.matrixWorldInverse).z > -0.4) return null;
      const k = spot.w / s.w;
      m.multiply(new T.Matrix4().set(k, 0, 0, -cx, 0, -k, 0, cy, 0, 0, k, 0.012, 0, 0, 0, 1)).premultiply(screen);
      const e = m.elements;
      const by = 1 / e[15];
      // Flattened in depth: the browser only has to place it, not sort it.
      return { matrix: `matrix3d(${[e[0], e[1], 0, e[3], e[4], e[5], 0, e[7], 0, 0, 1, 0, e[12], e[13], 0, e[15]].map((v, i) => (i === 10 ? 1 : v * by).toFixed(7)).join()})`, solid };
    });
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

  /** The stops after the doors, in page order. Call once, before `build`. */
  hang(sheets: Sheet[]) {
    this.sheets = sheets;
    this.where = spots(sheets);
  }
  /** Where the page is: 0 at the lake, 1 before the doors, then one for each stop after them. */
  setWay(p: number) {
    const next = clamp(p, 0, 1 + this.sheets.length);
    // A link or the Back button can move the page a long way at once: cut there instead of racing.
    const far = Math.abs(next - this.target) > 1.6 || Math.abs(Math.min(1, next) - Math.min(1, this.target)) > 0.3;
    this.target = next;
    if (far || this.o.still) {
      if (Math.abs(this.now - next) > 0.05) this.blink = 1;
      this.now = next;
    }
  }
  /** On a tall screen the doors are shown one at a time. */
  face(house: number) {
    this.facing = house;
  }
  setPointer(x: number, y: number) {
    if (this.o.small) return;
    this.point.set(x, y);
  }

  /** Turn the visitor's head, by a share of the picture's width and height; `null` lets go. */
  lookAbout(by: { x: number; y: number } | null) {
    if (by) this.gaze.drag(by.x, by.y);
    else this.gaze.drop();
  }

  /** Walk into a house's room, or back out to the hall with null. */
  enter(house: number | null, beside = true) {
    if (house !== null) this.beside = beside;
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

  /** Draw the first pictures, which take far longer than the rest, before anyone is looking. */
  async first() {
    for (let i = 0; i < 3 && !this.dead; i++) {
      this.step(0.0001);
      await rest();
    }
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
      // Someone reading or typing on a phone does not need sixty pictures a second.
      if (this.o.small && this.settled() && ++this.idle % 3) return;
      const dt = Math.min(0.1, (t - this.last) / 1000);
      this.last = t;
      if (!this.idle) this.adapt(dt);
      this.step(dt);
    };
    this.running = requestAnimationFrame(tick);
  }
  stop() {
    cancelAnimationFrame(this.running);
    this.running = 0;
  }

  private settled(): boolean {
    const quiet = Math.abs(this.target - this.now) < 0.0005 && this.blink === 0 && this.walk === (this.house === null ? 0 : 1) && this.lamps[0].swap === 1 && this.now > 1.2;
    if (!quiet || this.gaze.busy) this.idle = 0;
    return quiet && !this.gaze.busy;
  }

  /** Draw fewer pixels when frames come late, and more again when there is time to spare. */
  private adapt(dt: number) {
    // Below this a phone's picture turns to mush.
    const least = this.o.small ? 0.7 : 0.5;
    if (dt > 1 / 40) { this.slow++; this.quick = 0; } else if (dt < 1 / 55) { this.quick++; this.slow = Math.max(0, this.slow - 0.5); }
    if (this.slow > 24 && this.size.scale > least) {
      this.size.scale = Math.max(least, this.size.scale * 0.85);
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
    if (!still) this.round = (this.round + dt / ROUND) % 1;
    setHour(this.round, !this.o.small);
    this.now += (this.target - this.now) * (1 - Math.exp(-dt * (this.o.small ? 8 : 4.2)));
    if (Math.abs(this.target - this.now) < 0.00005) this.now = this.target;
    if (!still) this.walk = clamp(this.walk + (this.house === null ? -dt / 2 : dt / 3.4));
    this.blink = Math.max(0, this.blink - dt * 2.2);
    const stop = this.now;
    const tour = stop > 1 ? this.tour(stop) : null;
    const place = tour?.place ?? "hall";
    const away = place === "tower" || place === "library";
    // The pier and the field share the lake and its sky.
    const pier = place === "pier" || place === "field";
    if (tour && (away || pier || place === "lake")) {
      // No room can be entered from here, so none is left half open.
      this.walk = 0;
      this.shown = null;
    }
    // The walk in, as the rest of this function knows it: the last stop is the lake again, and the pier is on it.
    const p = place === "lake" || pier ? 0.07 : Math.min(1, stop);

    // Where on the way.
    let i = 0;
    while (i < WAY.length - 2 && p > WAY[i + 1].at) i++;
    const wide = WAY[i + 1].at - WAY[i].at;
    const x = clamp((p - WAY[i].at) / wide);
    const [a0, a1] = [PACE[i] * wide, PACE[i + 1] * wide];
    const t = clamp(x * x * (3 - 2 * x) + x * (1 - x) * ((1 - x) * a0 - x * a1));
    const u = (i + t) / (WAY.length - 1);
    const pos = this.way.pos.getPoint(u);
    const look = this.way.look.getPoint(u);
    let fov = T.MathUtils.lerp(WAY[i].fov, WAY[i + 1].fov, t);
    if (tour && place !== "lake") {
      pos.copy(tour.pos);
      look.copy(tour.look);
      fov = tour.fov;
    }
    // "Catch the qubit" is played from the saddle: the eye leaves the board for the broom, and comes back.
    const game = this.field && this.field !== "coming" && place === "field" ? this.field : null;
    const board = this.sheets.findIndex((s) => s.place === "field" && !s.gold) + 2;
    const playing = game !== null && board > 1 && Math.abs(stop - board) < 0.3;
    const seat = game?.ride(dt, playing && !still);
    this.ridden = seat?.k ?? 0;
    if (seat && seat.k > 0) {
      const from = look.clone().sub(pos).normalize();
      const to = seat.look.sub(seat.pos).normalize();
      pos.lerp(seat.pos, seat.k);
      look.copy(from.lerp(to, seat.k).normalize().multiplyScalar(10).add(pos));
      fov = T.MathUtils.lerp(fov, 64, seat.k);
    }
    // Out on the lake the view drifts slowly round the castle and back.
    const drift = pier ? 0 : place === "lake" ? 1 : 1 - between(p, 0.01, 0.09);
    if (drift > 0 && !still) pos.sub(look).applyAxisAngle(UP, Math.sin((this.time * Math.PI * 2) / 80) * 0.17 * drift).add(look);
    const indoors = between(p, 0.66, 0.765);
    let light = T.MathUtils.lerp(WAY[i].light, WAY[i + 1].light, t) * T.MathUtils.lerp(hour.light / 1.3, 1, indoors);
    let reach = T.MathUtils.lerp(1.6, 0.8, between(p, 0.4, 0.7));

    const { small } = this.o;
    const upright = camera.aspect < 1.25;
    // Upright screens stand before one door at a time.
    const before = upright ? between(p, 0.94, 1) * (1 - between(stop, 1.02, 1.3)) : 0;
    if (before > 0) {
      const d = DOORS[this.facing];
      const at = (away: number, y: number) => inn.group.localToWorld(new T.Vector3(d.x + Math.sin(d.ry) * away, y, d.z + Math.cos(d.ry) * away));
      const swing = before < 0.05 || still ? 1 : 1 - Math.exp(-dt * 5);
      this.stand.lerp(at(12.5, 2.6), swing);
      this.toward.lerp(at(0, 4.3), swing);
      pos.lerp(this.stand, before);
      look.lerp(this.toward, before);
      fov = T.MathUtils.lerp(fov, 48, before);
    }

    // Through a house door.
    const w = ease(this.walk);
    const room = this.shown === null ? undefined : this.rooms[this.shown];
    if (room && w > 0) {
      const d = DOORS[this.shown!];
      const g = inn.group;
      const porch = g.localToWorld(new T.Vector3(d.x + Math.sin(d.ry) * 5.5, 1.9, d.z + Math.cos(d.ry) * 5.5));
      const door = g.localToWorld(new T.Vector3(d.x - Math.sin(d.ry) * 9, 2, d.z - Math.cos(d.ry) * 9));
      const eye = room.group.localToWorld(new T.Vector3(...room.eye));
      const aim = room.group.localToWorld(new T.Vector3(...room.look));
      const a = clamp(w / 0.5);
      const b = clamp((w - 0.42) / 0.58);
      look.lerp(door, ease(clamp(w / 0.4))).lerp(aim, ease(b));
      pos.lerp(porch, a).lerp(eye, b);
      fov = T.MathUtils.lerp(fov, 58, w);
      light = T.MathUtils.lerp(light, room.exposure, w);
      reach = T.MathUtils.lerp(reach, 0.5, w);
    }

    // Once nothing moves, the view drifts round what it rests on. The lake has a drift of its own.
    const { gaze } = this;
    const flying = (seat?.k ?? 0) > 0;
    gaze.reach = place === "field" && stop > 1 ? Math.PI : pier || p < 0.6 ? 1.3 : 0.75;
    gaze.step(dt, Math.abs(this.target - this.now) > 0.0015 || flying || this.blink > 0 || (this.walk > 0 && this.walk < 1), !still && drift === 0 && place !== "desk" && !playing);
    if (!flying) gaze.sway(pos, look, place === "field" ? 0.13 : 0.075, p > 0.6 && !pier ? 0.8 : 2.4);

    // Tall screens see less to the sides, so they are given a wider lens.
    const tall = Math.max(0, 1.25 - camera.aspect);
    camera.fov = Math.min(80, fov * (1 + tall * 0.42 * (1 - before) * (tour && place !== "desk" ? 0 : 1) * between(p, 0.02, 0.3)));
    // In a room the panel covers part of the picture: move the middle of the view clear of it.
    const shift = this.beside ? between(w, 0.45, 1) : 0;
    const [vw, vh] = [this.size.w, this.size.h];
    const side = !upright;
    // On a narrow screen the words have the foot of the picture to themselves, so the view sits above them.
    const lift = side ? 0 : w > 0.3 ? (this.beside ? 0.25 : 0) : stop < 0.045 ? -0.07 : stop < 1.2 ? 0.15 : 0;
    this.lift += (lift - this.lift) * (still ? 1 : 1 - Math.exp(-dt * 4));
    if (shift > 0 || Math.abs(this.lift) > 0.001) camera.setViewOffset(vw, vh, side ? -vw * 0.16 * shift : 0, vh * this.lift, vw, vh);
    else if (camera.view) camera.clearViewOffset();

    const k = 1 - Math.exp(-dt * 3);
    this.lean.lerp(this.point, k);
    camera.position.copy(pos);
    if (!still && !small && !tour) camera.position.y += Math.sin(this.time * 0.7) * 0.02 * (p > 0.5 ? 1 : 12);
    camera.lookAt(look);
    if (!flying) gaze.turn(camera);
    if (seat) camera.rotateZ(seat.roll * seat.k);
    const free = away ? 0.025 : 0.05 + 0.06 * between(p, 0.8, 1);
    camera.rotateY(-this.lean.x * free);
    camera.rotateX(-this.lean.y * free * 0.6);
    // Window glass stands a finger's breadth before its wall. Seen from across the lake the depth
    // buffer can only tell the two apart if it need not also measure things under the visitor's nose.
    camera.near = this.ridden > 0 ? 0.3 : pier ? 0.8 : p < 0.36 ? 4 : 0.12;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();

    // What is in view: outside, the way in, or one room.
    const inRoom = w > 0.62;
    const open = between(p, 0.6, 0.71);
    const isIn = p > 0.765;
    out.group.visible = !isIn;
    out.beyond.visible = open === 0;
    this.lake.mesh.visible = this.sky.visible = !isIn;
    inn.group.visible = p > 0.5 && !away;
    if (this.wing) {
      this.wing.group.visible = away || pier;
      for (const [name, g] of Object.entries(this.wing.places)) g.visible = name === place || (name === "pier" && place === "field" && this.camera.position.distanceTo(FIELD) > 130);
    }
    this.look(stop, pier, tour?.dark ?? 0);
    for (const o of inn.group.children) if (!this.rooms.some((r) => r?.group === o)) o.visible = !inRoom;
    // The notice under the candles is gone once the form has come up in front of it.
    const candles = this.sheets.findIndex((s) => s.place === "hall") + 2;
    inn.show(stop > 1.4 && stop < candles + 0.97 && !inRoom);
    this.rooms.forEach((r, h) => { if (r) r.group.visible = (h === this.shown && w > 0.01) || (w < 0.4 && this.ajar[h] > 0.01); });
    inn.gate[0].rotation.y = open * 1.62;
    inn.gate[1].rotation.y = -open * 1.62;
    inn.doors.forEach((pair, h) => {
      this.ajar[h] += ((h === this.hinted && p > 0.9 && stop < 1.2 && w === 0 ? 0.2 : 0) - this.ajar[h]) * (still ? 1 : k);
      const q = Math.max(this.ajar[h], h === this.shown ? between(w, 0.03, 0.42) : 0);
      pair[0].rotation.y = q * 1.7;
      pair[1].rotation.y = -q * 1.7;
    });
    // Furniture is fetched one room at a time once the visitor is on the bridge.
    // On a phone, only the furniture of a room that is asked for.
    if (p > 0.45 && !small) for (let h = 0; h < 4; h++) if (Math.floor(this.time) % 4 === h) this.room(h);

    this.moonlight.intensity = hour.power * (1 - indoors);
    this.moonlight.color.copy(hour.key);
    // Out of doors the sky itself is the lamp behind every reflection; the change comes in the dark of the gate.
    this.scene.environment = indoors < 0.5 ? this.skylight.now() : this.lamplit;
    this.scene.environmentIntensity = (indoors < 0.5 ? 0.8 : 0.3) * Math.min(1, Math.abs(indoors - 0.5) * 4);
    // Close under the walls the eye opens up to the shade.
    this.fill.intensity = T.MathUtils.lerp(hour.fill * 0.95 * (1 + 0.9 * between(p, 0.38, 0.56)), 1.6, indoors);
    this.fill.color.copy(hour.sky).lerp(INDOORS.sky, indoors);
    this.fill.groundColor.copy(hour.earth).lerp(INDOORS.earth, indoors);
    // With beams worked out through the air there is less mist to paint on the surfaces themselves.
    day.airThick.value.set(1 - indoors, hour.mist * (1 - indoors) * (small ? 1 : 0.4));
    (this.materials.glass as T.MeshBasicMaterial).color.copy(GLASS).multiplyScalar(T.MathUtils.lerp(hour.glass, 1, indoors));
    this.since += dt;
    let turned = false;
    if (!isIn && this.since > 0.09 && this.cast.angleTo(hour.from) > (small ? 0.02 : 0.004)) {
      this.since = 0;
      this.cast.copy(hour.from);
      this.moonlight.position.copy(this.moonlight.target.position).add(hour.from);
      this.moonlight.shadow.needsUpdate = this.renderer.shadowMap.needsUpdate = true;
      turned = true;
    }
    if (!isIn && this.near) {
      const onField = this.meadow.visible && camera.position.distanceTo(FIELD) < 190;
      const middle = onField ? this.meadow.localToWorld(new T.Vector3(0, TURF + 8, 0)) : p < 0.4 ? new T.Vector3(0, 0, 14) : camera.position.clone().addScaledVector(camera.getWorldDirection(new T.Vector3()).setY(0), 26);
      if (this.near.follow(middle, onField ? 84 : p < 0.4 ? 78 : 40, hour.from, turned)) this.renderer.shadowMap.needsUpdate = true;
    }
    this.light(p, w, dt, away || pier ? (place as "tower" | "field") : null);
    if (away) this.lamps[0].light.position.copy(camera.position).y += 0.9;
    inn.live(this.time);
    inn.candles(pair.state, this.time);
    if (this.flyers) {
      const { broom, atom, rings } = this.flyers;
      const round = (a: number, out: number, up: number) => new T.Vector3(Math.cos(a) * 8.5 * out, 7.6 + Math.sin(a * 2) * 0.7 + up, -31 + Math.sin(a) * 7 * out);
      const a = this.time * 0.42;
      broom.position.copy(round(a, 1, 0));
      const ahead = round(a + 0.05, 1, 0).sub(broom.position);
      broom.rotation.set(0.3, Math.atan2(-ahead.z, ahead.x), Math.atan2(ahead.y, Math.hypot(ahead.x, ahead.z)), "YXZ");
      atom.position.copy(round(a + 0.55 + Math.sin(this.time * 0.9) * 0.12, 1 + Math.sin(this.time * 1.7) * 0.08, Math.sin(this.time * 2.3) * 0.35));
      rings.forEach((ring, n) => (ring.rotation.z = this.time * (2.4 + n * 0.7)));
    }
    out.moving.live(this.time);
    if (room) room.live(this.time);
    for (const [name, mat] of Object.entries(this.materials)) if (name.startsWith("wire")) (mat as T.ShaderMaterial).uniforms.time.value = this.time;
    (this.materials.fire as T.ShaderMaterial).uniforms.time.value = this.time;
    day.time.value = this.time;
    this.sky.position.copy(camera.position);

    const { field } = this;
    if (field && field !== "coming" && this.meadow.visible) {
      field.live(this.time, dt, still, camera, playing);
      qubit.show?.(playing);
      const wet = field.skim();
      if (wet && !still) {
        const at = this.meadow.localToWorld(wet.clone());
        this.lake.touch(at.x, at.z, this.time, 1);
      }
    } else qubit.show?.(false);
    if (!isIn && p < 0.6) {
      this.odd = !this.odd;
      if (this.odd || still) {
        const fine = field && field !== "coming" ? field.fine : [];
        for (const o of fine) o.visible = false;
        this.lake.reflect(this.renderer, this.scene, camera);
        for (const o of fine) o.visible = true;
      }
    }
    this.film.render(this.scene, camera, { exposure: light, reach, dark: Math.max(this.blink * this.blink, tour?.dark ?? 0), bloom: 0.42, sun: this.moonlight, near: this.near?.light, ...(this.meadow.visible && field && field !== "coming" ? { isle: new T.Vector4(FIELD.x, FIELD.y + TURF, FIELD.z, 1), swift: still ? null : field.swift, fires: field.fires } : {}) });
    this.o.onFrame({ way: p, doors: p > 0.9 && stop < 1.3 && w < 0.02 ? this.doorsOnScreen() : [null, null, null, null], inRoom: w > 0.9 ? this.shown : null, sheets: this.overlay(stop, place, 1 - (tour?.dark ?? 0)) });
  }

  /** Send for the field when it is near, and let it be seen once it is there. */
  private look(stop: number, outdoors: boolean, dark: number) {
    const pier = this.sheets.findIndex((s) => s.place === "pier") + 2;
    const first = this.sheets.findIndex((s) => s.place === "field") + 2;
    if (first < 2) return;
    // From the last scroll in the tower on; the way back from the hall counts too. If it fails, it is tried again a little later.
    if (!this.field && this.prepared && stop > pier - 1.5 && stop < first + 2.5) void this.plant();
    const here = this.field !== null && this.field !== "coming";
    if (here && !this.grown) {
      const seen = outdoors && dark < 0.98 && new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse)).intersectsSphere(new T.Sphere(FIELD, 100));
      if (!seen) this.grown = true;
      // It came while someone was looking: a blink, and it is there.
      else if (this.blink < 0.9) this.blink = 1;
      else this.grown = true;
      if (this.grown) this.lit = "";
    }
    // From the pier it is behind you, so until you turn round it costs nothing.
    const off = stop - (first - 1);
    this.meadow.visible = this.grown && outdoors && off > 0.02;
    // The shadows are stretched to reach the field as well as the castle, once the pier's own stones are far below.
    if (this.wide !== (this.meadow.visible && off > 0.2)) {
      this.wide = !this.wide;
      const { shadow, target } = this.moonlight;
      target.position.set(...((this.wide ? [-95, 0, 100] : [30, 10, -10]) as [number, number, number]));
      target.updateMatrixWorld();
      Object.assign(shadow.camera, this.wide ? { left: -315, right: 315, top: 190, bottom: -190, near: -100, far: 620 } : { left: -175, right: 175, top: 135, bottom: -120, near: 20, far: 560 });
      shadow.camera.updateProjectionMatrix();
      this.cast.set(0, 0, 0);
      this.since = 1;
    }
  }

  /** Point the fixed set of lamps at whatever part of the castle the visitor is in. */
  private light(p: number, w: number, dt: number, wing: "tower" | "pier" | "field" | "library" | null) {
    const inRoom = this.shown !== null && w > 0.27;
    const zone = wing ?? (inRoom ? `room${this.shown}` : p > 0.57 ? "in" : "out");
    if (zone !== this.lit) {
      const field = this.field && this.field !== "coming" ? this.field.lamps : [];
      const list = wing === "field" ? field : wing ? this.beyond().lamps[wing] : inRoom ? this.rooms[this.shown!]!.lamps : zone === "in" ? (this.o.small ? INSIDE : [OUTSIDE[0], ...INSIDE]) : OUTSIDE;
      // Between the pier and the field nothing goes dark, so the lamps change over gently.
      const flown = this.lit === "pier" && zone === "field" || this.lit === "field" && zone === "pier";
      const now = !flown && (this.lit === "" || this.o.still || wing !== null || ["tower", "pier", "field", "library"].includes(this.lit));
      this.lit = zone;
      this.lamps.forEach((l, i) => {
        l.to = list[i] ?? null;
        l.frame = zone === "in" && i === 0 && !this.o.small ? "out" : zone;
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
    else if (l.frame === "field") this.meadow.localToWorld(l.light.position);
    else if (l.frame === "tower" || l.frame === "pier" || l.frame === "library") this.beyond().places[l.frame].localToWorld(l.light.position);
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
    if (this.field && this.field !== "coming") this.field.dispose();
    for (const m of Object.values(this.materials ?? {})) m.dispose();
    for (const t of this.textures) t.dispose();
    this.lake?.dispose();
    this.relief?.dispose();
    this.film.dispose();
    this.skylight?.dispose();
    this.worn?.dispose();
    this.near?.light.dispose();
    this.moonlight.dispose();
    this.renderer.dispose();
  }

  /** For taking stills: jump straight to a place. */
  jump(p: number, house: number | null = null, round = 0) {
    this.round = round;
    this.since = 1;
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
