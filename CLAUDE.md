# CLAUDE.md — TripFold

Working context for Claude Code sessions in this repo.

## What this project is

TripFold: mobile-first trip planning & tracking app. Positioning: **"where your trip plan lives"** — import plans from anywhere (ChatGPT text/images, notes, group chats), track booking coverage, follow the plan mid-trip, share at any friction level. NOT an OTA, NOT an AI trip generator. Full thesis: `docs/product/positioning.md`.

This is the v2 fresh start (2026-07). The old email-first codebase is archived at `C:\Projects\TripFold-old` — reference only (its email parsers get ported in Phase 8; everything else there, including its CLAUDE.md and multi-agent docs, is superseded).

## Current state (2026-09-28)

**Phases 0 and 1 complete, polished and verified. Phase 2 fully designed (D22–D27); its calendar picker and hotel-coverage slice are built; other booking types remain pending.** The app runs on web (Expo, `npx expo start --web --port 8090`) against the real Supabase project.
- **Phase 0**: magic-link auth, trip CRUD, magazine shelf (covers, Now/Upcoming/Past), edit-trip-details with day regrow.
- **Phase 1 (itinerary core, complete)**: days materialized from dates; typed color-coded items (place/food/activity/lodging/flight/transport/car_rental/note); part-of-day buckets (Morning/Afternoon/Evening) + optional exact time; move items between days and to/from an **Ideas** bucket; item edit sheet.
- **Phase 1 polish backlog done** (`9abef1b`): P1–P4 (end≥start guard, undo-toast delete, optimistic reorder, time-based auto-placement) and **P5 web drag-and-drop** via `@dnd-kit` behind a platform split (`ItineraryBoard.web.tsx` + `WebDayCard.tsx`; native keeps arrow `ItineraryBoard.tsx`/`DayCard.tsx`). Native drag still deferred to device builds.
- **Phase 2 step 8 shipped** (`fe48586`): calendar range picker (`components/DateRangePicker.tsx`) replacing the raw date inputs, and `destination` removed from the UI (D24 — column kept, no migration). Verified on web; fixed along the way: items vanishing from the board after a date change (`save.onSuccess` did not invalidate `['items', id]`, so a regrow that relocates items to Ideas was invisible until reload), a cross-year same-month range label bug, and a blank day count on single-day ranges.
- **P5 now verified** (2026-08-25) by an automated suite, which caught two real defects: `closestCorners` resolved every drop to the enclosing day container (so dragging a row *upward* silently did nothing), and a pointer-first collision strategy left `over` null for keyboard drags. Both fixed; drop resolution now lives in a pure, unit-tested `resolveDrop()` in `drag-model.ts`.

**Phase 2 hotel slice implemented (2026-09-28):** Bookings tab, date-based stay form/detail sheet, booking status and optional provider/confirmation/address/notes, missing-night coverage, overlaps/out-of-trip warnings, no-stay overrides, and date-derived itinerary summaries. See `docs/engineering/coverage_rules.md`. Migration `20260928000002_stay_coverage.sql` is applied locally only. Text proof is recorded, not externally verified. Automatic overnight-transit coverage, transport/ticket forms, booking costs, dashboard coverage and imported proof remain pending. Fixed-date reservation protection now also covers non-stay items (D35): independent reservation_date, explicit calendar editing, no drag/reorder, and visible missing/out-of-range warnings. Migration 20260928000003_fixed_reservations.sql is applied locally only. Next: full transport/ticket forms and arrival endpoints.

## Testing / dev notes

- **Account cache isolation (2026-09-28):** AuthProvider owns an identity-specific QueryClient. Account changes clear/replace it and remount screens; same-user token refreshes preserve it. All trip/day/item keys and invalidations use `accountKeys` with the current user ID. Late mutations retain the retired client; deferred delete cleanup and navigation callbacks must check `isCurrentAccount()` before acting after an identity change. Unit and cross-tab browser regressions cover isolation. No persistent offline cache is implemented yet.
- Manual-test checklist: `docs/qa/manual_testing.md`.
- **Tests (D28)**: `npm test` = jest unit tests on pure logic (no services, <1s). `npm run test:e2e` = Playwright in a real browser against a **local** Supabase (`npx supabase start`, needs Docker) — never the hosted project; `assertLocalOnly()` enforces that. Coverage and gaps: `docs/qa/automated_testing.md`.
- **Explicit API grants (2026-09-28)**: `20260928000001_explicit_api_grants.sql` declares permissions for the five TripFold tables and three callable functions. Authenticated membership access is read-only; anonymous direct access is denied. RLS is unchanged. `seed.sql` contains no permissions. Applied/verified locally only; deploy through the normal hosted migration process. SQL regression: `supabase/tests/api_permissions.sql`.
- Ad-hoc manual poking against the hosted project: mint a session with `node scripts/e2e-session.mjs <service_key> <anon_key> <email>` and load the printed URL. Note `@example.com` addresses are rejected — use another domain. Clean up test trips afterward; `tripfold@test.com` is kept deliberately as a reusable tester account.
- Known RN-web gotcha (already hit): `Modal animationType="slide"` renders offset ~1 viewport down on tall pages — use `"fade"`. Bottom sheets need a height-bounded ScrollView so actions stay reachable.

## Stack (decided — don't relitigate; see docs/decisions.md)

- Expo (React Native) + TypeScript, Expo Router; **universal app** — iOS/Android/web targets from Phase 0 ("web for planning, phone for tracking"); **dev builds/prebuild, not Expo Go** (native modules: MapLibre, share extension)
- Maps: **MapLibre** everywhere (native module + maplibre-gl on web), free vector tiles. **Planned direction revised 2026-09-26 (D29–D32):** Trip/Day views and shared booking gaps (Phase 4), reviewed actual arrival points (Phase 5), fixed-time day checks before optimization (Phase 7). Daylight readability + optional dark styling; schematic connections are not routes. D29 supersedes D7; D32 protects future fixed commitments from D21's time-clearing drag behavior. Product/UI specs govern; old map mockups are not current behavior.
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
