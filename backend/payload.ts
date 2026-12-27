import { z } from "zod";

/**
 * What the registration form sends to this site's own server, how it becomes the body the club's
 * main site expects, and how the main site's answers are put into words a visitor can use.
 * Nothing here touches the network or the environment.
 */

const text = (max: number) => z.string().trim().min(1, "Required").max(max);

/** The challenge tracks a team can register for. These names are what the main site stores. */
export const TRACKS = ["Quantum Algorithms", "Quantum AI & Machine Learning", "Quantum-Safe Cryptography", "Quantum Optimisation"] as const;
export type Track = (typeof TRACKS)[number];

const memberSchema = z.object({
  name: text(120),
  email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address").max(200)),
  organisation: text(160),
  phone: z.string().trim().max(30),
});

export const registerSchema = z.object({
  /** Made once per form, so a double click or a retry cannot register the team twice. */
  externalId: z.string().regex(/^[A-Za-z0-9_-]{8,80}$/),
  teamName: text(80),
  track: z.enum(TRACKS, { error: "Choose a track for your team" }),
  members: z
    .array(memberSchema)
    .min(1, "Add at least one person")
    .max(20)
    .superRefine((members, ctx) => {
      const seen = new Set<string>();
      members.forEach((m, i) => {
        if (seen.has(m.email)) {
          ctx.addIssue({ code: "custom", path: [i, "email"], message: "This address is already on the team" });
        }
        seen.add(m.email);
      });
    }),
  /** One tick that covers everyone listed. */
  consent: z.literal(true, { error: "Please confirm everyone has agreed" }),
  /** A honeypot: people never see it, so any value means a script. */
  website: z.string().max(200),
  turnstileToken: z.string().max(4096),
});

export type RegisterInput = z.input<typeof registerSchema>;
export type RegisterData = z.output<typeof registerSchema>;

export type ApiMember = {
  name: string;
  email: string;
  organisation: string;
  phone?: string;
  consent: true;
  isLeader: boolean;
};
export type ApiBody = { externalId: string; teamName: string; track: Track; members: ApiMember[] };

/** The first person on the form is the team leader, and the only one the club will email. */
export function toApiBody(data: RegisterData): ApiBody {
  return {
    externalId: data.externalId,
    teamName: data.teamName,
    track: data.track,
    members: data.members.map((m, i) => ({
      name: m.name,
      email: m.email,
      organisation: m.organisation,
      ...(m.phone ? { phone: m.phone } : {}),
      consent: true as const,
      isLeader: i === 0,
    })),
  };
}

const TRY_AGAIN = "Something went wrong on our side. Please try again in a minute.";

/** A visitor-facing sentence for an answer from the main site. Never mentions keys or limits. */
export function messageFor(status: number, body: Record<string, unknown>): string {
  const code = typeof body.code === "string" ? body.code : "";
  const detail = typeof body.message === "string" ? body.message : "";
  switch (code) {
    case "DUPLICATE_MEMBER": {
      const emails = Array.isArray(body.emails) ? body.emails.map(String).join(", ") : "";
      return emails
        ? `These addresses are already registered for Quantathon 4.0: ${emails}. Each person can be on one team.`
        : "Someone on this team is already registered for Quantathon 4.0.";
    }
    case "TOO_SMALL":
      return detail || "A team needs at least the minimum number of people shown on the form.";
    case "TOO_LARGE":
      return detail || "A team can have at most the maximum number of people shown on the form.";
    case "DUPLICATE_IN_TEAM":
      return "The same email address appears twice on your team.";
    case "FULL":
      return "Quantathon 4.0 is full, so we cannot take more teams.";
    case "NOT_YET_OPEN":
      return "Registration has not opened yet.";
    case "CLOSED":
      return "Registration is closed.";
    case "NOT_ACCEPTING":
      return "Registration is not taking teams right now.";
    case "INVALID_BODY":
      return "Please check the form: something is missing or not valid.";
    default:
      // 401, 429, 5xx and anything unexpected are our problem, not the visitor's.
      return status >= 400 && status < 500 && detail ? detail : TRY_AGAIN;
  }
}
