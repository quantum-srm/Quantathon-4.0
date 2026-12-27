# Quantathon 4.0 site: how it works

Read this before changing anything. It is written for people and for automated coding assistants.
If you are an assistant, read the whole file, then the rules in section 9.

## 1. What this is

A small public website for Quantathon 4.0 (event page and team registration form).

It is **only a front end**. It has no database, stores nothing, sends no email, and decides nothing
about who gets a place. All of that belongs to the club's **main site** (the SQCC platform). This
site collects a team's details and passes them to the main site, which does the processing, the
capacity and duplicate checks, the storage, and the email to the team leader.

## 2. There are no webhooks

People often assume a hook or callback exists. It does not. The whole connection is ordinary
request and response, started by this site's server:

```
Visitor's browser                This site (Next.js server)               Main site (SQCC platform)
─────────────────                ──────────────────────────               ─────────────────────────
GET /            ───────────────►  page.tsx runs on the server
                                   getEventState() ───── GET /api/events/{slug}/external ───►  returns title, dates,
                                                    ◄──── JSON (cached 30 s)                   venue, team size, open?
                  ◄───────────────  HTML with live facts

POST /api/register ─────────────►  backend/register.ts
 (the form's JSON)                  1. rate limit        2. honeypot
                                    3. validate          4. optional Turnstile check
                                    5. POST /api/events/{slug}/external/registrations
                                       with  Authorization: Bearer <event key>  ──────────►  authenticates the key,
                                                                                              checks window, size,
                                                                                              capacity, duplicates,
                                                                                              saves the team in one
                                                                                              transaction, emails the
                                                                                              LEADER only
                  ◄───────────────  plain answer {ok, status, emailSent}  ◄── JSON ─────────
```

- The main site **never** calls this site. Nothing needs a public URL for callbacks.
- This site **pulls** the event details on every page render (cached 30 seconds) and **pushes** one
  registration per form submission.
- The browser only ever talks to this site. It never sees the key or the main site's address.

## 3. The connection to the main site

### Credentials

A per-event **API key** (`sqev_…`) created by a club admin on the event's admin page under
"External registration keys". It is shown once, stored on the main site only as a hash, expires
after 180 days and can be revoked there. Revoking or expiry makes this site show "Registration is
unavailable"/"try again" until a new key is put in `EVENT_API_KEY`.

A key works for **one event only**. It cannot read or write anything else.

### Settings (environment variables, server only)

| Variable | Required | Meaning |
| --- | --- | --- |
| `QUANTUM_API_BASE` | yes | Main site address, no trailing slash, e.g. `https://sqcc.in` |
| `EVENT_SLUG` | no | The event's slug on the main site. Default `quantathon-4-0` |
| `EVENT_API_KEY` | yes | The key above. Must start with `sqev_`. Never commit it, never expose it |
| `TURNSTILE_SECRET_KEY` | no | Turns on the Cloudflare bot check (server side) |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | no | The matching public widget key. Both Turnstile variables must be set together |

If `QUANTUM_API_BASE` or `EVENT_API_KEY` is missing (or the key does not start with `sqev_`), the
site fails closed: the page shows "Registration is unavailable right now" and `/api/register`
answers 503. Only `NEXT_PUBLIC_` variables ever reach the browser.

### The main site's endpoints (the only ones this site uses)

All paths are under `{QUANTUM_API_BASE}/api/events/{slug}/external`. Every request carries
`Authorization: Bearer <key>`. Responses are JSON and never cached.

| Method and path | Used by | Purpose |
| --- | --- | --- |
| `GET  /external` | `backend/state-server.ts` | The event's public facts and whether registration is open |
| `POST /external/registrations` | `backend/register.ts` | Register one whole team in one call |
| `GET  /external/registrations/{externalId}` | not used yet | Look up a team's status later (exists for a future status page) |

**`GET /external` answer** (parsed by `backend/state.ts`):

```json
{ "ok": true, "title": "Quantathon 4.0", "startsAt": "2027-03-16T22:00:00.000Z",
  "endsAt": "…", "venue": "TP / TP2", "brochureUrl": "…", "posterUrl": "…", "registrationOpensAt": "…", "registrationClosesAt": "…",
  "open": true, "reason": null, "teamSize": { "min": 2, "max": 4 }, "spotsLeft": null, "waitlist": false }
```

When `open` is false, `reason` is one of `NOT_YET_OPEN`, `CLOSED`, `FULL`, `NOT_ACCEPTING`.
`teamSize.max` null means the event takes no external teams, and this site treats that as "unavailable".

**`POST /external/registrations` request** (built by `toApiBody` in `backend/payload.ts`):

```json
{ "externalId": "d3b0…-uuid", "teamName": "Qubit Breakers", "track": "Quantum Algorithms",
  "members": [
    { "name": "Ada", "email": "ada@x.org", "organisation": "SRM", "phone": "+91…", "consent": true, "isLeader": true },
    { "name": "Bob", "email": "bob@x.org", "organisation": "SRM", "consent": true, "isLeader": false } ] }
```

Rules the main site enforces: exactly one leader (this site makes the first person the leader),
`track` is one of the names in `TRACKS` (`backend/payload.ts`); the main site stores it with the team and
repeats it in its reply, and this server logs an error if the reply comes back without it.
`consent` must be `true` for everyone, 1 to 20 members (the event's own min/max also apply), emails are
lower-cased, `externalId` is 1 to 80 characters from `A-Z a-z 0-9 _ -`. `phone` is omitted when blank.

**Answers and what this site does with them** (`backend/register.ts` and `messageFor` in `backend/payload.ts`):

| Main site answer | Meaning | What the visitor sees |
| --- | --- | --- |
| `201` `{ok:true, status:"CONFIRMED"/"WAITLISTED", emailSent}` | Team saved | Success page; says honestly whether the email went out |
| `200` with `repeated:true` | Same `externalId` sent again (retry or double click) | Treated as success, nothing duplicated |
| `409 DUPLICATE_MEMBER` + `emails` | A listed person is already on a team | Message naming the addresses |
| `409 FULL / CLOSED / NOT_YET_OPEN / NOT_ACCEPTING` | Event not taking teams now | The matching plain message |
| `422 TOO_SMALL / TOO_LARGE / DUPLICATE_IN_TEAM / TEAMS_NOT_ACCEPTED` | Team shape refused | Message from the main site, or a generic one |
| `400 INVALID_BODY` | Form data refused | "Please check the form" |
| `401`, `429 RATE_LIMITED`, `5xx`, network error | Our key, throttling or an outage | **Neutral** "try again" (HTTP 503). Visitors are never told about keys or limits |

Registration is **all or nothing**: a team is saved whole, or not at all. A team that does not fit is
waitlisted whole (if the event has a waitlist), never split. Only the **team leader** is emailed, and
that email is sent by the main site, not by this site. Waitlisted external teams are not promoted
automatically: an organiser handles them on the main site.

## 4. How a registration flows, step by step

1. The page (`app/page.tsx`) is rendered on the server. `getEventState()` reads the event. If the
   event is unknown/unreachable the form is replaced by an "unavailable" notice. If `open` is false a
   closed notice is shown. If open, `RegisterForm` is rendered with `min`, `max`, `waitlist`.
2. The visitor fills the form in the browser (`frontend/components/RegisterForm.tsx`). The browser
   validates with the shared schema (`registerSchema`) for fast feedback, and makes one id per attempt
   (`crypto.randomUUID()`), kept across retries so the same attempt can never create two teams.
3. The form `POST`s JSON to `/api/register` (`app/api/register/route.ts`), the only call the browser makes.
4. `handleRegister` (`backend/register.ts`) runs, in order: per-IP rate limit (30 per 10 minutes) →
   honeypot (a filled hidden `website` field gets a fake success and no call is made) → schema
   validation → optional Turnstile check (fails closed) → the call to the main site with the key.
5. The main site's answer is turned into one plain reply the browser understands.
6. On success the form shows the result. The id is cleared so a new registration starts fresh.
   After a refusal that the visitor can fix (400/409/422) the id is also cleared.

## 5. File-by-file

### Backend (owned by the club's developers: do not change without them)

| File | Does |
| --- | --- |
| `backend/payload.ts` | The form's rules (`registerSchema`), conversion to the main site's request (`toApiBody`), and the wording of every error (`messageFor`). Shared with the browser for validation |
| `backend/register.ts` | The whole submission pipeline described in section 4, step 4. Holds the key, so server only |
| `backend/config.ts` | Reads the environment; returns `null` (fail closed) if unset |
| `backend/state.ts` | Parses and trusts-nothing-reads the main site's event answer into `EventState` |
| `backend/state-server.ts` | `getEventState()`: fetches the event with the key, cached 30 s (`next.revalidate`) |
| `backend/ratelimit.ts` | Small in-memory sliding-window limiter (per server instance; a brake, not a guarantee) |
| `app/api/register/route.ts` | The single endpoint the form posts to; reads the caller's IP, calls `handleRegister` |
| `next.config.ts` | Security headers (no framing, nosniff, referrer policy, permissions policy) |
| `.env.example` | The settings list (no real values) |
| `package.json`, `package-lock.json`, `tsconfig.json`, `vitest.config.ts` | Tooling and dependency versions |

### Frontend (open to designers; see `FRONTEND.md` for the rules)

| File | Does |
| --- | --- |
| `app/page.tsx` | Page layout and sections; reads the event; chooses form / closed notice / unavailable notice |
| `app/layout.tsx` | Fonts (`next/font`), page title and description, theme colour, loads the CSS |
| `app/theme.css` | Design tokens: colours, fonts, type scale, spacing |
| `app/globals.css` | Base styles, buttons, registration form and footer |
| `app/sections.css` | The form's parchment, and the closing part |
| `app/icon.svg` | Favicon |
| `frontend/components/PdfPreview.tsx` | Draws a page of a PDF poster as a picture in the visitor's browser (pdf.js). Needs the main site to allow cross-site reads of the file, which it does |

The brochure and the poster are uploaded on the main site with the event. The state call returns `brochureUrl` and `posterUrl` (null when the event has none, or is not yet published), and this site shows them: the poster in the hero, the brochure as a button. The main site serves the brochure at `https://sqcc.in/api/events/quantathon-4-0/brochure`, a fixed address that always returns the newest upload. The page may link there instead of the bundled PDF; that is a frontend choice and needs no backend change.
| `.github/workflows/ci.yml` | Runs typecheck, tests and build on every pull request and push |
| `frontend/content.ts` | The words: about, tracks, programme, organisers, student team, FAQ, tagline. Empty list = section hidden in production; sample text appears only in `npm run dev` |
| `frontend/format.ts` | Dates and times in India time (`formatDay`, `formatTime`, `formatRange`) |
| `frontend/components/RegisterForm.tsx` | The registration form (dynamic member rows, errors, honeypot, Turnstile slot, success screen) |
| `frontend/components/Castle.tsx`, `castle.css` | The whole page is one walk: the lake, the bridge, the four doors and each track's room, then the sections in `app/page.tsx` marked `data-place` (tower, pier, hall, desk, library, lake). Every `.hung` element inside one is a sheet on a wall there, laid over it with a CSS matrix, so its words stay ordinary page text. A new sheet needs no 3D work: add a `.hung` element. A gate with a progress bar covers the page, and holds the scroll, until the castle is built; after 30 seconds, or if the visitor asks, the pictures open instead (and if the script never arrives, CSS alone opens the gate at 40 seconds). Falls back to pictures and a plain list without WebGL |
| `frontend/houses.ts` | The four houses, one per track, and the chosen one, shared by the castle and the form |
| `frontend/castle/` | The 3D castle: `world.ts` (camera, light, entry point), `outside.ts`, `nature.ts` (mountains, spruces, flowers, grass), `day.ts` (the hours: every outdoor colour, the sun and moon, haze and mist), `inside.ts`, `rooms.ts`, `wing.ts` (stair tower, pier, library, and where each sheet hangs), `candles.ts`, `broom.ts`, `quantum.ts` (circuits, Bloch spheres, instruments), `materials.ts`, `kit.ts` (building parts), `noise.ts`, `film.ts` (mist and light shafts, bloom, colour) |
| `public/castle/` | Textures, pictures and furniture for it, and `still-*.webp`, the fallback pictures. Sources in `CREDITS.md` |

### Tests (`npm test`)

| File | Guards |
| --- | --- |
| `tests/backend/payload.test.ts` | Form rules, leader rule, request shape, error wording |
| `tests/backend/register.test.ts` | The pipeline: key header, honeypot, 409/422 mapping, 401/429/5xx hidden, no key leak, rate limit, bot check, `emailSent` |
| `tests/backend/ratelimit.test.ts` | The limiter |
| `tests/backend/config-state.test.ts` | Config fail-closed; reading the event answer |
| `tests/frontend/format.test.ts` | India-time formatting |
| `tests/boundary.test.ts` | **The front/back boundary** (section 8) |

## 6. Run, check, build

```
npm install
cp .env.example .env.local     # fill in a DEVELOPMENT key; never use the production key to design
npm run dev                    # http://localhost:3000
npm run typecheck && npm test && npm run build
```

Test against a development copy of the main site, never production: a real submission creates a real
team and emails a real leader. Use addresses ending in `@example.invalid` when testing.

## 7. Operating it

- **Event facts change** (date, venue, deadline, team size, capacity): edit the event on the main
  site. This page follows within about 30 seconds. No redeploy.
- **Words change** (about, tracks, programme, organisers, FAQ): edit `frontend/content.ts`, redeploy.
- **Key expiring or leaked**: create a new key on the main site, put it in `EVENT_API_KEY`, redeploy
  or update the environment variable, then revoke the old one.
- **Registration closed early / reopened**: done on the main site; this site follows.
- **Visitors see "try again"**: usually a missing/expired/revoked key, a wrong `QUANTUM_API_BASE`, the
  event not in "Registered on our own site" mode, or a main-site outage. Check the host's server logs.

## 8. What must never break (invariants)

1. The key and the main site's address exist **only** on the server (`backend/`, `app/api/`). The
   browser calls only `/api/register`.
2. The first person on the form is the one leader. Exactly one leader is sent.
3. Every request for one attempt reuses the same `externalId`.
4. Consent is a required tick for the whole team; `consent: true` is sent for every member.
5. The honeypot field `website` exists, is invisible to people, and a filled one makes **no** call.
6. Visitors never see key, throttling or authentication wording; those become a neutral "try again".
7. The success screen must tell the truth about `emailSent`.
8. Team size limits come from the main site; never hard-coded.
9. The page must not show the form when `open` is false.
10. Nothing in `frontend/` imports private backend files or reads a secret variable.

`tests/boundary.test.ts` enforces 1 and 10 mechanically. The rest are covered by the backend tests
or by review. Change these only together with the main site's developers.

## 9. Rules for automated coding assistants

- Read this file and `FRONTEND.md` completely before editing.
- **Do not edit** `backend/`, `app/api/`, `next.config.ts`, `package.json`, lockfiles, `.env*`,
  `tests/backend/`, `tests/boundary.test.ts` or this file unless the user explicitly asked for a
  backend change and confirms they are a club developer. If a request seems to need a backend
  change (a new form field, a new message, another endpoint), stop and say so. Do not work around it
  in the frontend.
- Never put a secret, a key, the main site's address or a `sqev_` value in any file, test, log or
  commit. Never read or print `.env.local`.
- Never call the main site directly, and never send a real registration to production while testing.
- Never weaken, skip or delete a test to make a change pass, and never edit `tests/boundary.test.ts`
  to allow something it forbids.
- Do not invent event facts. Dates, venue, deadlines and sizes come from the main site; words come
  from the organisers via `frontend/content.ts`. Do not add content the brochure or organisers did not give.
- This project uses a Next.js version whose APIs differ from older releases. Check
  `node_modules/next/dist/docs/` before using a Next API you are unsure of.
- Keep changes small. Before finishing run `npm run typecheck`, `npm test` and `npm run build`, and
  report exactly what was and was not verified.
- Do not add assistant-tool config files or attribution lines to commits, code or docs.

## 10. Who owns what

`.github/CODEOWNERS` marks `backend/`, `app/api/` and the tooling files as owned by the club's
developers. GitHub enforces that only if branch protection with "Require review from Code Owners" is
turned on for `main` (a repository setting; see the README).
