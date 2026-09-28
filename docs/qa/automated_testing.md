# Automated testing

Companion to [`manual_testing.md`](manual_testing.md), which stays the checklist for feel, mobile, and real input. This file is the record of what a machine checks, so nobody re-tests it by hand.

Stack decision and rationale: **D28** in [`../decisions.md`](../decisions.md).

## Running it

| Command | What it runs | Needs |
|---|---|---|
| `npm test` | Unit tests (pure logic) | Nothing — plain Node, <1s |
| `npm run test:watch` | Unit tests, watch mode | Nothing |
| `npm run test:e2e` | End-to-end in a real browser | Docker + `npx supabase start` |
| `npm run test:e2e:ui` | Same, in Playwright's UI runner | Docker + `npx supabase start` |

E2E boots its own Expo web server on **port 8091** (so it never collides with a dev server on 8090) and points it at the local Supabase stack. First run needs `npx playwright install chromium`.

## Why e2e uses a local Supabase, never the hosted project

`npx supabase start` runs Postgres + Auth + PostgREST in Docker with this repo's migrations applied, so RLS, the `create_trip` / `ensure_trip_days` RPCs, and FK side effects (`on delete set null` → Ideas) are all exercised for real. Mocking the backend would hide precisely the bug class e2e exists to catch — a mock encodes what you *believe* the server does, and much of TripFold's logic lives in Postgres.

The CLI's demo keys are fixed and public, so **e2e needs no secrets**, locally or in CI. `assertLocalOnly()` in `e2e/support/local.ts` refuses to run against any non-loopback host, and checks the key's JWT issuer is `supabase-demo` — a hard stop against tests ever touching production, where `service_role` would bypass RLS entirely.

Each test mints its own throwaway user and seeds through the API, so tests never depend on each other's data.

## Coverage today

**Account cache isolation — 2026-09-28**
- Unit: `src/providers/account-cache.test.ts` (5 tests) covers sign-out/re-entry, direct account switching, same-user refresh preservation, cancellation of an in-flight query, isolation from late mutation rollback, and account-scoped keys.
- Browser: `e2e/account-switch.spec.ts` switches identities through a second tab while the original app stays mounted, delays the new account's trip list, verifies the previous trip is absent during loading, then checks cross-tab sign-out. It uses real local Supabase accounts; reloading the original page would hide the regression.

**Unit — `src/features/itinerary/drag-model.test.ts` (18 tests)**
Container id round-tripping, bucket group building, and every branch of `resolveDrop()`: order-key placement between neighbours, index maths, no-op and null paths, cross-day/Ideas moves, and all four D21 exact-time cases.

**E2E — `e2e/drag.spec.ts` (14 tests)** — P5 web drag-and-drop
- *Placement*: upward reorder, downward reorder inserting between two neighbours, cross-day, idea → day, day → Ideas
- *Container shapes*: flat day, bucketed day, empty day, empty bucket, empty Ideas (empty containers only become drop targets **while** a drag is running)
- *D21 in a browser*: cross-bucket clears the exact time; within-bucket keeps it; cross-day at Anytime keeps it
- *Lifecycle*: Escape cancels; the board reorders optimistically before the server replies; a rejected write rolls the row back
- *Accessibility*: the full keyboard lift → move → drop path

Assertions read the database back rather than trusting the DOM, because an optimistic cache update can display a move the server never accepted.

## Not covered yet

Ranked by value, not effort:

1. **Regression tests for the 2026-08-23 fixes** — items relocating to Ideas after a date change (the cache-invalidation bug), and the date range picker. Both were verified by hand only.
2. **P2 undo-toast delete** — the deferred-delete grace window, restore-in-place, and the flush on unmount.
3. **P4 time-based auto-placement** on save, and its interaction with D21.
4. **Item edit sheet**, the 8 item types, and the bucket picker.
5. **Trip CRUD and shelf grouping** — Now / Upcoming / Past / undated.
6. **Auth flow** (magic link) and **mobile viewport**.

Out of reach for this stack: native iOS/Android (including native drag, still deferred to device builds) and anything MapLibre.

## Known gap in the migrations

`supabase/migrations/` contains no `GRANT` statements — the hosted project works only because it was created while Supabase still auto-exposed new `public` tables. A database built from the migrations alone is unreachable by the app (`permission denied for table …`), so `supabase/seed.sql` re-adds the grants **locally only**. See the open question in [`../decisions.md`](../decisions.md); the fix is to capture production's real grants into a migration with `npx supabase db diff --linked -f capture_grants`.
