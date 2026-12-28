import * as T from "three";
import { describe, expect, it } from "vitest";

import { Roamer, WildBroom, course, under } from "@/frontend/castle/field/flight";
import { TOWERS, TOWER_OUT, round } from "@/frontend/castle/field/plan";
import { BOARD, FIELD, OVAL, TURF, beyond, flight, height } from "@/frontend/castle/headland";
import { ENOUGH, PAIRS, START, play, type Game } from "@/frontend/castle/qubit";

const catchOne = (g: Game, found: 0 | 1) => play(play(g, { do: "measure", found }), { do: "next" });

describe("Catch the qubit", () => {
  it("keeps its answer once measured, and counts it once", () => {
    const once = play(START, { do: "measure", found: 1 });
    expect(once).toMatchObject({ is: "settled", found: 1, caught: 1, zeros: 0 });
    expect(play(once, { do: "measure", found: 0 })).toEqual(once);
  });

  it("is in two places again after each catch, somewhere new", () => {
    expect(catchOne(START, 0)).toMatchObject({ is: "both", found: null, caught: 1, zeros: 1, pair: START.pair + 1 });
  });

  it("does not count one that got away", () => {
    expect(play(START, { do: "next" })).toMatchObject({ is: "both", caught: 0, pair: START.pair + 1 });
  });

  it("is won at the last catch and not before, and can be played again", () => {
    let g = START;
    for (let i = 0; i < ENOUGH - 1; i++) g = catchOne(g, i === 0 ? 0 : 1);
    expect(g.is).toBe("both");
    g = catchOne(g, 1);
    expect(g).toMatchObject({ is: "won", caught: ENOUGH, zeros: 1 });
    expect(play(g, { do: "next" })).toEqual(g);
    expect(play(g, { do: "again" })).toMatchObject({ is: "both", caught: 0, zeros: 0 });
  });

  it("always has 0 on the left, on the picture, and far enough from 1 to tap", () => {
    expect(PAIRS.upright).toHaveLength(PAIRS.wide.length);
    for (const [zero, one] of [...PAIRS.wide, ...PAIRS.upright]) {
      expect(one[0] - zero[0]).toBeGreaterThan(0.2);
      for (const at of [...zero, ...one]) expect(at > 0.1 && at < 0.95).toBe(true);
    }
  });
});

describe("the flying field", () => {
  it("is level turf inside, above the lake as far as the outside of the towers, and an island", () => {
    for (let a = 0; a < 360; a += 5) {
      const [c, s] = [Math.cos((a * Math.PI) / 180), Math.sin((a * Math.PI) / 180)];
      expect(Math.abs(height(c * OVAL.x * 0.9, s * OVAL.z * 0.9) - TURF)).toBeLessThan(0.15);
      expect(height(c * (OVAL.x + 18), s * (OVAL.z + 18))).toBeGreaterThan(0.8);
      // The crags stand out past the old shore, so the open lake begins further off.
      expect(height(c * 200, s * 150)).toBeLessThan(0);
    }
    expect(beyond(OVAL.x + 5, 0)).toBeCloseTo(5);
    expect(beyond(BOARD.x, BOARD.z)).toBeGreaterThan(0);
  });

  it("is reached from the pier without a jump, clear of the water, looking at the same things at both ends", () => {
    const from = { pos: new T.Vector3(20, -40, 190), look: new T.Vector3(20, -40, 180) };
    const to = { pos: FIELD.clone().add(new T.Vector3(-18, 9, 26)), look: FIELD.clone().add(new T.Vector3(-10, 9, 20)) };
    const steps = Array.from({ length: 401 }, (_, i) => flight(from, to, i / 400));
    const way = (p: { pos: T.Vector3; look: T.Vector3 }) => p.look.clone().sub(p.pos).normalize();
    expect(steps[0].pos.distanceTo(from.pos)).toBeLessThan(0.01);
    expect(steps[400].pos.distanceTo(to.pos)).toBeLessThan(0.01);
    expect(way(steps[0]).angleTo(way(from))).toBeLessThan(0.01);
    expect(way(steps[400]).angleTo(way(to))).toBeLessThan(0.01);
    for (let i = 1; i <= 400; i++) {
      expect(steps[i].pos.distanceTo(steps[i - 1].pos)).toBeLessThan(3);
      expect(way(steps[i]).angleTo(way(steps[i - 1]))).toBeLessThan(0.05);
      expect(steps[i].pos.y).toBeGreaterThan(FIELD.y + 2);
    }
  });
});

describe("flying", () => {
  it("sends the wild broom about without a pattern, but never into the ground or out of sight", () => {
    const b = new WildBroom(4);
    const [turns, speeds, heights]: [number[], number[], number[]] = [[], [], []];
    let was = b.dir.clone();
    for (let i = 0; i < 240 * 60; i++) {
      const before = b.pos.clone();
      b.step(1 / 60);
      expect(b.pos.distanceTo(before)).toBeLessThan(1);
      expect(b.pos.y).toBeGreaterThan(Math.max(0, height(b.pos.x, b.pos.z)));
      expect(Math.hypot(b.pos.x, b.pos.z)).toBeLessThan(150);
      if (i % 30 === 0) {
        turns.push(Math.sign(was.x * b.dir.z - was.z * b.dir.x));
        speeds.push(b.speed);
        heights.push(b.pos.y);
        was = b.dir.clone();
      }
    }
    // A lap would turn the same way for ever, at one speed.
    expect(turns.filter((t, i) => i > 0 && t !== turns[i - 1]).length).toBeGreaterThan(60);
    expect(Math.max(...speeds) - Math.min(...speeds)).toBeGreaterThan(15);
    expect(Math.min(...heights)).toBeLessThan(2.2);
    expect(Math.max(...heights)).toBeGreaterThan(TURF + 20);
  });

  it("takes the ride well over the grass and inside the towers, with climbs and dives", () => {
    const at = course().getSpacedPoints(600);
    const posts = TOWERS.map((t) => ({ at: round(t.a, TOWER_OUT), r: t.half }));
    for (const p of at) {
      expect(p.y - under(p.x, p.z)).toBeGreaterThan(2);
      for (const { at: [x, z], r } of posts) expect(Math.hypot(p.x - x, p.z - z)).toBeGreaterThan(r + 3);
    }
    const high = at.map((p) => p.y);
    expect(Math.max(...high) - Math.min(...high)).toBeGreaterThan(12);
  });

  it("lets a visitor fly anywhere, but not through the ground, the stands or a tower, nor away for good", () => {
    for (let a = 0; a < 360; a += 24)
      for (const lift of [-1, 0, 1]) {
        const v = new Roamer();
        v.start(new T.Vector3(0, TURF + 5, 0), new T.Vector3(Math.cos(a), TURF + 5, Math.sin(a)));
        for (let i = 0; i < 40 * 30; i++) {
          v.step(1 / 30, i % 300 < 40 ? 1 : 0, lift);
          expect(v.pos.y).toBeGreaterThan(under(v.pos.x, v.pos.z) + 1);
          expect(v.pos.y).toBeLessThan(110);
          expect(Math.hypot(v.pos.x, v.pos.z)).toBeLessThan(260);
          for (const t of TOWERS) {
            const [x, z] = round(t.a, TOWER_OUT);
            if (v.pos.y < TURF + t.tall) expect(Math.hypot(v.pos.x - x, v.pos.z - z)).toBeGreaterThan(t.half);
          }
        }
      }
  });
});
