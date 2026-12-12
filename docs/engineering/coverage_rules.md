# Stay coverage rules

Stay coverage was implemented on 2026-09-28 as the first part of Phase 2. Proof attachments remain future work.

- A trip from October 1 through October 10 needs nine nights: October 1–9. Trip end and stay checkout are exclusive for night coverage. A day trip needs zero nights; undated trips show no coverage claim.
- Lodging with valid check-in/check-out dates and `booked` or `confirmed` status covers nights. Qualifying [overnight transit](#overnight-transit-coverage) can also cover a night. A confirmation code alone never changes status. Recorded proof is user-provided text, not provider verification.
- Coverage is the union of booked stay dates intersected with trip nights. Overlaps count once and are flagged for review. Needed, optional, skipped, and undated lodging do not cover nights.
- `stay_check_in` and `stay_check_out` are calendar dates independent of itinerary day IDs. Moving or shortening a trip preserves reservations and flags stays extending outside the trip. Dated stays cannot be dragged to another day; edit their dates explicitly.
- Itinerary summaries are derived from those dates: check-in on arrival, staying on intermediate days, checkout on departure. They open the same stay details as Bookings.
- Saved stays open the shared booking detail page with check-in and checkout dates, address, status, provider, and any recorded confirmation, cost, or notes. A recorded confirmation can be copied. Undated stays show the missing dates and can be dated through **Edit stay**. The same editor handles deletion with the existing Undo window.
- A persisted `stay_night_overrides` row exempts one calendar night. The current UI records “No stay needed”; remove it to restore the requirement. Booked coverage takes precedence if both exist. Overrides outside current trip dates are retained but ignored.
- The explicit no-stay override covers nights with friends and overnight arrangements that cannot be derived from a recorded booking. No transit is inferred from titles or notes.
- The summary is covered / required nights, with exempt nights shown separately. Load failures show retry instead of false gaps. Failed saves preserve the draft. Stay deletion uses the existing Undo grace period.

## Storage and access

Migration `20260928000002_stay_coverage.sql` adds nullable paired stay dates with a database constraint (lodging only, finite dates, checkout after check-in) and the override table. Existing lodging is left undated rather than inventing booking dates. Owners/editors can write overrides, viewers can read, outsiders and anonymous users cannot access them. Trip deletion cascades overrides.

Apply the migrations through `20261206000003_transit_local_details.sql` before using the updated client. The linked TripFold project applied the stay and fixed-reservation release on 2026-12-06 and all three transit migrations on 2026-12-07. After each release, trip, day, and item counts matched and existing trip members could still read their itineraries.

## Verification

Pure tests: `src/features/bookings/stay-coverage.test.ts`. Browser tests: `e2e/stay-coverage.spec.ts`. SQL constraints/RLS: `supabase/tests/stay_coverage.sql` (transactional fixtures roll back).


## Fixed reservations beyond stays (2026-09-28)

Non-stay items can now record an independent `reservation_date` through the item editor's Fixed reservation setting. The existing exact time remains local wall-clock time, without device-timezone conversion. Both survive trip-date changes and day deletion. Itinerary placement is derived from the recorded date, and missing/out-of-range reservations remain visible with review text. Web drag resolution rejects fixed schedules; neither web nor native exposes their reorder controls.

Existing booked/confirmed non-stay items are protected automatically; the migration copies their attached day's date when available. Missing dates are never invented and must be entered explicitly. Manually fixed items can be made flexible again by clearing the setting; booked/confirmed items cannot be unlocked by that control. Date/time edits are explicit in the editor, and failed saves retain the draft. This is scheduling protection, not a claim that an item has been booked.

Migration `20260928000003_fixed_reservations.sql` adds the independent reservation date. The migration could leave existing reservations with both a fixed date and a day link. Editing an unrelated field keeps that link and the item's order. Setting or moving the fixed date detaches the old day link.

## Outbound and return review (D23)

- A dated trip shows two review rows in Bookings. The start and end dates are reference dates for the trip. A single-day trip has two independently reviewable legs, and an undated trip has no seeded legs.
- `Not needed` saves an independent trip-level choice for the leg. `Restore` reopens it. The choice survives a change to the trip dates. Migration `20261206000001_transit_leg_dismissals.sql` adds the two flags.
- Bookings links existing flight and transport items to a leg. Each item can belong to one leg, and each leg can have multiple segments. Unlinking an item preserves the original itinerary entry and its booking details. Migration `20261206000002_transit_item_links.sql` adds the item link.
- A leg shows `Booked` when every required linked segment is marked `booked` or `confirmed`. Optional and skipped segments do not satisfy a leg on their own. A linked item takes precedence over an older dismissal. An open or partially booked leg shows `Needs review`.
- Travelers can mark a flight or transport item booked from its editor. The booking has a fixed reservation date, and its date and local time survive trip-date changes.

## Transit booking details

- The flight and transport editor is shared by Itinerary and Bookings. It records each endpoint's location, calendar date, local clock time, and optional IANA time zone. Departure reuses `reservation_date` and `start_time`; migration `20261206000003_transit_local_details.sql` adds the independent arrival date and time zones. Choosing a departure date fixes the reservation to that date. An empty arrival date stays empty even when the date picker opens at the departure month.
- Each endpoint's date and time remain as entered, including across city time zones or overnight trips. Changing trip dates leaves both schedules in place.
- Editing the schedule rejects an arrival at or before departure when both endpoint times can be resolved. Comparison uses the recorded endpoint time zones, including for valid arrivals on an earlier calendar date across the International Date Line.
- Confirmation codes are text proof on the same itinerary item. Editing a code preserves other booking metadata. A recorded code alone leaves the booking status unchanged.
- Flights and other transport open a shared read-only detail view from the itinerary, linked transit rows, and overnight coverage. It shows the saved local schedule for both endpoints, locations, booking status, and confirmation code. For incomplete records, the view labels the missing fields and offers copying when a code is present. **Edit flight** and **Edit transport** update the same itinerary item.

## Overnight transit coverage

- A booked or confirmed flight or transport item can cover trip nights from its departure date up to its arrival date, exclusive. A night qualifies when the recorded journey spans the following morning from 02:00 to 05:00 in the arrival time zone. Both endpoint dates, local times, and time zones are required to establish the interval. A short late-night ride that arrives before the window ends leaves the lodging gap open.
- Missing or invalid details, including ambiguous local times during a clock change, leave coverage unresolved. The explicit no-stay override is still available. Going from booked back to planned reopens the gap when there is no other coverage or override.
- Bookings names and links to the transport item beside the covered night. A stay and a transport item on the same night count once. Coverage is recalculated from the saved plan and creates no stay or override rows.

## Activity ticket coverage

- Activity editors offer `No ticket needed`, `Needs ticket`, and `Marked booked`. Each choice updates the same itinerary item. `Needs ticket` counts as a gap in Bookings. `booked` and `confirmed` count as covered. Free, optional, and skipped activities stay out of the count.
- A tracked ticket can record a venue and optional text confirmation. The confirmation remains separate from booking status, and editing it preserves other booking metadata. Setting `No ticket needed` removes the activity from the checklist and retains its existing venue, proof, and schedule.
- Marking an activity booked uses the same fixed reservation date protection as transport. The date and optional exact time survive changes to trip dates. Bookings opens the same editor as Itinerary.
- Tracked tickets open a shared read-only detail view from Itinerary and Bookings. It shows the date, local time, venue, status, and confirmation code. When a ticket has no fixed reservation date, its assigned itinerary day can appear as a planned date. **Copy code** copies the recorded confirmation and **Edit ticket** opens the editor for the same activity. Saving **No ticket needed** returns to the trip and removes the ticket from the checklist while retaining its recorded schedule and proof.
- Changing booking kinds resets the booking state to the new kind's default and keeps the recorded reservation date. Switching between `flight` and `transport` keeps the transit state and leg.

## Optional car rentals

- Itinerary car rental items appear in Bookings as `Optional` until marked booked or skipped. Skipped rentals collapse under `Show skipped rentals`; restoring one keeps its itinerary item, schedule, and proof. Rental status is separate from stay, transit, and ticket coverage counts.
- Itinerary and Bookings share the rental editor. It records pickup and drop-off locations and local schedules, plus an optional driver name and confirmation code. The rental reuses `reservation_date` and `start_time` for pickup and the existing second-endpoint fields for drop-off.
- Rentals show the recorded pickup and drop-off dates separately on the itinerary. A recorded drop-off also appears when pickup is still flexible. Moving the trip preserves both dates. Endpoints outside the new range remain visible for review. Skipping a rental hides its fixed endpoints until it is restored.
- Editing the schedule rejects drop-off at or before pickup when both endpoint times can be resolved. If neither time zone is provided, the check compares the recorded local dates and times.
- The Bookings card and both itinerary endpoints open the same read-only rental details. The view shows separate pickup and drop-off schedules and locations, the recorded driver, rental status, and a copyable code when present. An incomplete rental shows the saved endpoint and labels missing fields. **Edit car rental** saves to the original item and supports skipping or restoring it.

## Recorded booking costs

- Stay, flight, transport, ticket, and car rental editors accept an optional amount and three-letter currency code on the same itinerary item. Clearing the amount clears its currency as well. Unrelated edits preserve existing cost values.
- The Bookings summary groups recorded amounts by currency and category. Amounts are added as exact decimal values and currencies stay separate. Recorded amounts can belong to planned or booked items. Skipped bookings, ordinary activities, and incidental spending stay out of the total.
- Editing a cost keeps the stored schedule (including seconds), item order, and booking status when those values were left alone. Editing stay proof merges the changed fields into the current booking record.
