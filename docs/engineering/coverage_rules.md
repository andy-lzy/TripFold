# Stay coverage rules

Implemented 2026-09-28 as the first vertical slice of Phase 2. Transport, ticket coverage, automatic overnight-transit coverage, cost totals, and proof attachments remain future work.

- A trip from October 1 through October 10 needs nine nights: October 1–9. Trip end and stay checkout are exclusive for night coverage. A day trip needs zero nights; undated trips show no coverage claim.
- Only lodging with valid check-in/check-out dates and `booked` or `confirmed` status covers nights. A confirmation code alone never changes status. Recorded proof is user-provided text, not provider verification.
- Coverage is the union of booked stay dates intersected with trip nights. Overlaps count once and are flagged for review. Needed, optional, skipped, and undated lodging do not cover nights.
- `stay_check_in` and `stay_check_out` are calendar dates independent of itinerary day IDs. Moving or shortening a trip preserves reservations and flags stays extending outside the trip. Dated stays cannot be dragged to another day; edit their dates explicitly.
- Itinerary summaries are derived from those dates: check-in on arrival, staying on intermediate days, checkout on departure. They open the same stay details as Bookings.
- A persisted `stay_night_overrides` row exempts one calendar night. The current UI records “No stay needed”; remove it to restore the requirement. Booked coverage takes precedence if both exist. Overrides outside current trip dates are retained but ignored.
- Until transport coverage ships, use the explicit no-stay override for nights with friends or overnight travel. No transit is inferred from titles or notes.
- The summary is covered / required nights, with exempt nights shown separately. Load failures show retry instead of false gaps. Failed saves preserve the draft. Stay deletion uses the existing Undo grace period.

## Storage and access

Migration `20260928000002_stay_coverage.sql` adds nullable paired stay dates with a database constraint (lodging only, finite dates, checkout after check-in) and the override table. Existing lodging is left undated rather than inventing booking dates. Owners/editors can write overrides, viewers can read, outsiders and anonymous users cannot access them. Trip deletion cascades overrides.

Apply the migrations through `20260928000003_fixed_reservations.sql` before using the updated client. The linked TripFold project applied all three booking-related migrations on 2026-12-06. Existing trip, day, and item counts matched before and after migration, and a member could still read each existing trip and its itinerary.

## Verification

Pure tests: `src/features/bookings/stay-coverage.test.ts`. Browser tests: `e2e/stay-coverage.spec.ts`. SQL constraints/RLS: `supabase/tests/stay_coverage.sql` (transactional fixtures roll back).


## Fixed reservations beyond stays (2026-09-28)

Non-stay items can now record an independent `reservation_date` through the item editor's Fixed reservation setting. The existing exact time remains local wall-clock time, without device-timezone conversion. Both survive trip-date changes and day deletion. Itinerary placement is derived from the recorded date, and missing/out-of-range reservations remain visible with review text. Web drag resolution rejects fixed schedules; neither web nor native exposes their reorder controls.

Existing booked/confirmed non-stay items are protected automatically; the migration copies their attached day's date when available. Missing dates are never invented and must be entered explicitly. Manually fixed items can be made flexible again by clearing the setting; booked/confirmed items cannot be unlocked by that control. Date/time edits are explicit in the editor, and failed saves retain the draft. This is scheduling protection, not a claim that an item has been booked.

Migration `20260928000003_fixed_reservations.sql` adds the independent reservation date. Full departure/arrival endpoint timezones, transport booking forms, ticket proof, and transit coverage are step 5 work.
