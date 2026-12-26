import { PdfPreview } from "@/frontend/components/PdfPreview";
import { Eclipse } from "@/frontend/components/Eclipse";
import { RegisterForm } from "@/frontend/components/RegisterForm";
import { about, brochure, club, faq, host, kind, organisers, schedule, scheduleNote, statement, tagline, tracks, tracksNote } from "@/frontend/content";
import { formatDay, formatSpan, formatWeekdays, splitDayLabel } from "@/frontend/format";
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
  // "4.0" is drawn as the poster draws it: a large 4 and the eclipse for the 0. Any other version is plain text.
  const poster40 = version === "4.0";

  // The brochure and poster are uploaded on the main site with the event; this page only shows them.
  const posterUrl = state?.posterUrl ?? null;
  const brochureHref = state?.brochureUrl ?? null;
  const [lead, ...restAbout] = about;

  return (
    <>
      <header className="bar">
        <a href="#top" className="mark" aria-label={`${title}, top of page`}>
          {title}
        </a>
        <nav className="bar-nav" aria-label="Sections">
          {tracks.length > 0 && <a href="#tracks">Tracks</a>}
          {schedule.length > 0 && <a href="#programme">Programme</a>}
          <a href={CLUB_URL} rel="noopener" data-count="club_click">
            {club.short}
          </a>
          <a href="#register" className="bar-link" data-count="register_click">
            Register
          </a>
        </nav>
      </header>

      <main id="top">
        <section className="hero" aria-labelledby="title">
          <p className="host rise r1">
            <b>{host.institution}</b>
            <span>{host.department}</span>
          </p>

          <h1 id="title">
            <span className="word rise r1">{name}</span>
            {poster40 ? (
              <span className="ver art" aria-hidden="true">
                <span className="four rise r2">4</span>
                <span className="orb rise r3">
                  <Eclipse />
                </span>
              </span>
            ) : (
              version && <span className="ver text rise r2">{version}</span>
            )}
            {poster40 && <span className="sr">{version}</span>}
          </h1>

          <p className="lines rise r3">
            <span>{kind}</span>
            <span className="tag">{tagline}</span>
          </p>

          {state && (
            <p className="when rise r4">
              <span className="when-date">{formatSpan(state.startsAt, state.endsAt)}</span>
              <span className="when-meta">
                <span>{formatWeekdays(state.startsAt, state.endsAt)}</span>
                {state.venue && <span>{state.venue}</span>}
              </span>
            </p>
          )}

          <div className="cta rise r5">
            <a href="#register" className="btn big" data-count="register_click">
              Register your team
            </a>
            {brochureHref && (
              <a href={brochureHref} className="btn ghost big" target="_blank" rel="noopener" data-count="brochure_click">
                {brochure.label}
              </a>
            )}
          </div>
          {state?.registrationClosesAt && state.open && (
            <p className="deadline rise r5">Registration closes on {formatDay(state.registrationClosesAt)}.</p>
          )}

          <div className="horizon" aria-hidden="true" />
        </section>

        <section className="statement" aria-label="Our promise">
          <p>
            {statement.map((line) => (
              <span key={line}>{line}</span>
            ))}
          </p>
        </section>

        {about.length > 0 && (
          <section className="block about" aria-labelledby="about-h">
            <h2 id="about-h" className="label">
              About
            </h2>
            <div className="about-body">
              <p className="about-lead">{lead}</p>
              {restAbout.map((p, i) => (
                <p key={i} className="about-more">
                  {p}
                </p>
              ))}
            </div>
          </section>
        )}

        {tracks.length > 0 && (
          <section id="tracks" className="block" aria-labelledby="tracks-h">
            <h2 id="tracks-h" className="label">
              {tracksNote}
            </h2>
            <ul className="tracks">
              {tracks.map((t, i) => (
                <li key={i}>
                  <h3>{t.name}</h3>
                  <p>{t.text}</p>
                </li>
              ))}
            </ul>
          </section>
        )}

        {schedule.length > 0 && (
          <section id="programme" className="block" aria-labelledby="schedule-h">
            <h2 id="schedule-h" className="label">
              {scheduleNote}
            </h2>
            <ol className="days">
              {schedule.map((s, i) => {
                const day = splitDayLabel(s.time);
                return (
                  <li key={i}>
                    {day ? (
                      <>
                        <p className="day-date" aria-label={`${day.num} ${day.month}`}>
                          <span aria-hidden="true">
                            {day.num} {day.month}
                          </span>
                        </p>
                        <p className="day-label">{day.label}</p>
                      </>
                    ) : (
                      <p className="day-label">{s.time}</p>
                    )}
                    <p className="day-title">
                      {s.title}
                      {s.note && <small>{s.note}</small>}
                    </p>
                  </li>
                );
              })}
            </ol>
          </section>
        )}

        {(posterUrl || brochureHref) && (
          <section className="block poster-block" aria-label="Poster and brochure">
            {posterUrl && (
              <figure className="poster">
                {state?.posterType === "pdf" ? (
                  <PdfPreview url={posterUrl} title={`${title} poster`} />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={posterUrl} alt={`${title} poster`} loading="lazy" />
                )}
              </figure>
            )}
            <ul className="files">
              {posterUrl && (
                <li>
                  <a href={posterUrl} target="_blank" rel="noopener">
                    <b>Poster</b>
                    <span>{state?.posterType === "pdf" ? "Open the poster (PDF)" : "Open the poster full size"}</span>
                  </a>
                </li>
              )}
              {brochureHref && (
                <li>
                  <a href={brochureHref} target="_blank" rel="noopener">
                    <b>Brochure</b>
                    <span>Read or download the brochure</span>
                  </a>
                </li>
              )}
            </ul>
          </section>
        )}

        <section id="register" className="band" aria-labelledby="register-h">
          <div className="block register">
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
                <RegisterForm min={state.teamSize.min} max={state.teamSize.max} waitlist={state.waitlist && state.spotsLeft === 0} clubUrl={CLUB_URL} />
              ) : (
                <div className="notice" role="status">
                  <h3>{closedNotice(state).title}</h3>
                  <p>{closedNotice(state).text}</p>
                </div>
              )}
            </div>
          </div>
        </section>

        {faq.length > 0 && (
          <section className="block" aria-labelledby="faq-h">
            <h2 id="faq-h" className="label">
              Questions
            </h2>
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
        <section className="block organisers" aria-label="Organisers">
          <dl>
            {organisers.map((o, i) => (
              <div key={i}>
                <dt>{o.role}</dt>
                <dd>{o.names.map((n) => <span key={n}>{n}</span>)}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      <section className="band" aria-labelledby="club-h">
        <div className="block club">
          <div>
            <h2 id="club-h">{club.name}</h2>
            <p>{club.text}</p>
          </div>
          <ul>
            {club.links.map((l) => (
              <li key={l.path}>
                <a href={`${CLUB_URL}${l.path}`} rel="noopener" className="btn ghost" data-count="club_click">
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <footer className="foot">
        <p>
          Run by the{" "}
          <a href={CLUB_URL} rel="noopener" data-count="club_click">
            SRM Quantum Computing Club
          </a>
          . Challenge tracks are proposed and the programme is tentative.
        </p>
        <p>
          This site counts visits with Google Analytics and Vercel. See the club&apos;s <a href={`${CLUB_URL}/privacy`} rel="noopener">privacy page</a>.
        </p>
      </footer>
    </>
  );
}
