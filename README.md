# TripFold

> **TripFold is where your trip plan lives.**
> Make your plan anywhere — ChatGPT, a blog, your notes, a group chat — then TripFold makes it runnable: every day glanceable, every booking tracked and proven, every change instantly everyone's.

A mobile-first trip planning & tracking app (Expo React Native + Supabase). Not an OTA, not an AI trip generator: we own **import → track → follow → share**.

## Product direction

- **Import-first**: paste a ChatGPT itinerary (text *or* image) and get a structured, editable, day-by-day plan in under two minutes.
- **Booking coverage**: the plan itself declares which bookings should exist — uncovered hotel nights and unbooked legs show as visible gaps, not surprises at check-in.
- **Built for mid-trip**: Now strip, destination-local times, offline proof of every confirmation.
- **Sharing at every friction level**: live link (no account needed) → designed image export with a QR back to the live plan → co-planning with booking claims.
- **Looks like a travel magazine, reads like a flight deck**: full-bleed destination covers outside, airport-board data discipline inside.

## Status

**TripFold has started Phase 3.** From an existing trip's Itinerary, **Import plan** previews pasted text under matching dates and shows which lines will go to Ideas. When the server-side provider is configured, **Read screenshot** adds image text to the editable draft, and **Preview with AI** suggests dates and activity ticket details. Confirm the reviewed entries and select any tickets you want to save as booked. [Import rules](docs/engineering/import_pipeline.md)

The app also supports email-link sign-in, trip editing, day-by-day planning, and booking coverage. Stay, flight, transport, activity ticket, and car rental details open from either tab, and fixed dates survive trip-date changes. [Booking rules](docs/engineering/coverage_rules.md)

Previous incarnation (email-first booking aggregator) archived at `../TripFold-old`.

## Development

```bash
npm install
npx expo start --web --port 8090   # web target, against the hosted Supabase project
```

Requires a `.env` with `EXPO_PUBLIC_SUPABASE_URL` / `EXPO_PUBLIC_SUPABASE_KEY` (see `.env.example`).

Before running this version against a Supabase project, apply the migrations through `20261206000003_transit_local_details.sql`. The trip screen reads the booking fields, stay overrides, and transit links.

### Tests

```bash
npm test          # unit tests — pure logic, no services needed
npm run test:e2e  # end-to-end in a real browser (needs Docker + `npx supabase start`)
```

E2E runs against a **local** Supabase stack, never the hosted project, and needs no secrets. What is and isn't covered: [`docs/qa/automated_testing.md`](docs/qa/automated_testing.md).

## Documentation

Start at [`docs/INDEX.md`](docs/INDEX.md) — the registry of every design file.
Key entries: [positioning](docs/product/positioning.md) · [roadmap & MVP scope](docs/roadmap.md) · [product design](docs/design/product_design.md) · [UI/UX spec](docs/design/ui_design.md) · [decision log](docs/decisions.md) · [mockups](docs/design/mockups/tripfold-ui-direction.html)
