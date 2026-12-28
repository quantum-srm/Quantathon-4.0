import * as T from "three";

/**
 * Looking about. A drag turns the visitor's head at any stop, and scrolling on brings it gently back.
 * When nothing has moved for a while the view begins to drift round what it is looking at, so that
 * a still page still shows its depth.
 */
const UP = new T.Vector3(0, 1, 0);
/** Seconds of stillness before the drift sets in, and seconds for one swing there and back. */
const [WAIT, SWING] = [2.2, 24];

export class Gaze {
  private want = new T.Vector2();
  private at = new T.Vector2();
  private held = false;
  private still = 0;
  private much = 0;
  private clock = 0;
  /** True while someone is reading or about to press something: words must not slide away under a pointer. */
  reading = false;
  /** How far the head may turn each way here, in radians. */
  reach = 0.6;

  /** Turn by a share of the picture's width and height. */
  drag(dx: number, dy: number) {
    this.held = true;
    this.still = 0;
    this.want.x += dx * 1.7;
    this.want.y = Math.min(0.62, Math.max(-0.5, this.want.y + dy * 1.1));
    if (this.reach < Math.PI) this.want.x = Math.min(this.reach, Math.max(-this.reach, this.want.x));
  }
  drop() {
    this.held = false;
    // The short way back, however many times they have turned round.
    const round = Math.round(this.want.x / (Math.PI * 2)) * Math.PI * 2;
    this.want.x -= round;
    this.at.x -= round;
  }
  /** True while the picture is being moved by hand, and has to keep up. */
  get busy() {
    return this.held || this.want.distanceTo(this.at) > 0.002;
  }

  /** `moving`: the page is being scrolled, or something else has the camera. `drift` is false where the picture has to hold still. */
  step(dt: number, moving: boolean, drift: boolean) {
    if (moving && !this.held) this.want.multiplyScalar(Math.exp(-dt * 5));
    if (this.reach < Math.PI) this.want.x = Math.min(this.reach, Math.max(-this.reach, this.want.x));
    this.at.lerp(this.want, 1 - Math.exp(-dt * 9));
    this.still = moving || this.held ? 0 : this.still + dt;
    const on = drift && !this.reading && this.still > WAIT ? 1 : 0;
    this.much += (on - this.much) * (1 - Math.exp(-dt * (on ? 0.7 : 3)));
    if (this.much > 0.002) this.clock += dt;
    else this.clock = 0;
  }

  /** Swing the eye round what it looks at: by `angle` at most, and never more than `most` metres. */
  sway(pos: T.Vector3, look: T.Vector3, angle: number, most: number) {
    if (this.much < 0.003) return;
    const arm = pos.clone().sub(look);
    const a = Math.min(angle, most / Math.max(0.5, arm.length())) * this.much;
    const t = (this.clock / SWING) * Math.PI * 2;
    arm.applyAxisAngle(UP, Math.sin(t) * a);
    pos.copy(look).add(arm);
    pos.y += Math.sin(t * 0.63) * Math.min(most * 0.22, arm.length() * a * 0.3) * this.much;
  }
  turn(camera: T.Camera) {
    if (this.at.lengthSq() < 1e-7) return;
    camera.rotateOnWorldAxis(UP, this.at.x);
    camera.rotateX(this.at.y);
  }
}
