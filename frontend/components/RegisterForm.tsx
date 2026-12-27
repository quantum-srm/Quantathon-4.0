"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";

import { registerSchema, type Track } from "@/backend/payload";
import { countAction } from "@/frontend/analytics";
import { HOUSES, chooseHouse, useHouse } from "@/frontend/houses";

import { Sigil } from "./Sigil";

type Person = { name: string; email: string; organisation: string; phone: string };
type Errors = Record<string, string>;
type Done = { status: "CONFIRMED" | "WAITLISTED"; team: string; track: Track; leader: string; emailSent: boolean };

const blank = (organisation = ""): Person => ({ name: "", email: "", organisation, phone: "" });

declare global {
  interface Window {
    turnstile?: {
      render: (el: HTMLElement, opts: { sitekey: string; callback: (t: string) => void; "expired-callback": () => void }) => string;
      reset: (id?: string) => void;
    };
  }
}

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

/** Where a field's error sits in the `Errors` map. */
const keyFor = (path: PropertyKey[]) => path.map(String).join(".");

export function RegisterForm({ min, max, waitlist, clubUrl }: { min: number; max: number; waitlist: boolean; clubUrl: string }) {
  const [teamName, setTeamName] = useState("");
  // Chosen here or in the castle: a house is a track.
  const house = useHouse();
  const [members, setMembers] = useState<Person[]>(() => Array.from({ length: min }, () => blank()));
  const [consent, setConsent] = useState(false);
  const [website, setWebsite] = useState("");
  const [token, setToken] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [banner, setBanner] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState<Done | null>(null);

  // One id per attempt, kept across retries so a double click cannot register the team twice.
  const attemptId = useRef<string | null>(null);
  const widget = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string | undefined>(undefined);
  const bannerRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (!SITE_KEY || !widget.current) return;
    const mount = () => {
      if (!window.turnstile || !widget.current || widgetId.current) return;
      widgetId.current = window.turnstile.render(widget.current, {
        sitekey: SITE_KEY,
        callback: setToken,
        "expired-callback": () => setToken(""),
      });
    };
    if (window.turnstile) return mount();
    const s = document.createElement("script");
    s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    s.async = true;
    s.onload = mount;
    document.head.appendChild(s);
  }, []);

  function setPerson(i: number, patch: Partial<Person>) {
    setMembers((all) => all.map((m, j) => (j === i ? { ...m, ...patch } : m)));
    setErrors((e) => {
      const next = { ...e };
      for (const k of Object.keys(patch)) delete next[`members.${i}.${k}`];
      return next;
    });
  }

  const addPerson = () => setMembers((all) => (all.length < max ? [...all, blank(all[0]?.organisation ?? "")] : all));
  const removePerson = (i: number) => setMembers((all) => (all.length > min && i > 0 ? all.filter((_, j) => j !== i) : all));

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (pending) return;
    setBanner(null);

    attemptId.current ??= crypto.randomUUID();
    const input = { externalId: attemptId.current, teamName, track: house === null ? undefined : HOUSES[house].track, members, consent, website, turnstileToken: token };
    const check = registerSchema.safeParse(input);
    if (!check.success) {
      const next: Errors = {};
      for (const issue of check.error.issues) next[keyFor(issue.path)] ??= issue.message;
      setErrors(next);
      setBanner("Some details need another look. They are marked below.");
      requestAnimationFrame(() => bannerRef.current?.focus());
      return;
    }
    if (check.data.members.length < min) {
      setBanner(`A team needs at least ${min} people.`);
      return;
    }
    setErrors({});
    setPending(true);
    try {
      const res = await fetch("/api/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(input),
      });
      const body = (await res.json().catch(() => ({}))) as { ok?: boolean; status?: string; message?: string; emailSent?: boolean };
      if (res.ok && body.ok) {
        setDone({
          status: body.status === "WAITLISTED" ? "WAITLISTED" : "CONFIRMED",
          team: check.data.teamName,
          track: check.data.track,
          leader: check.data.members[0].email,
          emailSent: body.emailSent === true,
        });
        countAction(body.status === "WAITLISTED" ? "team_waitlisted" : "team_registered");
        attemptId.current = null;
        return;
      }
      setBanner(body.message ?? "Something went wrong. Please try again.");
      // A refusal that is about the content means a retry is a new attempt.
      if (res.status === 409 || res.status === 422 || res.status === 400) attemptId.current = null;
      window.turnstile?.reset(widgetId.current);
      setToken("");
      requestAnimationFrame(() => bannerRef.current?.focus());
    } catch {
      setBanner("We could not reach the server. Check your connection and try again.");
      requestAnimationFrame(() => bannerRef.current?.focus());
    } finally {
      setPending(false);
    }
  }

  // The form is much taller than this message: bring the message to the visitor.
  const doneRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!done) return;
    doneRef.current?.scrollIntoView({ block: "center", behavior: "instant" });
    doneRef.current?.focus({ preventScroll: true });
  }, [done]);

  if (done) {
    return (
      <div className="done" role="status" ref={doneRef} tabIndex={-1}>
        <p className="done-mark" aria-hidden="true">
          <span />
          <span />
        </p>
        <h3>{done.status === "CONFIRMED" ? `${done.team} is registered.` : `${done.team} is on the waitlist.`}</h3>
        <p>
          {done.status === "WAITLISTED" ? "We are full for now, so the team is on the waitlist. An organiser will get in touch with your team leader if a place opens." : "Your team has a place."}
        </p>
        <p>
          Your track is <strong>{done.track}</strong>.
        </p>
        {done.emailSent ? (
          <p>
            We have emailed <strong>{done.leader}</strong>. Only the team leader is emailed, so make sure the rest of the team hears from them. If nothing arrives within a few minutes, check spam.
          </p>
        ) : (
          <p>
            We could not send the confirmation email to <strong>{done.leader}</strong> just now, but your registration is saved and the organisers have your details.
          </p>
        )}
        <p>
          <a href={clubUrl} rel="noopener" className="btn ghost" data-count="club_click">
            See what else the club does
          </a>
        </p>
      </div>
    );
  }

  const field = (i: number, key: keyof Person) => errors[`members.${i}.${key}`];

  return (
    <form onSubmit={submit} noValidate className="form" aria-describedby={banner ? "form-banner" : undefined}>
      {banner && (
        <p id="form-banner" ref={bannerRef} tabIndex={-1} role="alert" className="banner">
          {banner}
        </p>
      )}

      <div className="field">
        <label htmlFor="team">Team name</label>
        <input
          id="team"
          name="team"
          autoComplete="off"
          value={teamName}
          maxLength={80}
          onChange={(e) => {
            setTeamName(e.target.value);
            setErrors((x) => ({ ...x, teamName: "" }));
          }}
          aria-invalid={Boolean(errors.teamName)}
          aria-describedby={errors.teamName ? "team-err" : undefined}
        />
        {errors.teamName && (
          <p id="team-err" className="err">
            {errors.teamName}
          </p>
        )}
      </div>

      <fieldset className="track-pick" aria-describedby={errors.track ? "track-err" : undefined}>
        <legend>Your track</legend>
        <div>
          {HOUSES.map((h, i) => (
            <label key={h.track} style={{ "--house": `var(--house-${i})` } as CSSProperties}>
              <input
                type="radio"
                name="track"
                id={`track${i}`}
                value={h.track}
                checked={house === i}
                onChange={() => {
                  chooseHouse(i);
                  setErrors((x) => ({ ...x, track: "" }));
                }}
                aria-invalid={Boolean(errors.track) && house === null}
              />
              <span>
                <b>{h.track}</b>
                <small>{h.house}</small>
              </span>
              <Sigil n={i} />
            </label>
          ))}
        </div>
        {errors.track && house === null && (
          <p id="track-err" className="err">
            {errors.track}
          </p>
        )}
      </fieldset>

      {members.map((m, i) => (
        <fieldset key={i} className="person">
          <legend>
            {i === 0 ? (
              <>
                Team leader <span className="tag">we email only this person</span>
              </>
            ) : (
              `Member ${i + 1}`
            )}
          </legend>
          <div className="person-grid">
            <div className="field">
              <label htmlFor={`n${i}`}>Full name</label>
              <input
                id={`n${i}`}
                autoComplete={i === 0 ? "name" : "off"}
                value={m.name}
                maxLength={120}
                onChange={(e) => setPerson(i, { name: e.target.value })}
                aria-invalid={Boolean(field(i, "name"))}
                aria-describedby={field(i, "name") ? `n${i}-err` : undefined}
              />
              {field(i, "name") && (
                <p id={`n${i}-err`} className="err">
                  {field(i, "name")}
                </p>
              )}
            </div>
            <div className="field">
              <label htmlFor={`e${i}`}>Email</label>
              <input
                id={`e${i}`}
                type="email"
                inputMode="email"
                autoComplete={i === 0 ? "email" : "off"}
                value={m.email}
                maxLength={200}
                onChange={(e) => setPerson(i, { email: e.target.value })}
                aria-invalid={Boolean(field(i, "email"))}
                aria-describedby={field(i, "email") ? `e${i}-err` : undefined}
              />
              {field(i, "email") && (
                <p id={`e${i}-err`} className="err">
                  {field(i, "email")}
                </p>
              )}
            </div>
            <div className="field">
              <label htmlFor={`o${i}`}>College or organisation</label>
              <input
                id={`o${i}`}
                autoComplete="organization"
                value={m.organisation}
                maxLength={160}
                onChange={(e) => setPerson(i, { organisation: e.target.value })}
                aria-invalid={Boolean(field(i, "organisation"))}
                aria-describedby={field(i, "organisation") ? `o${i}-err` : undefined}
              />
              {field(i, "organisation") && (
                <p id={`o${i}-err`} className="err">
                  {field(i, "organisation")}
                </p>
              )}
            </div>
            <div className="field">
              <label htmlFor={`p${i}`}>
                Phone <span className="muted">{i === 0 ? "(so we can reach the leader)" : "(optional)"}</span>
              </label>
              <input
                id={`p${i}`}
                type="tel"
                inputMode="tel"
                autoComplete={i === 0 ? "tel" : "off"}
                value={m.phone}
                maxLength={30}
                onChange={(e) => setPerson(i, { phone: e.target.value })}
              />
            </div>
          </div>
          {i > 0 && members.length > min && (
            <button type="button" className="link danger" onClick={() => removePerson(i)}>
              Remove member {i + 1}
            </button>
          )}
        </fieldset>
      ))}

      <div className="add">
        {members.length < max ? (
          <button type="button" className="btn ghost" onClick={addPerson}>
            Add a teammate
          </button>
        ) : (
          <p className="muted">That is the largest team allowed ({max}).</p>
        )}
        <p className="muted" aria-live="polite">
          {members.length} of {min === max ? max : `${min} to ${max}`} {max === 1 ? "person" : "people"}
        </p>
      </div>

      {/* Honeypot: people never see or tab to this. */}
      <div className="hp" aria-hidden="true">
        <label htmlFor="website">Website</label>
        <input id="website" name="website" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
      </div>

      {SITE_KEY && <div ref={widget} className="bot" />}

      <div className="field consent">
        <label className="check">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => {
              setConsent(e.target.checked);
              setErrors((x) => ({ ...x, consent: "" }));
            }}
            aria-invalid={Boolean(errors.consent)}
            aria-describedby={errors.consent ? "consent-err" : undefined}
          />
          <span>Everyone listed has agreed to share these details with the SRM Quantum Computing Club so it can run Quantathon 4.0.</span>
        </label>
        {errors.consent && (
          <p id="consent-err" className="err">
            {errors.consent}
          </p>
        )}
      </div>

      <div className="actions">
        <button type="submit" className="btn" disabled={pending}>
          {pending ? "Registering…" : waitlist ? "Join the waitlist" : "Register team"}
        </button>
        <p className="muted">One person fills this in for the whole team.</p>
      </div>
    </form>
  );
}
