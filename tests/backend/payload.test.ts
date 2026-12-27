import { describe, expect, it } from "vitest";

import { messageFor, registerSchema, TRACKS, toApiBody, type RegisterInput } from "@/backend/payload";

const member = (email: string, over: Partial<RegisterInput["members"][number]> = {}) => ({
  name: "Ada Lovelace",
  email,
  organisation: "SRM Institute",
  phone: "",
  ...over,
});

const input = (over: Partial<RegisterInput> = {}): RegisterInput => ({
  externalId: "abcdef12-3456-7890-abcd-ef1234567890",
  teamName: "  Qubit Breakers ",
  track: "Quantum Algorithms",
  members: [member("ada@x.org"), member("bob@x.org", { name: "Bob" })],
  consent: true,
  website: "",
  turnstileToken: "",
  ...over,
});

describe("registerSchema", () => {
  it("accepts a normal team and trims it", () => {
    const r = registerSchema.safeParse(input());
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.teamName).toBe("Qubit Breakers");
  });

  it.each([["none", ""], ["one that does not exist", "Quantum Cooking"], ["a missing one", undefined]])("asks for a track when given %s", (_name, track) => {
    const r = registerSchema.safeParse(input({ track: track as never }));
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]).toMatchObject({ path: ["track"], message: "Choose a track for your team" });
  });

  it("requires the consent box", () => {
    expect(registerSchema.safeParse(input({ consent: false as unknown as true })).success).toBe(false);
  });

  it("refuses an id that is not safe in a URL path", () => {
    expect(registerSchema.safeParse(input({ externalId: "bad id/1" })).success).toBe(false);
    expect(registerSchema.safeParse(input({ externalId: "short" })).success).toBe(false);
  });

  it("refuses the same address twice, ignoring case and spaces", () => {
    const r = registerSchema.safeParse(input({ members: [member("ada@x.org"), member(" ADA@x.org ")] }));
    expect(r.success).toBe(false);
  });

  it("refuses a bad email and a blank name", () => {
    expect(registerSchema.safeParse(input({ members: [member("nope"), member("b@x.org")] })).success).toBe(false);
    expect(registerSchema.safeParse(input({ members: [member("a@x.org", { name: "  " }), member("b@x.org")] })).success).toBe(false);
  });

  it("refuses an empty team and more than twenty", () => {
    expect(registerSchema.safeParse(input({ members: [] })).success).toBe(false);
    const many = Array.from({ length: 21 }, (_, i) => member(`m${i}@x.org`));
    expect(registerSchema.safeParse(input({ members: many })).success).toBe(false);
  });
});

describe("toApiBody", () => {
  it("makes the first member the one leader, lowercases emails and consents everyone", () => {
    const body = toApiBody(registerSchema.parse(input({ members: [member("ADA@x.org"), member("bob@x.org")] })));
    expect(body.externalId).toBe("abcdef12-3456-7890-abcd-ef1234567890");
    expect(body.teamName).toBe("Qubit Breakers");
    expect(body.members.map((m) => m.isLeader)).toEqual([true, false]);
    expect(body.members.map((m) => m.email)).toEqual(["ada@x.org", "bob@x.org"]);
    expect(body.members.every((m) => m.consent === true)).toBe(true);
  });

  it.each(TRACKS)("sends the chosen track by name: %s", (track) => {
    expect(toApiBody(registerSchema.parse(input({ track }))).track).toBe(track);
  });

  it("sends no phone key at all when the phone is blank", () => {
    const body = toApiBody(registerSchema.parse(input()));
    expect("phone" in body.members[0]).toBe(false);
  });

  it("keeps a phone number that was given", () => {
    const body = toApiBody(registerSchema.parse(input({ members: [member("a@x.org", { phone: " +91 98765 43210 " }), member("b@x.org")] })));
    expect(body.members[0].phone).toBe("+91 98765 43210");
  });

  it("never carries the honeypot or the bot token to the main site", () => {
    const body = toApiBody(registerSchema.parse(input({ website: "", turnstileToken: "tok" })));
    expect(JSON.stringify(body)).not.toContain("tok");
    expect("website" in body).toBe(false);
  });
});

describe("messageFor", () => {
  it("explains a duplicate member by address", () => {
    expect(messageFor(409, { code: "DUPLICATE_MEMBER", emails: ["bob@x.org"] })).toContain("bob@x.org");
  });

  it.each([
    ["TOO_SMALL", "at least"],
    ["TOO_LARGE", "at most"],
    ["FULL", "full"],
    ["NOT_YET_OPEN", "not opened"],
    ["CLOSED", "closed"],
    ["NOT_ACCEPTING", "not taking"],
  ])("gives a plain message for %s", (code, fragment) => {
    expect(messageFor(409, { code }).toLowerCase()).toContain(fragment);
  });

  it("never blames the visitor for the site's own key or throttling", () => {
    for (const status of [401, 429, 500, 503]) {
      const m = messageFor(status, { code: "UNAUTHORIZED" }).toLowerCase();
      expect(m).toContain("try again");
      expect(m).not.toContain("key");
      expect(m).not.toContain("unauthorized");
    }
  });

  it("falls back to a generic message for anything unknown", () => {
    expect(messageFor(418, {}).length).toBeGreaterThan(10);
  });
});
