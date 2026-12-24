import { NavBar } from "@/frontend/components/NavBar";
import { Organisers } from "@/frontend/components/Organisers";
import { Programme } from "@/frontend/components/Programme";
import { Tracks } from "@/frontend/components/Tracks";
import { Pal } from "@/frontend/components/Pal";
import { SplineScene } from "@/frontend/components/SplineScene";
import { PdfPreview } from "@/frontend/components/PdfPreview";
import { Eclipse } from "@/frontend/components/Eclipse";
import { RegisterForm } from "@/frontend/components/RegisterForm";
import { about, brochure, faq, host, kind, organisers, schedule, scheduleNote, splineScene, statement, tagline, tracks, tracksNote } from "@/frontend/content";
import { formatDay, formatSpan, formatWeekdays } from "@/frontend/format";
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
  // The brochure and poster are uploaded on the main site with the event; this page only shows them.
  const posterUrl = state?.posterUrl ?? null;
  const brochureHref = state?.brochureUrl ?? null;
  const [lead, ...restAbout] = about;

  return (
    <>
      <NavBar
        title={title}
        links={[
          ...(tracks.length > 0 ? [{ id: "tracks", label: "Tracks" }] : []),
          ...(schedule.length > 0 ? [{ id: "programme", label: "Programme" }] : []),
          { id: "register", label: "Register" },
        ]}
      />

      <main id="top">
        <section className="hero" aria-labelledby="title">
          <div className="hero-copy wrap">
            <Pal kind="photon" className="float f1" />
            <Pal kind="atom" className="float f2" />
            <Pal kind="cat" className="float f3" />
            <Pal kind="tunnel" className="float f4" />

            <p className="host rise r1">
              <b>{host.institution}</b>
              <span>{host.department}</span>
            </p>
            <h1 id="title" className="rise r2">
              {title}
            </h1>
            <p className="sub rise r3">
              {kind}. <span>{tagline}</span>
            </p>
            {state && (
              <p className="when rise r4">
                <b>{formatSpan(state.startsAt, state.endsAt)}</b>
                <span>{formatWeekdays(state.startsAt, state.endsAt)}</span>
                {state.venue && <span>{state.venue}</span>}
              </p>
            )}
            <div className="cta rise r5">
              <a href="#register" className="btn">
                Register your team
              </a>
              {brochureHref && (
                <a href={brochureHref} className="btn ghost" target="_blank" rel="noopener">
                  {brochure.label}
                </a>
              )}
            </div>
            {state?.registrationClosesAt && state.open && (
              <p className="deadline rise r5">Registration closes on {formatDay(state.registrationClosesAt)}.</p>
            )}
          </div>

          <div className="stage wrap rise r5">
            {splineScene ? (
              <SplineScene url={splineScene}>
                <Eclipse />
              </SplineScene>
            ) : (
              <Eclipse />
            )}
          </div>
        </section>

        <section className="wrap section intro" aria-label="About">
          <h2 className="title">
            {statement.map((line) => (
              <span key={line}>{line}</span>
            ))}
          </h2>
          {about.length > 0 && (
            <div className="intro-body">
              <p className="intro-lead">{lead}</p>
              {restAbout.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
              <Pal kind="twins" />
            </div>
          )}
        </section>

        {tracks.length > 0 && <Tracks heading={tracksNote} tracks={tracks} />}

        {schedule.length > 0 && <Programme heading={scheduleNote} days={schedule} />}

        {(posterUrl || brochureHref) && (
          <section className="wrap section poster-block" aria-label="Poster and brochure">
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

        <section id="register" className="wrap section" aria-labelledby="register-h">
          <div className="register">
            <div className="register-intro">
              <Pal kind="cat" />
              <h2 id="register-h" className="title">
                Register your team
              </h2>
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
          </div>
        </section>

        {faq.length > 0 && (
          <section className="wrap section questions" aria-labelledby="faq-h">
            <div>
              <h2 id="faq-h" className="title">
                Frequently asked questions
              </h2>
              <Pal kind="tunnel" />
            </div>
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

      {organisers.length > 0 && <Organisers people={organisers} />}

      <section className="wrap closing" aria-labelledby="join-h">
        <div className="cast">
          {(["photon", "atom", "twins", "cat", "tunnel"] as const).map((k) => (
            <Pal key={k} kind={k} />
          ))}
        </div>
        <h2 id="join-h" className="title">
          Join {title}
        </h2>
        <a href="#register" className="btn">
          Register your team
        </a>
      </section>

      <footer className="foot wrap">
        <p>
          Run by the{" "}
          <a href={CLUB_URL} rel="noopener">
            SRM Quantum Computing Club
          </a>
          . Challenge tracks are proposed and the programme is tentative.
        </p>
      </footer>
    </>
  );
}
