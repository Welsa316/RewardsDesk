# Best Western Plus New Orleans Airport Hotel: website design prototype

A static, navigable prototype of the proposed independent property website
(Property #19119). It exists only to be submitted to BWH Digital Marketing for
preliminary brand compliance review before development begins. It is not
approved and not production-ready.

It is unrelated to the RewardsDesk app in the rest of this repository and
shares no code with it.

## What's here

- `src/pages/*.html`: guest-facing pages (Home, Rooms, Amenities, Corporate & Crew,
  Airport Parking, Location & Contact, Privacy)
- `src/pages/review/*.html`: reviewer documents kept apart from the guest design:
  overview, reservation flow, compliance checklist, items for confirmation
- `src/partials/`: shared header, footer, prototype bar and the two layouts
- `build.mjs`: zero-dependency build that assembles pages into `dist/`. Property
  facts (phone, address, booking URL, legal disclaimer) live in one `SITE`
  object at the top.
- `serve.mjs`: local preview server for `dist/`

## Run locally

```bash
cd bw-mockup && npm run preview
```

Then open http://localhost:4321.

## Deploy to Vercel (separate project)

Create a new Vercel project from this repository and set **Root Directory** to
`bw-mockup`. `vercel.json` already sets the build command (`node build.mjs`),
the output directory (`dist`) and clean URLs. It sends `X-Robots-Tag: noindex`
on every response, and `robots.txt` disallows crawling.

## Deliberately not included

No reservation engine, rates, availability or payments. No backend, and the
forms don't submit. No analytics, tags, cookies or third-party embeds (web fonts load from Google Fonts). No SSOB
code. Book Now links go straight to the property's page on bestwestern.com.
When BWH supplies the SSOB code and link format, change `BOOK_URL` in
`build.mjs`.

## Handoff PDF for BWH

`handoff/make-handoff.cjs` captures desktop and mobile screenshots of every
page from the running preview, then writes
`handoff/BWP-19119-Website-Design-Submission.pdf`, a cover summary followed by
the screenshots. Generated files are not committed.

```bash
npm run preview   # in one terminal
PROTOTYPE_URL=https://your-deployment.vercel.app node handoff/make-handoff.cjs
```

It needs `playwright-core` and a local Chrome. If `playwright-core` isn't
installed here, set `PLAYWRIGHT_CORE` to the path of an installed copy.
