import { beforeEach, describe, expect, it, vi } from "vitest";

import { handleRegister, type RegisterConfig } from "@/backend/register";

const KEY = "sqev_SECRETSECRETSECRETSECRET1234567";
const config: RegisterConfig = { apiBase: "https://club.example", slug: "quantathon-4-0", key: KEY };

const raw = (over: Record<string, unknown> = {}) => ({
  externalId: "abcdef12-3456-7890-abcd-ef1234567890",
  teamName: "Qubit Breakers",
  track: "Quantum-Safe Cryptography",
  members: [
    { name: "Ada", email: "ada@x.org", organisation: "SRM", phone: "" },
    { name: "Bob", email: "bob@x.org", organisation: "SRM", phone: "" },
  ],
  consent: true,
  website: "",
  turnstileToken: "",
  ...over,
});

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

let fetchImpl: ReturnType<typeof vi.fn>;
const run = (over: Record<string, unknown> = {}, cfg: RegisterConfig | null = config, ip = "1.1.1.1") =>
  handleRegister({ raw: raw(over), ip, config: cfg, fetchImpl: fetchImpl as unknown as typeof fetch });

beforeEach(() => {
  fetchImpl = vi.fn(async () => json(201, { ok: true, status: "CONFIRMED", teamId: "t1", externalId: "x" }));
});

describe("handleRegister", () => {
  it("sends one team to the main site with the key, and reports it registered", async () => {
    const r = await run();
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ ok: true, status: "CONFIRMED" });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe("https://club.example/api/events/quantathon-4-0/external/registrations");
    expect(init.method).toBe("POST");
    expect(init.headers.authorization).toBe(`Bearer ${KEY}`);
    const sent = JSON.parse(init.body);
    expect(sent.members.map((m: { isLeader: boolean }) => m.isLeader)).toEqual([true, false]);
    expect(sent.members.every((m: { consent: boolean }) => m.consent)).toBe(true);
  });

  it("sends the team's track, and notes in the log when the main site did not store it", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    fetchImpl.mockResolvedValue(json(201, { ok: true, status: "CONFIRMED", track: "Quantum-Safe Cryptography" }));
    expect((await run()).status).toBe(200);
    expect(JSON.parse(fetchImpl.mock.calls[0][1].body).track).toBe("Quantum-Safe Cryptography");
    expect(log).not.toHaveBeenCalled();
    // A main site that predates tracks drops the field. The team is still registered.
    fetchImpl.mockResolvedValue(json(201, { ok: true, status: "CONFIRMED" }));
    expect((await run()).body).toMatchObject({ ok: true, status: "CONFIRMED" });
    expect(log).toHaveBeenCalledTimes(1);
    log.mockRestore();
  });

  it("passes on whether the confirmation email went out, defaulting to not sent", async () => {
    fetchImpl.mockResolvedValue(json(201, { ok: true, status: "CONFIRMED", emailSent: true }));
    expect((await run()).body).toMatchObject({ emailSent: true });
    fetchImpl.mockResolvedValue(json(201, { ok: true, status: "CONFIRMED", emailSent: false }));
    expect((await run()).body).toMatchObject({ emailSent: false });
    fetchImpl.mockResolvedValue(json(200, { ok: true, status: "CONFIRMED", repeated: true }));
    expect((await run()).body).toMatchObject({ emailSent: false });
  });

  it("reports a waitlisted team as waitlisted", async () => {
    fetchImpl.mockResolvedValue(json(201, { ok: true, status: "WAITLISTED" }));
    expect((await run()).body).toMatchObject({ ok: true, status: "WAITLISTED" });
  });

  it("treats a repeat of the same submission as success", async () => {
    fetchImpl.mockResolvedValue(json(200, { ok: true, status: "CONFIRMED", repeated: true }));
    expect((await run()).body).toMatchObject({ ok: true, status: "CONFIRMED" });
  });

  it("pretends to succeed on a filled honeypot, without calling the main site", async () => {
    const r = await run({ website: "http://spam.example" });
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ ok: true });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("answers 400 with a message for a form that is not valid, without calling the main site", async () => {
    const r = await run({ consent: false });
    expect(r.status).toBe(400);
    expect(r.body).toMatchObject({ ok: false });
    expect(typeof r.body.message).toBe("string");
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("names the colliding address when a member is already registered", async () => {
    fetchImpl.mockResolvedValue(json(409, { ok: false, code: "DUPLICATE_MEMBER", emails: ["bob@x.org"] }));
    const r = await run();
    expect(r.status).toBe(409);
    expect(String(r.body.message)).toContain("bob@x.org");
  });

  it("passes the main site's team-size refusal on as a 422 the form can show", async () => {
    fetchImpl.mockResolvedValue(json(422, { ok: false, code: "TOO_SMALL", message: "A team needs at least 2." }));
    const r = await run();
    expect(r.status).toBe(422);
    expect(r.body.message).toBe("A team needs at least 2.");
  });

  it.each([401, 429, 500, 503])("hides a %s from the visitor and never leaks the key", async (status) => {
    fetchImpl.mockResolvedValue(json(status, { ok: false, code: "UNAUTHORIZED" }));
    const r = await run();
    expect(r.status).toBe(503);
    expect(String(r.body.message).toLowerCase()).toContain("try again");
    expect(JSON.stringify(r)).not.toContain("SECRET");
  });

  it("answers 503 when the main site cannot be reached", async () => {
    fetchImpl.mockRejectedValue(new Error("ECONNREFUSED"));
    const r = await run();
    expect(r.status).toBe(503);
    expect(JSON.stringify(r)).not.toContain("ECONNREFUSED");
  });

  it("answers 503 and sends nothing when the site is not configured", async () => {
    const r = await run({}, null);
    expect(r.status).toBe(503);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("refuses after too many attempts from one address, but lets a shared campus address do a normal rush", async () => {
    const results = [];
    for (let i = 0; i < 35; i++) results.push((await run({}, config, "9.9.9.9")).status);
    expect(results.slice(0, 30).every((s) => s === 200)).toBe(true);
    expect(results.slice(30)).toEqual([429, 429, 429, 429, 429]);
  });

  describe("with a bot check configured", () => {
    const withBot: RegisterConfig = { ...config, turnstileSecret: "ts-secret" };

    it("refuses a submission with no token, without calling the main site", async () => {
      const r = await run({ turnstileToken: "" }, withBot, "2.2.2.2");
      expect(r.status).toBe(400);
      expect(fetchImpl).not.toHaveBeenCalled();
    });

    it("refuses when the check fails", async () => {
      fetchImpl.mockResolvedValue(json(200, { success: false }));
      const r = await run({ turnstileToken: "tok" }, withBot, "2.2.2.3");
      expect(r.status).toBe(400);
      expect(fetchImpl).toHaveBeenCalledTimes(1);
      expect(String(fetchImpl.mock.calls[0][0])).toContain("challenges.cloudflare.com");
    });

    it("goes on to register when the check passes", async () => {
      fetchImpl
        .mockResolvedValueOnce(json(200, { success: true }))
        .mockResolvedValueOnce(json(201, { ok: true, status: "CONFIRMED" }));
      const r = await run({ turnstileToken: "tok" }, withBot, "2.2.2.4");
      expect(r.body).toMatchObject({ ok: true });
      expect(fetchImpl).toHaveBeenCalledTimes(2);
    });
  });
});
