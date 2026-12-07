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

**Unit — `src/features/itinerary/drag-model.test.ts` (23 tests)**
Container id round-tripping, bucket group building, and `resolveDrop()`: order-key placement between neighbours, index maths, no-op and null paths, cross-day/Ideas moves, D21 exact-time cases, and protection for fixed reservations.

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
2. **P2 undo-toast delete** — expiry of the deferred-delete grace window and the flush on unmount. The item editor test covers Undo.
3. **P4 time-based auto-placement** on save, and its interaction with D21.
4. **Item editing across all eight item types** and the bucket picker.
5. **Trip CRUD and shelf grouping** — Now / Upcoming / Past / undated.
6. **Auth flow** (magic link) and **mobile viewport**.

Out of reach for this stack: native iOS/Android (including native drag, still deferred to device builds) and anything MapLibre.

## Database permissions and lint baseline (2026-09-28)

Required grants now live in `supabase/migrations/20260928000001_explicit_api_grants.sql`; `seed.sql` is optional sample-data scaffolding only. Existing hosted environments need the migration deployed separately. New tables/functions must explicitly declare grants in their own migrations.

`supabase/tests/api_permissions.sql` checks authenticated/service privileges, denied anonymous access, owner CRUD and RPCs, viewer read-only access, and outsider isolation under RLS. Fixtures run in a transaction and roll back. Run against the local TripFold stack after applying migrations:

```powershell
npx supabase migration up --local
Get-Content supabase/tests/api_permissions.sql -Raw | docker exec -i supabase_db_TripFold psql -U postgres -d postgres -v ON_ERROR_STOP=1
```

The initial verification also stripped public-schema API grants inside a transaction, reapplied the new migration, and ran these assertions before rollback. This verifies that existing seed grants are unnecessary; it does not validate hosted deployment or replace a full fresh-stack test.

`e2e/item-edit.spec.ts` checks that cancel/reopen discards a draft, saving persists it, and the delete toast still supports Undo. The editor initializes a draft per opening instead of synchronizing input state through an effect. Toast animation has stable state and cleanup; web color-scheme hydration uses server/client snapshots. Lint rules remain enabled.


## Hotel coverage implementation — 2026-09-28

Stay coverage adds 6 pure cases and 2 browser flows: nine-night gaps, exclusive checkout, overlaps, status vs proof, exemptions, calendar boundaries, date preservation after trip changes, persisted details, and failed-save draft retention. SQL regression: `supabase/tests/stay_coverage.sql` covers date constraints and override viewer/outsider access.


## Fixed-reservation checks (2026-09-28)

Five drag-model cases reject moves for fixed flights, transport, activities, car rentals, and booked items without recorded dates. `e2e/fixed-reservations.spec.ts` exercises fixing an existing flight, trip movement, explicit calendar editing, failed-save draft retention, and persisted local time. `supabase/tests/fixed_reservations.sql` checks that trimming a trip deletes the day assignment but preserves reservation date/time, and rejects infinite dates.

## Transit review checks (2026-12-06)

Unit tests cover date ranges, explicit links, and coverage across multiple segments. `e2e/transit-coverage.spec.ts` verifies independent dismissals, restoration, and rejected saves. It also links an existing flight, marks it booked, and verifies that the return still needs review and the original item survives a trip-date change and unlinking.

`e2e/transit-details.spec.ts` saves flight endpoints, local schedules across two time zones, and a confirmation code through Bookings. It edits trip dates through settings, reopens the booking after a reload, and reads the saved row. A narrow-viewport transport case covers invalid time zones, retry after a rejected save, and the difference between recording a code and marking the booking complete.

## Overnight transit coverage checks (2026-12-07)

The stay coverage unit tests cover booked cross-zone travel, overlap with stays, and gaps left by incomplete, short, or ambiguous schedules. `e2e/stay-coverage.spec.ts` marks a red-eye booked, completes the arrival time zone, verifies only the matching night after reload, and checks that withdrawing the booking reopens the gap without creating any no-stay overrides.
