import { describe, expect, it } from "vitest";

import { loadConfig } from "@/backend/config";
import { parseState } from "@/backend/state";

describe("loadConfig", () => {
  const good = { QUANTUM_API_BASE: "https://club.example", EVENT_API_KEY: "sqev_abc" };

  it("reads the settings and defaults the slug", () => {
    expect(loadConfig(good)).toMatchObject({ apiBase: "https://club.example", key: "sqev_abc", slug: "quantathon-4-0" });
  });
  it("is null without a key, without a base, or with something that is not an event key", () => {
    expect(loadConfig({ QUANTUM_API_BASE: "https://club.example" })).toBeNull();
    expect(loadConfig({ EVENT_API_KEY: "sqev_abc" })).toBeNull();
    expect(loadConfig({ ...good, EVENT_API_KEY: "sqai_other" })).toBeNull();
  });
  it("carries the optional bot-check secret", () => {
    expect(loadConfig({ ...good, TURNSTILE_SECRET_KEY: "s" })?.turnstileSecret).toBe("s");
  });
});

describe("parseState", () => {
  const body = {
    ok: true, title: "Quantathon 4.0", startsAt: "2027-03-16T22:00:00.000Z", endsAt: null, venue: "TP / TP2",
    registrationOpensAt: null, registrationClosesAt: "2027-03-07T00:30:00.000Z", open: true,
    teamSize: { min: 2, max: 4 }, spotsLeft: null, waitlist: false,
  };
  it("reads the brochure and poster addresses the main site gives, and nothing when they are missing", () => {
    const files = { brochureUrl: "https://club.example/api/events/q/brochure", posterUrl: "https://club.example/api/events/q/poster" };
    expect(parseState({ ...body, ...files })).toMatchObject(files);
    expect(parseState(body)).toMatchObject({ brochureUrl: null, posterUrl: null });
  });
  it("reads whether the poster is an image or a PDF, and ignores any other value", () => {
    expect(parseState({ ...body, posterType: "pdf" })).toMatchObject({ posterType: "pdf" });
    expect(parseState({ ...body, posterType: "image" })).toMatchObject({ posterType: "image" });
    expect(parseState({ ...body, posterType: "<script>" })).toMatchObject({ posterType: null });
    expect(parseState(body)).toMatchObject({ posterType: null });
  });
  it("drops an address that is not a plain http(s) link, so nothing odd reaches an img or a link", () => {
    const r = parseState({ ...body, brochureUrl: "javascript:alert(1)", posterUrl: "data:image/png;base64,AAAA" });
    expect(r).toMatchObject({ brochureUrl: null, posterUrl: null });
  });
  it("reads a good answer", () => {
    expect(parseState(body)).toMatchObject({ title: "Quantathon 4.0", open: true, teamSize: { min: 2, max: 4 }, venue: "TP / TP2" });
  });
  it("keeps the reason a closed event gave", () => {
    expect(parseState({ ...body, open: false, reason: "NOT_YET_OPEN" })).toMatchObject({ open: false, reason: "NOT_YET_OPEN" });
  });
  it("is null for a refusal, junk, or an event with no team limit", () => {
    expect(parseState({ ok: false })).toBeNull();
    expect(parseState(null)).toBeNull();
    expect(parseState("x")).toBeNull();
    expect(parseState({ ...body, teamSize: { min: 1, max: null } })).toBeNull();
  });
  it("never lets the maximum fall below the minimum", () => {
    expect(parseState({ ...body, teamSize: { min: 5, max: 3 } })?.teamSize).toEqual({ min: 5, max: 5 });
  });
});
