import { RegisterForm } from "@/frontend/components/RegisterForm";
import { WaveField } from "@/frontend/components/WaveField";
import { about, brochure, faq, organisers, schedule, scheduleNote, tagline, tracks } from "@/frontend/content";
import { formatDay, formatRange } from "@/frontend/format";
import type { EventState } from "@/backend/state";
import { getEventState } from "@/backend/state-server";

// The state is re-read at most every 30 seconds, so opening and closing show up promptly.
export const revalidate = 30;

const CLUB_URL = "https://sqcc.in";

function closedNotice(state: EventState): { title: string; text: string } {
  switch (state.reason) {
    case "NOT_YET_OPEN":
      return {
        title: "Registration has not opened yet",
        text: state.registrationOpensAt ? `It opens on ${formatDay(state.registrationOpensAt)}.` : "Check back soon.",
      };
    case "FULL":
      return { title: "Quantathon 4.0 is full", text: "Every place has been taken." };
    case "CLOSED":
      return {
        title: "Registration is closed",
        text: state.registrationClosesAt ? `It closed on ${formatDay(state.registrationClosesAt)}.` : "We are no longer taking teams.",
      };
    default:
      return { title: "Registration is not open right now", text: "Please check back later." };
  }
}

export default async function Home() {
  const state = await getEventState();
  const title = state?.title ?? "Quantathon 4.0";
  const cut = title.lastIndexOf(" ");
  const name = cut > 0 ? title.slice(0, cut) : title;
  const version = cut > 0 ? title.slice(cut + 1) : "";

  return (
    <>
      <header className="bar">
        <a href="#top" className="mark" aria-label={`${title}, top of page`}>
          <span className="mark-dots" aria-hidden="true">
            <i />
            <i />
          </span>
          {title}
        </a>
        <a href="#register" className="bar-link">
          Register
        </a>
      </header>

      <main id="top">
        <section className="hero" aria-labelledby="title">
          <WaveField />
          <div className="scrim" aria-hidden="true" />
          <div className="hero-copy">
            <p className="presents">SRM Quantum Computing Club presents</p>
            <h1 id="title">
              <span className="rise r1">{name}</span>
              {version && <span className="rise r2 ver">{version}</span>}
            </h1>
            <p className="tagline rise r3">{tagline}</p>

            {state && (
              <dl className="facts rise r4">
                <div>
                  <dt>When</dt>
                  <dd>{formatRange(state.startsAt, state.endsAt)}</dd>
                </div>
                {state.venue && (
                  <div>
                    <dt>Where</dt>
                    <dd>{state.venue}</dd>
                  </div>
                )}
                {state.registrationClosesAt && (
                  <div>
                    <dt>Register by</dt>
                    <dd>{formatDay(state.registrationClosesAt)}</dd>
                  </div>
                )}
              </dl>
            )}

            <div className="rise r5">
              <a href="#register" className="btn big">
                Register your team
              </a>
              {brochure && (
                <p className="brochure">
                  <a href={brochure.url} download>
                    {brochure.label}
                  </a>
                </p>
              )}
              <p className="hint">Move your pointer across the field. Press to collapse it.</p>
            </div>
          </div>
        </section>

        {about.length > 0 && (
          <section className="block prose" aria-labelledby="about-h">
            <h2 id="about-h">About</h2>
            {about.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </section>
        )}

        {tracks.length > 0 && (
          <section className="block" aria-labelledby="tracks-h">
            <h2 id="tracks-h">Challenge tracks</h2>
            <dl className="tracks">
              {tracks.map((t, i) => (
                <div key={i}>
                  <dt>{t.name}</dt>
                  <dd>{t.text}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        {schedule.length > 0 && (
          <section className="block" aria-labelledby="schedule-h">
            <h2 id="schedule-h">Programme</h2>
            <p className="muted section-note">{scheduleNote}</p>
            <ol className="schedule">
              {schedule.map((s, i) => (
                <li key={i}>
                  <time>{s.time}</time>
                  <span>
                    {s.title}
                    {s.note && <small>{s.note}</small>}
                  </span>
                </li>
              ))}
            </ol>
          </section>
        )}

        <section id="register" className="block register" aria-labelledby="register-h">
          <div className="register-intro">
            <h2 id="register-h">Register your team</h2>
            {state ? (
              <p className="lead">
                {state.teamSize.min === state.teamSize.max
                  ? `Teams are ${state.teamSize.max} ${state.teamSize.max === 1 ? "person" : "people"}.`
                  : `Teams are ${state.teamSize.min} to ${state.teamSize.max} people.`}{" "}
                {state.registrationClosesAt && state.open ? `Registration closes on ${formatDay(state.registrationClosesAt)}.` : ""}
              </p>
            ) : null}
            <ol className="steps">
              <li>One person fills in the form for the whole team.</li>
              <li>The first person you list is the team leader, and the only one we email.</li>
              <li>Everyone listed must have agreed to share their details with us.</li>
            </ol>
            {state && state.spotsLeft !== null && state.open && state.spotsLeft > 0 && state.spotsLeft <= 20 && (
              <p className="note">Only {state.spotsLeft} places left.</p>
            )}
          </div>

          <div className="register-panel">
            {!state ? (
              <div className="notice" role="status">
                <h3>Registration is unavailable right now</h3>
                <p>We could not load the event details. Please try again in a few minutes.</p>
              </div>
            ) : state.open ? (
              <RegisterForm min={state.teamSize.min} max={state.teamSize.max} waitlist={state.waitlist && state.spotsLeft === 0} />
            ) : (
              <div className="notice" role="status">
                <h3>{closedNotice(state).title}</h3>
                <p>{closedNotice(state).text}</p>
              </div>
            )}
          </div>
        </section>

        {faq.length > 0 && (
          <section className="block" aria-labelledby="faq-h">
            <h2 id="faq-h">Questions</h2>
            <div className="faq">
              {faq.map((f, i) => (
                <details key={i}>
                  <summary>{f.question}</summary>
                  <p>{f.answer}</p>
                </details>
              ))}
            </div>
          </section>
        )}
      </main>

      {organisers.length > 0 && (
        <section className="block organisers" aria-labelledby="org-h">
          <h2 id="org-h">Organisers</h2>
          <dl>
            {organisers.map((o, i) => (
              <div key={i}>
                <dt>{o.role}</dt>
                <dd>{o.names.join(" · ")}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      <footer className="foot">
        <p>
          Run by the{" "}
          <a href={CLUB_URL} rel="noopener">
            SRM Quantum Computing Club
          </a>
          .
        </p>
      </footer>
    </>
  );
}
