# Working on the Quantathon 4.0 front end

Read `ARCHITECTURE.md` too: it explains how everything connects and the rules for automated assistants.

You can redesign and retheme this site without touching, or even understanding, how
registration works. Run it and it works with placeholder content:

```
npm install
npm run dev
```

With no `.env.local` the page shows "Registration is unavailable right now" in place of the form,
because it has no key for the club's main site. To see and style the real form, ask the club
organisers for a **development** key and put it in `.env.local` (see `.env.example`). Never use or
ask for the production key to design.

While `npm run dev` is running, empty About, Schedule and FAQ sections show clearly marked sample
text so you can style every section. That sample text never reaches a production build.

## You can change

| What | Where |
| --- | --- |
| Colours, fonts, sizes, spacing tokens | `app/theme.css` |
| All styling | `app/globals.css` (base, buttons, form) and `app/sections.css` (the form's parchment, the closing part), `frontend/components/castle.css` (the castle, the track picker and every sheet that hangs on a wall), or add your own CSS files |
| Page layout, sections, order, markup | `app/page.tsx`, `app/layout.tsx` |
| The look and feel of the form and the castle | `frontend/components/`, `frontend/castle/` |
| Each house's name, room, starting ideas and reading list | `frontend/houses.ts` (the track names themselves are in `backend/payload.ts`) |
| Fonts (`next/font`), favicon, page title and description | `app/layout.tsx`, `app/icon.png`, `app/apple-icon.png`, `app/favicon.ico` |
| Words: About, schedule, FAQ, tagline | `frontend/content.ts` |
| The brochure and the poster | Uploaded on the main site when the event is created or edited, and shown here automatically (the poster in the hero, the brochure as a button). Nothing to replace in this repository. `public/Quantathon_4.0_Brochure.pdf` is only the fallback used when the main site has no brochure for the event |
| How dates and times are written | `frontend/format.ts` |
| Add images, icons, new frontend-only components | anywhere under `frontend/`, `public/` |

## You must keep

These are how the page and the form talk to the backend. Restyle around them, do not remove them.

- **The registration form must stay** and must post to `/api/register`, and only there. It is the
  only call the page itself makes to a server. Visit counting (`SiteAnalytics.tsx`) loads separately.
- **Form behaviour in `frontend/components/RegisterForm.tsx`:** keep the field ids (`team`,
  `track0` to `track3`, `n0`/`e0`/`o0`/`p0` for the leader, then `n1`… for each teammate), the leader-first rule (the
  first person listed is the leader and the only one emailed), the single consent checkbox, the
  hidden `website` honeypot field (hidden from people, never remove it), the one-id-per-attempt
  logic, and the Turnstile widget slot. You may change markup and classes; keep what each field
  sends.
- **The form's props** `min`, `max` and `waitlist` come from the event; do not hard-code team sizes.
- **Visit counting:** keep `<SiteAnalytics />` in `app/layout.tsx`, and `data-count="..."` on the Register,
  brochure and club links. Never send anything a person typed: `countAction` takes a fixed name only.
- **The page must read the event through `getEventState()`** and respect `state.open`: show the form
  only when it is open, and show the closed notice otherwise. Do not hard-code dates, venue or
  deadlines; they come from the club's main site.
- Keep the success and error messages truthful: if the email was not sent (`emailSent` false) say so.

## You cannot change (backend, owned by the club's developers)

Everything in `backend/`, `app/api/`, `next.config.ts` and the environment variables.

| Area | What it does |
| --- | --- |
| `backend/payload.ts` | What the form must contain, and how the team becomes the main site's request |
| `backend/register.ts` | The submission pipeline: limits, bot check, call to the main site, error mapping |
| `backend/config.ts`, `backend/state*.ts` | Reading settings and the event |
| `backend/ratelimit.ts` | Abuse brake |
| `app/api/register/route.ts` | The one endpoint the form posts to |

Never put the event key, the main site address or any secret in frontend code, and never call the
main site from the browser. Only `NEXT_PUBLIC_` variables are visible to the browser.

If you need the backend to do something new (another form field, another message), ask the
club's developers. Do not work around it in the frontend.

## Safety net

`npm test` includes `tests/boundary.test.ts`, which fails if frontend code imports private backend
modules, reads a secret environment variable, mentions the key or the main site's address, or calls
anything other than `/api/register`. Run `npm test`, `npm run typecheck` and `npm run build` before
you send changes back.
