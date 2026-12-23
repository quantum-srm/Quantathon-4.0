# Quantathon 4.0 site

The public page and team registration form for Quantathon 4.0. It is only a front end: it never
touches the club's database. When a team registers, this site's server sends the team to the
club's main site with a per-event API key, and the main site does the processing, the capacity
and duplicate checks, and the email to the team leader.

**Start with `ARCHITECTURE.md`**: how the site connects to the main site (there are no webhooks), every file and what it does, the rules that must not break, and the rules for automated assistants.

## How it fits together

- The page reads the event live from `GET {QUANTUM_API_BASE}/api/events/{slug}/external` (cached
  30 seconds): title, dates, venue, team size, registration window, whether it is open. Edit the
  event on the main site and this page follows.
- The form posts to this site's `/api/register`. That route checks the form, optionally checks
  Cloudflare Turnstile, and posts to `.../external/registrations` with the key. The key never
  reaches the browser.
- Each form attempt has one id, so a double click or a retry cannot register a team twice.
- Only the team leader (the first person listed) is emailed, by the main site.

## Setup

```
npm install
cp .env.example .env.local   # then fill it in
npm run dev
```

On the main site: set the event's registration to "Registered on our own site", set the team
sizes, and create a key in the event's admin page. Put that key in `EVENT_API_KEY`. Keys expire
after 180 days and can be revoked there.

The words that are not facts the main site knows (About, schedule, FAQ) live in `frontend/content.ts`.
Empty sections are not shown in production (sample text shows only in `npm run dev`).

**Designers and front-end contributors: read `FRONTEND.md`.** It lists what you can change (styling, layout, words) and what belongs to the backend (`backend/`, `app/api/`).

## Checks

`npm run typecheck`, `npm test`, `npm run build`.

## Protecting the backend on GitHub

`.github/CODEOWNERS` lists the backend files and their owners. GitHub only enforces it once branch protection is on: Settings, Branches, add a rule for `main`, tick "Require a pull request before merging" and "Require review from Code Owners", and "Require status checks" for the test run.
