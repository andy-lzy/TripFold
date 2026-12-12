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

When changing a user flow, add or update its Playwright coverage through the regular app entry points. For saves, verify what survives a reload or read the stored record back, and run the affected spec against local Supabase.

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
6. **Auth flow** (magic link delivery and sign-in) and **broader mobile viewport coverage**. Booking suites already exercise selected flows at a narrow viewport.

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

## Activity ticket coverage checks (2026-12-07)

`e2e/ticket-coverage.spec.ts` tracks a ticket from the Itinerary editor through Bookings, verifies that its venue, confirmation, and fixed schedule persist on the same activity, and checks that removing the requirement leaves the activity intact. A narrow-viewport case checks that a rejected save preserves the draft and a retry preserves existing booking metadata. The unit test covers which activity states count toward ticket coverage.

## Car rental checks (2026-12-07)

`e2e/car-rentals.spec.ts` books an optional rental, verifies distinct pickup and drop-off rows, changes the trip dates, and confirms both schedules and the saved proof on the original item. A narrow-viewport case verifies that skipped rentals stay collapsed after reload and can be restored with their details.

## Booking cost checks (2026-12-07)

`e2e/booking-costs.spec.ts` saves costs from stay, flight, ticket, and rental editors, checks the currency groups and category totals after reload, and verifies the stored decimal amounts. The second case exercises currency precision validation, a rejected save, and clearing the amount and currency together. Unit tests cover exact addition, mixed currencies, and which items contribute.

## Booking review regressions (2026-12-07)

| Flow | What the regression checks |
|---|---|
| [Transit details](../../e2e/transit-details.spec.ts) | Reject an arrival that precedes departure in actual time. Correct the dates, save across time zones, and verify the saved endpoints after reload. Unit coverage also checks valid earlier calendar arrivals across the date line. |
| [Car rentals](../../e2e/car-rentals.spec.ts) | Reject a same-day drop-off before pickup. A rental with only a drop-off date shows that endpoint on the itinerary after reload and keeps its flexible pickup. |
| [Activity tickets](../../e2e/ticket-coverage.spec.ts) | Reclassifying a confirmed rental as an activity resets its booking state, preserves the stored fixed date, and leaves the activity out of the ticket checklist. |
| [Booking costs](../../e2e/booking-costs.spec.ts) | Cost-only saves preserve time precision, sort order, the day link on an older fixed booking, and confirmed/skipped stay states. A stay proof edit preserves metadata saved by another editor. |

Local verification passed 34 Playwright cases across the full Chromium suite. After the final fix for existing fixed reservations, all 19 affected cases passed on the final revision. Also passed 53 unit tests, all three local SQL regression files, TypeScript, and lint.

## Flight detail checks (2026-12-07)

[`e2e/flight-booking-details.spec.ts`](../../e2e/flight-booking-details.spec.ts) opens one flight from both trip tabs, checks the distinct local schedules and locations, and reads back the copied code from Chromium's clipboard. It edits through the existing form and verifies the same item after a detail-page reload and through the local database. A flexible flight with missing proof shows placeholders and has no copy action. Existing fixed reservation, cost, and overnight coverage tests use the flight detail view to reach the editor.

All 36 Playwright cases passed against local Supabase. The 53 unit tests, TypeScript, and lint also passed.

## Transport detail view checks (2026-12-07)

[`e2e/transit-details.spec.ts`](../../e2e/transit-details.spec.ts) opens a train from both trip tabs, checks its two recorded local schedules and stations, and reads the copied code from the browser clipboard. An edit survives a reload on the same item with its status, transit leg, and proof intact. The ferry case opens a flexible item without a code, checks draft retention after a rejected save, and verifies that adding a code leaves the return leg in review. The flight suite also opens links created by the earlier flight-only view.

All 37 Playwright cases passed against local Supabase. The 53 unit tests, TypeScript, and lint also passed.

## Activity ticket detail view checks (2026-12-07)

[`e2e/ticket-coverage.spec.ts`](../../e2e/ticket-coverage.spec.ts) opens a tracked activity from both tabs, checks the planned date and venue, and reads the copied confirmation from the browser clipboard. It marks the ticket booked through the existing editor, reloads the detail after changing trip dates, and checks the saved fixed schedule on the same item. Saving **No ticket needed** returns to the trip and removes the checklist entry. The rejected-save case covers missing proof, retained input, and a successful retry through the detail view. The booking cost suite opens the ticket editor from the detail view and checks that its recorded cost contributes to the total.

The final revision passed all 15 affected Playwright cases against local Supabase, plus 53 unit tests, TypeScript, and lint.

## Car rental detail view checks (2026-12-07)

[`e2e/car-rentals.spec.ts`](../../e2e/car-rentals.spec.ts) opens the same rental from Bookings and both itinerary endpoints. It checks separate local schedules and time zones, the driver, and actual clipboard output after changing trip dates and reloading the detail. The skipped-rental case opens details from the collapsed list and verifies that restoring the item preserves its proof. The drop-off-only case checks that the recorded endpoint remains visible, the missing pickup date is labeled, and an absent code offers no copy action. The cost and ticket suites also use **Edit car rental** from the detail view for their save flows.

All 18 affected Playwright cases passed against local Supabase, along with 53 unit tests, TypeScript, and lint.

## Stay detail view checks (2026-12-07)

[`e2e/stay-coverage.spec.ts`](../../e2e/stay-coverage.spec.ts) opens the same hotel from Bookings and an itinerary checkout row, checks the displayed dates, address, provider, and notes, and reads its copied confirmation code from Chromium's clipboard. It retries a rejected edit, verifies that coverage reflects the saved status, and reloads a stay whose dates remain fixed after changing the trip. A separate case opens undated lodging, records dates, and verifies that undoing an editor deletion restores the same item. The booking cost suite checks the amount in the shared details and uses the existing stay editor for cost and proof updates.

The final revision passed all 8 Playwright cases in the stay coverage, booking costs, and item editor suites against local Supabase, plus 53 unit tests, TypeScript, and lint.

## Pasted-text import checks (2026-12-07)

[`e2e/paste-plan.spec.ts`](../../e2e/paste-plan.spec.ts) checks that a canceled preview leaves the itinerary untouched and a confirmed preview appends activities and Ideas notes to the correct buckets. It reads back the saved day links and paste provenance after reload. A lost-response case forwards the write to local Supabase before returning a failure to the browser, then checks that confirming the same preview preserves the original IDs. A moved-trip case checks that stale dates leave the entire preview unsaved and that corrected text can be previewed and confirmed. The parser unit tests check headings, list markers, and preserving unplaced text.

All 8 affected Playwright cases passed against local Supabase, along with 55 unit tests, TypeScript, and lint.

## AI text preview checks (2026-12-08)

[`e2e/paste-plan.spec.ts`](../../e2e/paste-plan.spec.ts) fixtures the preview function response and uses local Supabase for sign-in, confirmation, and database readback. It checks that original lines stay in the preview, out-of-trip suggestions go to Ideas, and an unavailable model leaves the text ready for the local preview. The Edge Function tests check authorization, the structured provider request, and unsupported assignments using a fixture transport.

Verified 7 Playwright cases against local Supabase, 56 app unit tests, two Deno tests, and both app and Edge Function type checks. A smoke test against the local Edge endpoint also checked browser preflight, guest and non-member rejection, and the owner fallback with no provider key configured. Provider success was exercised using fixtures.

## Screenshot import checks (2026-12-08)

[`e2e/paste-plan.spec.ts`](../../e2e/paste-plan.spec.ts) selects a generated PNG through the browser's file chooser. It checks that the explicit read action sends the image, appends the fixture transcription to the draft, and leaves the database untouched until confirmation. It checks the edited activity and the Ideas note after reload. A failed read preserves the selection and draft, and the selected image can be removed.

Verified 9 Playwright cases against local Supabase, 56 app unit tests, four Edge Function tests, TypeScript, and lint. The local Edge endpoint also passed browser preflight, guest and non-member rejection, image-format validation, and the owner fallback without an Anthropic key. Successful transcription used a fixture response.

## Activity ticket import checks (2026-12-11)

[`e2e/paste-plan.spec.ts`](../../e2e/paste-plan.spec.ts) uses a fixture model response and local Supabase for the write and database readback. It checks that both ticket choices start unchecked, preview creates no entries, and the checked ticket alone saves a fixed date, confirmation code, and price. After a lost response, the same preview retries without changing the selection or duplicating rows. After reload, the ticket opens from Bookings and its price contributes to the Tickets total. Parser tests also check invented or partial codes, invented names, unsupported prices, and duplicate date suggestions.

Verified all 14 Playwright cases for plan import, ticket coverage, and booking costs against local Supabase, plus 57 app unit tests, four Edge Function tests, TypeScript, and lint.
