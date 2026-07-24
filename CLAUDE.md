# CLAUDE.md — TripFold

Working context for Claude Code sessions in this repo.

## What this project is

TripFold: mobile-first trip planning & tracking app. Positioning: **"where your trip plan lives"** — import plans from anywhere (ChatGPT text/images, notes, group chats), track booking coverage, follow the plan mid-trip, share at any friction level. NOT an OTA, NOT an AI trip generator. Full thesis: `docs/product/positioning.md`.

This is the v2 fresh start (2026-07). The old email-first codebase is archived at `C:\Projects\TripFold-old` — reference only (its email parsers get ported in Phase 8; everything else there, including its CLAUDE.md and multi-agent docs, is superseded).

## Current state (2026-07-23)

**Phases 0 and 1 complete + polished. Phase 2 fully designed (D22–D27), not yet built.** The app runs on web (Expo, `npx expo start --web --port 8090`) against the real Supabase project.
- **Phase 0**: magic-link auth, trip CRUD, magazine shelf (covers, Now/Upcoming/Past), edit-trip-details with day regrow.
- **Phase 1 (itinerary core, complete)**: days materialized from dates; typed color-coded items (place/food/activity/lodging/flight/transport/car_rental/note); part-of-day buckets (Morning/Afternoon/Evening) + optional exact time; move items between days and to/from an **Ideas** bucket; item edit sheet.
- **Phase 1 polish backlog done** (commit `9abef1b`): P1 new-trip end≥start guard; P2 undo-toast delete (deferred delete + restore, `components/Toast.tsx`); P3 optimistic reorder; P4 time-based auto-placement on save (`placeByTime`, edit-sheet bucket follows time); **P5 web drag-and-drop** via `@dnd-kit` behind a platform split (`ItineraryBoard.web.tsx` + `WebDayCard.tsx`; native keeps arrow `ItineraryBoard.tsx`/`DayCard.tsx`). *Web drag typechecks + bundles clean but is not yet interactively verified.* Native drag still deferred to device builds. P6 calendar picker → Phase 2.

**Next major work: Phase 2 — Booking coverage.** Design is settled (see decisions D22–D27); build sequence in the plan. Key resolutions: one flexible `activity` type with ticketing as a `booking_state` attribute (no `event` type, D22); coverage derived from the plan, not a `destination` (removed, D24) — nights from dates + seeded outbound/return legs, gaps computed / dismissals stored (D23); Itinerary|Bookings tab + dedicated per-booking detail pages (D25); text proof now, file/QR proof via import (D26); booking-only cost total + auto categories (D27). **Booking schema already exists** in `init.sql` — near-zero migration (only a small dismissal-override column in the coverage step). Build order: data layer → per-type forms → detail page → booking→plan rendering → Bookings tab → coverage engine + `coverage_rules.md` → dashboard → P6 calendar picker + remove destination. See `docs/roadmap.md` + `docs/decisions.md`.

## Testing / dev notes

- Manual-test checklist: `docs/qa/manual_testing.md`.
- E2E in the in-app browser: sign-in uses magic link, so for automated testing mint a session with `node scripts/e2e-session.mjs <service_key> <anon_key> <email>` and inject it into localStorage (`sb-<ref>-auth-token`). Always clean up the test user + trips afterward. `.e2e-session.json` is gitignored.
- Known RN-web gotcha (already hit): `Modal animationType="slide"` renders offset ~1 viewport down on tall pages — use `"fade"`. Bottom sheets need a height-bounded ScrollView so actions stay reachable.

## Stack (decided — don't relitigate; see docs/decisions.md)

- Expo (React Native) + TypeScript, Expo Router; **universal app** — iOS/Android/web targets from Phase 0 ("web for planning, phone for tracking"); **dev builds/prebuild, not Expo Go** (native modules: MapLibre, share extension)
- Maps: **MapLibre** everywhere (native module + maplibre-gl on web), free vector tiles — chosen for custom dark style, offline tiles, web support
- Supabase: Postgres + Auth (accounts-first) + RLS (checks `trip_members`, never `created_by`) + Realtime (unused until Phase 6) + Edge Functions (LLM calls, share links)
- TanStack Query (server state, cache-first offline reads), Zustand (UI state)
- Schema lives in `docs/design/product_design.md` §4 — items are rows with fractional `order_key`, never JSON blobs per day
- **Reversibility rule (D19)**: only one-way doors are locked (framework, DB/schema/RLS, identity, platform). LLM/geocoding/tiles/routing/push are *defaults behind adapter seams* (`services/*.ts`, one module per external service) — decided at the phase that needs them; don't hard-wire a provider outside its seam

## Non-negotiable design rules (from Phase 0)

1. All trip UI times are destination-local (current chapter's TZ); flights show both endpoints' local times.
2. Night coverage: overnight transit auto-covers; "no stay needed" overrides; never show false gaps.
3. Import never silently drops text — leftovers become Ideas notes, preview says so.
4. Travel-leg durations only from real routing data; otherwise unlabeled connectors.
5. Status is always color + word, never color alone. Semantic colors (teal confirmed / gold action / coral now) are never decorative.
6. Serif display voice only ≥17pt; data is always mono; UI is sans. Tokens in `docs/design/ui_design.md` §2.
7. Solo trips render zero collaboration chrome; components have empty collab slots.

## Docs

`docs/INDEX.md` is the registry — every doc, its job, when to update. Update `docs/decisions.md` (append a row) whenever a decision is made; keep `docs/roadmap.md` canonical for scope. Mockups: `docs/design/mockups/tripfold-ui-direction.html`, published at https://claude.ai/code/artifact/460d98cc-96bb-4675-b9c1-8c9109373d7f (redeploy via that same file).

## User preferences observed

- Wants evidence-backed design decisions (research before proposing); iterate visually via the mockups artifact.
- UI bar: "users happy and willing to use the app when they see it" — judge changes against that.
- Discussion style: propose + explain trade-offs, let the user pick on genuine product forks.
