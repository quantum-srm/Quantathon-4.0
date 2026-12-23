import { describe, expect, it } from "vitest";

import { createLimiter } from "@/backend/ratelimit";

describe("createLimiter", () => {
  it("allows up to the limit inside the window, then refuses", () => {
    const l = createLimiter(3, 1000);
    expect([1, 2, 3, 4].map(() => l.hit("a", 0))).toEqual([true, true, true, false]);
  });

  it("counts each key separately", () => {
    const l = createLimiter(1, 1000);
    expect(l.hit("a", 0)).toBe(true);
    expect(l.hit("b", 0)).toBe(true);
    expect(l.hit("a", 1)).toBe(false);
  });

  it("forgets hits older than the window", () => {
    const l = createLimiter(1, 1000);
    expect(l.hit("a", 0)).toBe(true);
    expect(l.hit("a", 500)).toBe(false);
    expect(l.hit("a", 1001)).toBe(true);
  });

  it("does not count refused attempts against the window", () => {
    const l = createLimiter(1, 1000);
    l.hit("a", 0);
    for (let t = 100; t < 900; t += 100) l.hit("a", t);
    expect(l.hit("a", 1001)).toBe(true);
  });
});
