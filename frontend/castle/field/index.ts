import * as T from "three";
import { makeBroom } from "../broom";
import { airy, day, hour } from "../day";
import { TURF, height } from "../headland";
import { Mason, rest } from "../kit";
import type { Materials } from "../materials";
import { ENOUGH, PAIRS, qubit } from "../qubit";
import { notice, noticeMaterials } from "../notice";
import type { Lamp } from "../rooms";
import type { Spot } from "../wing";
import { fieldAir } from "./air";
import { ghost, tie } from "./atom";
import { DYES, banners, drapes, hangings, pennants, type Hung } from "./cloth";
import { crowd } from "./crowd";
import { Roamer, WildBroom, course } from "./flight";
import { makeMeadow } from "./meadow";
import { FIRES, GATE_PIERS, RINGS, TOWERS } from "./plan";
import { hoop } from "./rings";
import { baskets, lanterns, stands } from "./stands";
import { loadScans, stone, timber } from "./surfaces";
import { card, gilded } from "./ticket";
import { tower } from "./towers";

/**
 * The flying field: a stadium of timber and cloth on a table of rock in the lake. This file puts the
 * parts together and moves them on each frame; every part is built in a file of its own beside it, and
 * the sizes are all in `plan.ts`. Fetched only once a visitor is on the way there.
 */

const TEAL = new T.Color("#7ff5e4");
const GOLD = new T.Color("#ffc65a");
const smooth = (k: number) => k * k * (3 - 2 * k);
/** Metres a second; how far each side of the course the two places are; how far on the next pair appears; and how near is a catch. */
const RIDE = { pace: 14.5, wide: 3.1, on: 46, near: 2.5 };
/** Seconds from the board to the saddle, and back. */
const MOUNT = 1.8;

export type Field = {
  group: T.Group;
  /** Too fine to see in the lake, so left out of its mirror. */
  fine: T.Object3D[];
  lamps: Lamp[];
  textures: T.Texture[];
  /** Move the ride on, and say where the rider's eye is, in the world: `k` is 0 at the board and 1 in the saddle. */
  ride(dt: number, playing: boolean): { k: number; pos: T.Vector3; look: T.Vector3; roll: number };
  /** Where the wild broom touches the lake, in the field's frame, while it does. */
  skim(): T.Vector3 | null;
  /** Tops of the fires, in the world: the air shimmers over them. */
  fires: T.Vector3[];
  /** The brooms, which move fast enough to blur. */
  swift: T.Object3D;
  /** `playing` is true at the board, the one place the atom comes out. */
  live(time: number, dt: number, still: boolean, camera: T.PerspectiveCamera, playing: boolean): void;
  dispose(): void;
};

export async function makeField(materials: Materials, spots: { ticket: Spot | null; board: Spot | null }, small: boolean): Promise<Field> {
  const loader = new T.TextureLoader();
  const [scans, turf, bark, barkNormal] = await Promise.all([loadScans(small), ...["/castle/turf.webp", "/magic/bark.webp", "/magic/bark-normal.webp"].map((f) => loader.loadAsync(f))]);
  turf.anisotropy = small ? 4 : 8;
  const group = new T.Group();
  const m = new Mason();

  const made = { ...noticeMaterials(small), oak: timber(scans, "#fbf0dc"), oakDark: timber(scans, "#c0b4a4"), block: stone(scans, small), coal: airy(new T.MeshBasicMaterial({ color: new T.Color(2.6, 0.5, 0.08) })) };
  const metal = (made as Record<string, T.Material>).bronze;
  const flags = banners(small, m);
  group.add(flags.mesh);
  await rest();
  const rings = RINGS.map((s) => {
    const { group: g, ring } = hoop(m, s, metal, small);
    group.add(g);
    return ring;
  });

  const hung: Hung[] = [];
  for (const t of TOWERS) {
    tower(m, t, hung, small);
    await rest();
  }
  await stands(m, hung);
  await rest();
  const cloth = hangings();
  await rest();
  group.add(drapes(small, hung, cloth), pennants(cloth), lanterns(m));
  baskets(m);
  await rest();

  const clear: { x: number; z: number; r: number }[] = [...flags.posts, ...RINGS.map(({ x, z }) => ({ x, z, r: 1.7 }))];
  const { board, ticket } = spots;
  const lit0 = board ? notice(m, board, { low: height(board.at.x, board.at.z) }) : null;
  if (board) clear.push({ x: board.at.x, z: board.at.z, r: 1.1 });
  for (const [x, z] of GATE_PIERS) clear.push({ x, z, r: 1.4 });
  const dyes = Object.fromEntries(DYES.map((c, i) => [`dye${i}`, airy(new T.MeshStandardMaterial({ color: new T.Color(c).multiplyScalar(0.5), roughness: 0.95, side: T.DoubleSide, envMapIntensity: 0.7 }))]));
  const built = await m.buildSlowly({ ...materials, ...made, ...dyes });
  built.traverse((o) => {
    if (o instanceof T.Mesh && o.name !== "glass") o.castShadow = o.receiveShadow = true;
  });
  group.add(built);
  await rest();

  const meadow = await makeMeadow(turf, scans, small, clear);
  const people = crowd(small);
  const air = fieldAir(small);
  // First only how far away everything solid is: then no timber, stone or grass is painted that something nearer will hide.
  const depth = new T.MeshBasicMaterial({ colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 });
  const solids = [...built.children, ...meadow.group.children].filter((o): o is T.Mesh => o instanceof T.Mesh && !(o instanceof T.InstancedMesh) && !(o.material as T.Material).transparent && (o.material as T.Material).side === T.FrontSide);
  const first = solids.map((o) => {
    const mesh = new T.Mesh(o.geometry, depth);
    mesh.renderOrder = -10;
    return mesh;
  });
  group.add(...first, meadow.group, people.mesh, ...air);
  await rest();

  const textures: T.Texture[] = [turf, bark, barkNormal, flags.map, cloth, ...Object.values(scans)];
  let gold: T.MeshStandardMaterial | null = null;
  if (ticket) {
    const face = gilded(ticket.h / ticket.w);
    textures.push(face);
    // Real gold leaf, that also gives back enough of its own light for its words to be read at any hour.
    gold = airy(new T.MeshStandardMaterial({ map: face, color: "#c4b08a", metalness: 0.55, roughness: 0.34, emissive: "#fff", emissiveMap: face, envMapIntensity: 0.9 }));
    const mesh = new T.Mesh(card(ticket.w, ticket.h), gold);
    mesh.position.copy(ticket.at);
    mesh.rotation.y = ticket.ry;
    group.add(mesh);
  }

  const broom = makeBroom(bark, barkNormal);
  broom.scale.setScalar(1.35);
  broom.traverse((o) => {
    if (o instanceof T.Mesh && !o.material.userData.airy) airy((o.material.userData.airy = true, o.material as T.Material));
  });
  // A little light of its own, or by night its rider could not see the handle.
  broom.traverse((o) => {
    if (o instanceof T.Mesh && o.material.map) Object.assign(o.material, { emissive: new T.Color("#5a3a20"), emissiveMap: o.material.map, emissiveIntensity: 0.55 });
  });
  group.add(broom);
  const wild = new WildBroom(4);
  const roamer = new Roamer();

  const loop = course();
  const lapLong = loop.getLength();
  /** Where the rider is along the course and across it, how high the saddle is mounted (0 to 1), and where the next pair waits. */
  const rider = { s: 0, x: 0, k: 0, gate: 0, pair: -1, roll: 0, told: false, roam: false };
  const seat = { pos: new T.Vector3(), ahead: new T.Vector3(), side: new T.Vector3() };
  /** A point of the course: `s` metres along it, `x` across. */
  const onCourse = (s: number, x: number, to: T.Vector3) => {
    const u = (((s / lapLong) % 1) + 1) % 1;
    loop.getPointAt(u, to);
    loop.getTangentAt(u, seat.side);
    return to.add(seat.side.set(-seat.side.z, 0, seat.side.x).normalize().multiplyScalar(x));
  };
  const ride: Field["ride"] = (dt, playing) => {
    const on = qubit.riding && playing;
    if (on && rider.k === 0) {
      rider.roam = qubit.roam;
      // Up from beside the notice, facing the castle.
      roamer.start(new T.Vector3(3, TURF + 5, 22), new T.Vector3(0, TURF + 7, 0));
    }
    if (on && rider.k === 0) Object.assign(rider, { s: 0, x: 0, roll: 0, gate: RIDE.on * 1.35, pair: qubit.now.pair, told: false });
    rider.k = Math.min(1, Math.max(0, rider.k + ((on ? 1 : -1) * dt) / MOUNT));
    if (rider.roam && rider.k > 0) {
      roamer.step(on ? dt * (0.3 + 0.7 * rider.k) : 0, qubit.lean, qubit.lift);
      const pos = group.localToWorld(roamer.pos.clone().add(new T.Vector3(0, 0.72, 0)));
      const look = group.localToWorld(roamer.pos.clone().addScaledVector(roamer.dir, 12));
      return { k: smooth(rider.k), pos, look, roll: -roamer.roll };
    }
    if (rider.k > 0) {
      const { now } = qubit;
      // Faster downhill, slower up.
      loop.getTangentAt((((rider.s / lapLong) % 1) + 1) % 1, seat.side);
      rider.s += RIDE.pace * (1 - 0.6 * seat.side.y) * dt * (0.35 + 0.65 * rider.k);
      const want = on ? qubit.lean * (RIDE.wide + 0.5) : 0;
      const was = rider.x;
      rider.x += (want - rider.x) * (1 - Math.exp(-dt * 3.4));
      rider.roll += (((rider.x - was) / Math.max(dt, 0.001)) * 0.045 - rider.roll) * (1 - Math.exp(-dt * 5));
      // Each new pair waits further on.
      if (now.pair !== rider.pair) {
        rider.pair = now.pair;
        rider.gate = rider.s + RIDE.on;
        rider.told = false;
      }
      // Told once: the page answers a moment later, with a new pair or a caught one.
      if (on && !rider.told && now.is === "both" && rider.s >= rider.gate) {
        rider.told = true;
        qubit.pass?.(Math.abs(Math.abs(rider.x) - RIDE.wide) < RIDE.near && Math.abs(rider.x) > 0.7);
      }
    }
    onCourse(rider.s, rider.x, seat.pos);
    onCourse(rider.s + 15, rider.x * 0.75, seat.ahead);
    const pos = group.localToWorld(seat.pos.clone().add(new T.Vector3(0, 0.72, 0)));
    const look = group.localToWorld(seat.ahead.clone().add(new T.Vector3(0, -1.5, 0)));
    // The loop always turns the same way, so the rider always leans in a little.
    return { k: smooth(rider.k), pos, look, roll: -rider.roll - 0.07 };
  };

  const ghosts = [ghost(), ghost()];
  const wave = tie();
  group.add(...ghosts.map((g) => g.group), wave);
  const solid = [0, 0];
  const colours = [TEAL.clone(), TEAL.clone()];
  let [shown, lit, fresh] = [-1, 0, 0];
  let was = qubit.now.is;
  const v = new T.Vector3();

  const live: Field["live"] = (time, dt, still, camera, playing) => {
    const ease = (k: number) => (still ? 1 : 1 - Math.exp(-dt * k));
    // Glowing things need less light of their own by night than against a bright sky.
    const shine = T.MathUtils.lerp(2.3, 1.45, day.airNight.value);
    rings.forEach((ring, i) => {
      ring.warm += ((qubit.now.caught > i ? 1 : 0) - ring.warm) * ease(3);
      ring.light.color.copy(TEAL).lerp(GOLD, ring.warm).multiplyScalar(shine * (1 + ring.warm * 0.6));
      for (const b of ring.beads) b.at.position.set(Math.cos(time * b.pace + i) * b.r, Math.sin(time * b.pace + i) * b.r, 0);
    });
    lit += ((qubit.now.caught >= ENOUGH ? 1 : 0) - lit) * ease(1.6);
    if (gold) {
      // The ticket takes the light of the hour, and never so little that its words are hard to read.
      const by = 0.62 + 0.3 * Math.min(1, hour.power / 9);
      gold.emissiveIntensity = by * (0.1 + 0.5 * Math.sqrt(day.airNight.value) + lit * 0.6 * (0.75 + 0.12 * Math.sin(time * 2.2)));
    }

    // The whole crowd is up for a moment after a catch.
    people.cheer.value += ((qubit.now.is === "settled" || qubit.now.is === "won" ? 1 : 0) - people.cheer.value) * (still ? 1 : 1 - Math.exp(-dt * (qubit.now.is === "both" ? 0.9 : 5)));
    if (!still) wild.step(dt);
    broom.position.copy(wild.pos);
    const here = wild.dir.clone();
    let bank = wild.bank;
    if (rider.k > 0) {
      // Under the rider: the handle runs out ahead of the eye.
      if (rider.roam) {
        here.copy(roamer.dir);
        broom.position.copy(roamer.pos).addScaledVector(here, 0.95);
        bank = roamer.roll;
      } else {
        onCourse(rider.s + 0.95, rider.x, broom.position);
        here.copy(seat.ahead).sub(seat.pos).normalize();
        bank = rider.roll;
      }
      broom.position.y -= 0.12;
    }
    broom.rotation.set(bank, Math.atan2(-here.z, here.x), Math.asin(here.y), "YZX");

    // The atom.
    const now = qubit.now;
    const upright = camera.aspect < 1.25;
    const pairs = upright ? PAIRS.upright : PAIRS.wide;
    const pair = pairs[now.pair % pairs.length];
    if (now.pair !== shown || now.is !== was) {
      was = now.is;
      if (now.pair === shown) solid[0] = solid[1] = now.is === "settled" ? 0.6 : solid[0];
      shown = now.pair;
      fresh = 0;
      if (now.is === "both") solid.fill(0);
    }
    fresh += dt;
    const deep = upright ? 13 : 15;
    ghosts.forEach((g, i) => {
      // Set in the air before the visitor, wherever the camera has settled.
      v.set(pair[i][0] * 2 - 1, 1 - pair[i][1] * 2, 0.5).unproject(camera).sub(camera.position).normalize();
      v.multiplyScalar(deep / Math.max(0.2, v.dot(camera.getWorldDirection(new T.Vector3())))).add(camera.position);
      group.worldToLocal(v);
      const flying = rider.k > 0;
      // On the ride they wait on the course; one that is caught flies on ahead of the broom for a moment.
      if (flying && now.is === "settled") onCourse(rider.s + 7 + fresh * 5, rider.x, v).add(new T.Vector3(0, -0.5 + fresh * 0.5, 0));
      else if (flying) onCourse(rider.gate, i ? RIDE.wide : -RIDE.wide, v).add(new T.Vector3(0, 0.3, 0));
      if (!still) v.y += Math.sin(time * 1.3 + i * 2.4) * 0.12;
      g.group.position.copy(v);
      const both = now.is === "both" ? 0.62 + (still ? 0 : 0.14 * Math.sin(time * 6.1 + i * Math.PI)) : now.is === "settled" && now.found === i ? 1.5 : 0;
      solid[i] += ((playing && !(rider.roam && rider.k > 0) ? both : 0) - solid[i]) * ease(now.is === "settled" ? 9 : 4);
      colours[i].copy(TEAL).lerp(GOLD, now.is === "settled" ? 1 : 0);
      g.set(solid[i], colours[i]);
      g.group.scale.setScalar((flying ? (now.is === "settled" ? 0.6 : 1.5) : upright ? 0.72 : 0.95) * (now.is === "settled" ? 1.12 : 1));
      g.spin.forEach((s, n) => (s.rotation.z = time * (2.1 + n * 0.6)));
    });
    wave.material.uniforms.a.value.copy(ghosts[0].group.position);
    wave.material.uniforms.b.value.copy(ghosts[1].group.position);
    wave.material.uniforms.much.value = now.is === "both" ? Math.min(...solid) * 1.5 : 0;
  };

  // The notice comes first: a phone has lamps for only some of these.
  const lamps: Lamp[] = [
    ...(lit0 ? [lit0] : []),
    ...FIRES.map((f, i): Lamp => ({ at: [f.x, TURF + f.y + 1, f.z], colour: "#ff9440", power: i < 2 ? 90 : 190, reach: i < 2 ? 24 : 34, flicker: true })),
  ];
  return {
    group,
    fine: [...first, ...meadow.fine, people.mesh, ...air],
    swift: broom,
    get fires() {
      return FIRES.map((f) => group.localToWorld(new T.Vector3(f.x, TURF + f.y + 0.7, f.z)));
    },
    skim: () => (rider.k > 0 ? (rider.roam && roamer.pos.y < 2.6 ? roamer.pos : null) : wild.pos.y < 2.2 ? wild.pos : null),
    lamps,
    textures,
    ride,
    live,
    dispose() {
      for (const t of textures) t.dispose();
      const own = new Set<T.Material>();
      group.traverse((o) => { if (o instanceof T.Mesh && !Object.values(materials).includes(o.material)) own.add(o.material); });
      for (const o of own) o.dispose();
    },
  };
}
