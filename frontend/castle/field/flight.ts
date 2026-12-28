import * as T from "three";
import { OVAL, TURF, WATER_EDGE, beyond, height } from "../headland";
import { seeded } from "../kit";
import { RINGS, STAND, TOWERS, TOWER_OUT, railAt, round } from "./plan";

/** Everything that flies: the broom that has a mind of its own, the course of the game's ride, and the visitor's own free flight. No drawing here. */

const UP = new T.Vector3(0, 1, 0);
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** Out by the gate, down the cliff, a long skim over the water, and back up over the far side of the gate. */
const OUTING: [number, number, number][] = [[-4, TURF + 20, 34], [-2, TURF + 19, 56], [6, TURF + 6, 76], [22, 3, 92], [44, 0.75, 100], [66, 0.7, 98], [84, 1.6, 88], [70, TURF + 22, 82], [34, TURF + 34, 66], [8, TURF + 24, 44], [0, TURF + 14, 16]];

/**
 * The wild broom. It picks somewhere to go, changes its mind, dives, climbs, jinks to one side and now
 * and then rolls right over. It cannot turn on the spot: fast means wide turns, and it slows for tight ones.
 */
export class WildBroom {
  readonly pos = new T.Vector3(20, TURF + 12, 5);
  readonly dir = new T.Vector3(-1, 0, 0);
  roll = 0;
  speed = 14;
  /** Metres over the water while it skims the lake, otherwise nothing. */
  private to = new T.Vector3(-20, TURF + 9, 8);
  private left = 2;
  private want = 15;
  private outing = -1;
  private since = 0;
  private spin = 0;
  private r: () => number;

  constructor(seed: number) {
    this.r = seeded(seed);
  }

  private choose() {
    const { r, to, pos, dir } = this;
    if (this.outing >= 0 && ++this.outing < OUTING.length) {
      to.set(...OUTING[this.outing]);
      [this.left, this.want] = [6, this.outing > 2 && this.outing < 7 ? 27 : 19];
      return;
    }
    if (this.outing >= OUTING.length) [this.outing, this.since] = [-1, 0];
    if (this.since > 26 && pos.z > 0) {
      this.outing = 0;
      to.set(...OUTING[0]);
      [this.left, this.want] = [6, 18];
      return;
    }
    const k = r();
    if (k < 0.26) {
      // Through a hoop.
      const s = RINGS[Math.floor(r() * RINGS.length)];
      to.set(s.x, TURF + s.up, s.z);
      [this.left, this.want] = [5, 16 + r() * 8];
    } else if (k < 0.52) {
      // Something moved: hard over to one side, up or down.
      const side = new T.Vector3().crossVectors(dir, UP).normalize().multiplyScalar((r() < 0.5 ? -1 : 1) * (9 + r() * 12));
      to.copy(pos).addScaledVector(dir, 5).add(side);
      to.y += (r() - 0.5) * 20;
      [this.left, this.want] = [0.5 + r() * 0.7, 20 + r() * 8];
      if (r() < 0.45 && this.spin === 0) this.spin = r() < 0.5 ? 1 : -1;
    } else if (k < 0.62) {
      // It stops to look round.
      to.copy(pos).addScaledVector(dir, 10).add(new T.Vector3((r() - 0.5) * 12, 3, (r() - 0.5) * 12));
      [this.left, this.want] = [1 + r(), 3.5];
    } else {
      const a = r() * Math.PI * 2;
      const q = Math.sqrt(r()) * 0.8;
      to.set(Math.cos(a) * OVAL.x * q, TURF + 2.5 + r() ** 1.4 * 27, Math.sin(a) * OVAL.z * q);
      [this.left, this.want] = [2 + r() * 2, 11 + r() * 16];
    }
    const q = Math.hypot(to.x / OVAL.x, to.z / OVAL.z) / 0.84;
    if (q > 1) [to.x, to.z] = [to.x / q, to.z / q];
    to.y = clamp(to.y, TURF + 2.2, TURF + 31);
  }

  step(dt: number) {
    // Small steps, so that a slow frame does not throw it off its line.
    for (let left = Math.min(dt, 0.2); left > 1e-6; left -= 1 / 60) this.tick(Math.min(left, 1 / 60));
  }

  private tick(dt: number) {
    const { pos, dir, to } = this;
    this.since += dt;
    this.left -= dt;
    if (this.left <= 0 || pos.distanceTo(to) < (this.outing >= 0 ? 7 : 3.5)) this.choose();
    const aim = to.clone().sub(pos).normalize();
    const off = dir.angleTo(aim);
    // Down is fast and up is slow, and a tight turn costs speed.
    const want = clamp(this.want - dir.y * 9 - off * 4.5, 3.5, 32);
    this.speed += clamp(want - this.speed, -26 * dt, 17 * dt);
    const most = clamp(34 / Math.max(6, this.speed), 0.9, 3.4) * dt;
    const was = dir.clone();
    if (off > 1e-4) {
      const axis = new T.Vector3().crossVectors(dir, aim);
      if (axis.lengthSq() < 1e-8) axis.copy(UP);
      dir.applyAxisAngle(axis.normalize(), Math.min(off, most));
    }
    // Never straight up or down: it has a rider's sense of which way is up.
    dir.y = clamp(dir.y, -0.86, 0.86);
    dir.normalize();
    pos.addScaledVector(dir, this.speed * dt);
    const floor = (this.outing > 2 && this.outing < 8 ? Math.max(WATER_EDGE, height(pos.x, pos.z)) : Math.max(TURF, height(pos.x, pos.z)) + 1.6);
    if (pos.y < floor) {
      pos.y = floor;
      dir.y = Math.max(0.05, dir.y);
      dir.normalize();
    }
    // It banks as hard as it turns, and a roll goes all the way round.
    const turn = (Math.atan2(was.x * dir.z - was.z * dir.x, was.x * dir.x + was.z * dir.z) / dt) * this.speed;
    this.roll += (clamp(turn * 0.028, -1.35, 1.35) - this.roll) * (1 - Math.exp(-dt * 6));
    if (this.spin) {
      this.spin += Math.sign(this.spin) * dt * 1.5;
      if (Math.abs(this.spin) >= 2) this.spin = 0;
    }
  }

  /** The whole bank, a roll right over included. */
  get bank() {
    const k = this.spin ? Math.abs(this.spin) - 1 : 0;
    return this.roll + Math.sign(this.spin) * k * k * (3 - 2 * k) * Math.PI * 2;
  }
}

/** The course of the ride: once round the field, weaving in and out, with two long climbs and two dives that skim the grass. */
export function course(): T.CatmullRomCurve3 {
  const n = 40;
  return new T.CatmullRomCurve3(
    Array.from({ length: n }, (_, i) => {
      const t = (i / n) * Math.PI * 2;
      // From the gate, and to the left first.
      const [x, z] = round(90 + (i / n) * 360, 0.6 + 2.6 * Math.sin(t * 3 + 0.4));
      return new T.Vector3(x, TURF + 13.2 - 7.4 * Math.cos(t * 2 + 0.5) + 2.3 * Math.sin(t * 5), z);
    }),
    true,
    "centripetal",
  );
}

const POSTS = TOWERS.map((t) => { const [x, z] = round(t.a, TOWER_OUT); return { x, z, r: t.half + 2.4, top: TURF + t.tall + 6 }; });
/** What lies under a flyer: the ground, the water or the benches. */
export function under(x: number, z: number): number {
  const out = beyond(x, z);
  let y = Math.max(WATER_EDGE, height(x, z));
  if (out > 4.4 && out < 13.2) {
    const a = ((Math.atan2(z / OVAL.z, x / OVAL.x) * 180) / Math.PI + 360) % 360;
    const at = a < STAND.to - 360 ? a + 360 : a;
    if (at > STAND.from && at < STAND.to) y = Math.max(y, TURF + 1 + (railAt(at) * (out - 4.4)) / 7.6);
  }
  return y;
}

/** The visitor's own broom, going wherever they point it, but not through anything. */
export class Roamer {
  readonly pos = new T.Vector3();
  yaw = 0;
  pitch = 0;
  roll = 0;
  speed = 0;

  start(pos: T.Vector3, look: T.Vector3) {
    this.pos.copy(pos);
    const d = look.clone().sub(pos);
    this.yaw = Math.atan2(d.z, d.x);
    this.pitch = this.roll = this.speed = 0;
  }
  get dir() {
    return new T.Vector3(Math.cos(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), Math.sin(this.yaw) * Math.cos(this.pitch));
  }

  /** `lean` steers left and right and `lift` down and up, each from -1 to 1. */
  step(dt: number, lean: number, lift: number) {
    const { pos } = this;
    const soft = (v: number) => (Math.abs(v) < 0.08 ? 0 : (v - Math.sign(v) * 0.08) / 0.92);
    let [turn, rise] = [soft(lean) * 1.15, soft(lift) * 0.8];
    // Far out over the lake the wind brings you round again.
    const far = Math.hypot(pos.x, pos.z);
    if (far > 150) {
      const home = Math.atan2(-pos.z, -pos.x) - this.yaw;
      turn += Math.atan2(Math.sin(home), Math.cos(home)) * Math.min(2, (far - 150) / 25);
    }
    if (pos.y > 88) rise = Math.min(rise, (100 - pos.y) / 24);
    // Look a little way ahead, and pull up in time.
    const ahead = pos.clone().addScaledVector(this.dir, 9);
    const over = Math.max(under(ahead.x, ahead.z) - ahead.y, under(pos.x, pos.z) - pos.y) + 2.4;
    if (over > 0) rise = Math.max(rise, Math.min(1.1, over * 0.24));
    this.yaw += turn * dt;
    this.pitch += (rise - this.pitch) * (1 - Math.exp(-dt * 2.6));
    this.roll += (turn * 0.36 - this.roll) * (1 - Math.exp(-dt * 3.5));
    this.speed += (15 - this.pitch * 9 - this.speed) * (1 - Math.exp(-dt * 1.2));
    pos.addScaledVector(this.dir, this.speed * dt);
    for (const p of POSTS) {
      const [dx, dz] = [pos.x - p.x, pos.z - p.z];
      const d = Math.hypot(dx, dz);
      if (pos.y < p.top && d < p.r) {
        pos.x = p.x + (dx / (d || 1)) * p.r;
        pos.z = p.z + (dz / (d || 1)) * p.r;
      }
    }
    // Last, since a tower may have pushed it over higher ground.
    pos.y = Math.max(pos.y, under(pos.x, pos.z) + 1.1);
  }
}
