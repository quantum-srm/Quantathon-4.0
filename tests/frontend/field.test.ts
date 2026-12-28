import * as T from "three";
import { describe, expect, it } from "vitest";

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
      expect(height(c * 110, s * 90)).toBeLessThan(0);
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
