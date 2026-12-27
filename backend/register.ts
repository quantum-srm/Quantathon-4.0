import { createLimiter } from "./ratelimit";
import { messageFor, registerSchema, toApiBody } from "./payload";

/**
 * The server side of the form: check the submission, run the optional bot check, hand the team to
 * the club's main site with the event key, and turn whatever comes back into one plain answer.
 * The key and the main site's own wording never reach the browser.
 */

export type RegisterConfig = { apiBase: string; slug: string; key: string; turnstileSecret?: string };
export type RegisterReply = { status: number; body: Record<string, unknown> };

// Many students share a campus address, so this is loose on purpose.
const limiter = createLimiter(30, 10 * 60_000);

const TRY_AGAIN = "Something went wrong on our side. Please try again in a minute.";
const fail = (status: number, message: string): RegisterReply => ({ status, body: { ok: false, message } });

async function botCheckPasses(secret: string, token: string, ip: string, fetchImpl: typeof fetch): Promise<boolean> {
  if (!token) return false;
  try {
    const res = await fetchImpl("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body: new URLSearchParams({ secret, response: token, remoteip: ip }),
    });
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch {
    return false; // fail closed
  }
}

export async function handleRegister(args: {
  raw: unknown;
  ip: string;
  config: RegisterConfig | null;
  fetchImpl: typeof fetch;
}): Promise<RegisterReply> {
  const { raw, ip, config, fetchImpl } = args;
  if (!config) return fail(503, TRY_AGAIN);

  if (!limiter.hit(ip)) return fail(429, "Too many attempts. Please wait a few minutes and try again.");

  // The honeypot: a person never sees this field. Look pleased and do nothing.
  const honeypot = (raw as { website?: unknown } | null)?.website;
  if (typeof honeypot === "string" && honeypot.trim() !== "") return { status: 200, body: { ok: true, status: "CONFIRMED" } };

  const parsed = registerSchema.safeParse(raw);
  if (!parsed.success) return fail(400, parsed.error.issues[0]?.message ?? "Please check the form.");
  const data = parsed.data;

  if (config.turnstileSecret && !(await botCheckPasses(config.turnstileSecret, data.turnstileToken, ip, fetchImpl))) {
    return fail(400, "We could not confirm you are human. Please try again.");
  }

  let res: Response;
  try {
    res = await fetchImpl(`${config.apiBase.replace(/\/+$/, "")}/api/events/${encodeURIComponent(config.slug)}/external/registrations`, {
      method: "POST",
      headers: { authorization: `Bearer ${config.key}`, "content-type": "application/json" },
      body: JSON.stringify(toApiBody(data)),
      cache: "no-store",
    });
  } catch {
    return fail(503, TRY_AGAIN);
  }

  const body = ((await res.json().catch(() => ({}))) ?? {}) as Record<string, unknown>;

  if ((res.status === 200 || res.status === 201) && body.ok === true) {
    if (body.repeated !== true && body.track !== data.track) {
      console.error("The team was registered, but the main site did not store its track", data.externalId, data.track);
    }
    return {
      status: 200,
      body: { ok: true, status: body.status === "WAITLISTED" ? "WAITLISTED" : "CONFIRMED", emailSent: body.emailSent === true },
    };
  }
  // The visitor can act on these. Everything else (a bad key, throttling, an outage) is ours.
  if (res.status === 409 || res.status === 422 || res.status === 400) {
    return fail(res.status, messageFor(res.status, body));
  }
  return fail(503, TRY_AGAIN);
}
