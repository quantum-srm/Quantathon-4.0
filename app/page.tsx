import { NavBar } from "@/frontend/components/NavBar";
import { Organisers } from "@/frontend/components/Organisers";
import { Programme } from "@/frontend/components/Programme";
import { Rounds } from "@/frontend/components/Rounds";
import { Sprint } from "@/frontend/components/Sprint";
import { Talks } from "@/frontend/components/Talks";
import { Tracks } from "@/frontend/components/Tracks";
import { Entangle } from "@/frontend/components/Entangle";
import { Flight } from "@/frontend/components/Flight";
import { Prop, Scene } from "@/frontend/components/Scene";
import { BlochStars } from "@/frontend/components/Sigil";
import { Wand } from "@/frontend/components/Wand";
import { EventData } from "@/frontend/components/EventData";
import { PdfPreview } from "@/frontend/components/PdfPreview";
import { RegisterForm } from "@/frontend/components/RegisterForm";
import {
  about,
  brochure,
  club,
  faq,
  host,
  kind,
  nameLine,
  organisers,
  rounds,
  schedule,
  scheduleNote,
  sponsors,
  sprint,
  statement,
  tagline,
  talks,
  tracks,
  tracksNote,
} from "@/frontend/content";
import { SITE_URL } from "@/frontend/site";
import { calendarLink, formatDay, formatSpan, formatWeekdays } from "@/frontend/format";
import type { EventState } from "@/backend/state";
import { getEventState } from "@/backend/state-server";

// The state is re-read at most every 30 seconds, so opening and closing show up promptly.
export const revalidate = 30;

// The hero's floating candles: left %, top %, width in rem, animation offset in seconds.
const CANDLES = [[4, 13, 1.1, 0], [36, 9, 0.7, 1.6], [47, 26, 1, 3.1], [57, 12, 0.75, 0.8], [97, 13, 0.8, 2.4], [92, 60, 0.85, 1.1], [77, 9, 0.6, 3.7]];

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
  // Before registration opens, the buttons say when it does instead of promising a form that isn't there.
  const opensAt = state && !state.open && state.reason === "NOT_YET_OPEN" ? state.registrationOpensAt : null;
  const registerLabel = opensAt ? `Registration opens ${formatDay(opensAt)}` : "Register your team";

  return (
    <>
      {state && <EventData state={state} clubUrl={CLUB_URL} />}
      <NavBar
        title={title}
        links={[
          ...(tracks.length > 0 ? [{ href: "#tracks", label: "Tracks" }] : []),
          ...(rounds.steps.length > 0 ? [{ href: "#rounds", label: "Rounds" }] : []),
          ...(schedule.length > 0 ? [{ href: "#programme", label: "Programme" }] : []),
          { href: CLUB_URL, label: club.short, count: "club_click" },
          { href: "#register", label: "Register", count: "register_click" },
        ]}
      />

      <Flight />

      <main id="top">
        <section className="hero" aria-labelledby="title">
          <Wand />
          <div className="sky" aria-hidden="true" />
          <div className="castle" aria-hidden="true">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/magic/castle-night.webp" alt="" fetchPriority="high" />
          </div>
          <div className="castle lit" aria-hidden="true">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/magic/castle-lit.webp" alt="" />
          </div>
          {CANDLES.map(([left, top, size, delay]) => (
            <span
              key={left}
              className="candle"
              aria-hidden="true"
              style={{ left: `${left}%`, top: `${top}%`, width: `${size}rem`, animationDelay: `-${delay}s` }}
            />
          ))}
          <BlochStars />
          <div className="hero-copy wrap front">
            <div className="host rise r1">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={club.logo} alt={`${club.name} logo`} width={192} height={192} className="club-logo" />
              <p>
                <b>{host.institution}</b>
                <span>{host.department}</span>
              </p>
            </div>
            <h1 id="title" className="rise r2">
              {title}
            </h1>
            <p className="sub rise r3">
              <b>{nameLine}</b> <span>{kind}</span>
            </p>
            {state && (
              <p className="when rise r4">
                <b>{formatSpan(state.startsAt, state.endsAt)}</b>
                <span>{formatWeekdays(state.startsAt, state.endsAt)}</span>
                {state.venue && <span>{state.venue}</span>}
              </p>
            )}
            <div className="cta rise r5">
              <a href="#register" className="btn" data-count="register_click">
                {registerLabel}
              </a>
              {brochureHref && (
                <a href={brochureHref} className="btn ghost" target="_blank" rel="noopener" data-count="brochure_click">
                  {brochure.label}
                </a>
              )}
            </div>
            {state?.registrationClosesAt && state.open && (
              <p className="deadline rise r5">Registration closes on {formatDay(state.registrationClosesAt)}.</p>
            )}
          </div>
        </section>

        <section className="section about" aria-label="About">
          <Scene name="owl" className="owl" />
          <div className="wrap front">
            <div className="letter">
              <h2 className="title">
                {statement.map((line) => (
                  <span key={line}>{line}</span>
                ))}
              </h2>
              {about.length > 0 && (
                <>
                  <p className="letter-lead">{lead}</p>
                  {restAbout.map((p, i) => (
                    <p key={i}>{p}</p>
                  ))}
                </>
              )}
            </div>
          </div>
        </section>

        {tracks.length > 0 && <Tracks heading={tracksNote} tracks={tracks} />}

        <Entangle />

        {rounds.steps.length > 0 && <Rounds {...rounds} />}

        {schedule.length > 0 && <Programme heading={scheduleNote} days={schedule} />}

        {talks.items.length > 0 && <Talks {...talks} />}

        <Sprint {...sprint} />

        {(posterUrl || brochureHref) && (
          <section className="section" aria-label="Poster and brochure">
            <div className={`wrap front poster-block${posterUrl ? " with-poster" : ""}`}>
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
                  <a href={brochureHref} target="_blank" rel="noopener" data-count="brochure_click">
                    <b>Brochure</b>
                    <span>Read or download the brochure</span>
                  </a>
                </li>
              )}
            </ul>
            </div>
          </section>
        )}

        <section id="register" className="section" aria-labelledby="register-h">
          <Scene name="library" />
          <div className="wrap front register">
            <div className="register-intro">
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
                <RegisterForm min={state.teamSize.min} max={state.teamSize.max} waitlist={state.waitlist && state.spotsLeft === 0} clubUrl={CLUB_URL} />
              ) : (
                <div className="notice" role="status">
                  <h3>{closedNotice(state).title}</h3>
                  <p>{closedNotice(state).text}</p>
                  {opensAt && (
                    <a href={calendarLink(`${title}: registration opens`, opensAt, SITE_URL)} className="btn" target="_blank" rel="noopener">
                      Add a reminder to Google Calendar
                    </a>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>

        {faq.length > 0 && (
          <section className="section" aria-labelledby="faq-h">
            <div className="wrap front questions">
            <div>
              <h2 id="faq-h" className="title">
                Frequently asked questions
              </h2>
              <Prop name="lantern" />
            </div>
            <div className="faq">
              {faq.map((f, i) => (
                <details key={i}>
                  <summary>{f.question}</summary>
                  <p>{f.answer}</p>
                </details>
              ))}
            </div>
            </div>
          </section>
        )}
      </main>

      {organisers.length > 0 && <Organisers people={organisers} />}

      <section className="section closing" aria-labelledby="join-h">
        <Scene name="hall" />
        <div className="wrap front">
          <Prop name="goblets" />
          <div className="closing-panel">
            <h2 id="join-h" className="title">
              Join {title}
            </h2>
            <p>{tagline}</p>
            <a href="#register" className="btn" data-count="register_click">
              {registerLabel}
            </a>
          </div>
        </div>
      </section>

      <section className="sponsor-band" aria-label="Sponsors">
        <div className="wrap front sponsor">
          <p>{sponsors.text}</p>
          <a href={sponsors.href} className="btn">
            {sponsors.label}
          </a>
        </div>
      </section>

      <section className="club-band" aria-labelledby="club-h">
        <div className="wrap front club">
          <div className="club-id">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={club.logo} alt="" width={192} height={192} className="club-logo" loading="lazy" />
            <div>
              <h2 id="club-h">{club.name}</h2>
              <p>{club.text}</p>
            </div>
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

      <footer className="foot wrap front">
        <p>
          Run by the{" "}
          <a href={CLUB_URL} rel="noopener" data-count="club_click">
            SRM Quantum Computing Club
          </a>
          . Challenge tracks are proposed. The programme, round dates, talks and app sprint are tentative.
        </p>
        <p>
          This site counts visits with Google Analytics and Vercel. See the club&apos;s <a href={`${CLUB_URL}/privacy`} rel="noopener">privacy page</a>.
        </p>
      </footer>
    </>
  );
}
