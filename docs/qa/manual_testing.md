# TripFold — Manual Testing Checklist

Things worth verifying by hand. Each build step is checked end-to-end in an
automated browser before commit, but some things only a person can judge:
**mobile/device behavior, real keyboard & drag, magic-link email, and whether
it *feels* right.** Tick items as you confirm them; note anything off.

## How to test

- **Web**: dev server runs at http://localhost:8090 (ask Claude to start it if it's down). Sign in with your email → click the emailed link (same browser, within the hour).
- **Phone (Expo Go)**: ask Claude to start the dev server in Expo Go mode for a QR code. Everything built so far works in Expo Go.
- The app talks to the real Supabase project, so anything you create persists.

Legend: ☐ not yet checked · ✅ works · ⚠️ issue (note it)

---

## Auth & session
- ☐ Magic-link sign-in works in your own browser (request + click in the same browser)
- ☐ Session persists across refresh / new tab
- ☐ Sign out returns to the sign-in screen
- ☐ (Phone) magic link opens the app signed in

## Trips (Phase 0 + P6)
- ☐ Create a trip (name only; then one with a date range) — no destination field (D24)
- ☐ **Date picker** (P6): open DATES → month grid; tap start then end selects a range (soft-tint between, ink circles at ends); Clear wipes it; Cancel discards, Done commits; picking a day before the start moves the start
- ☐ Trips group correctly: Now / Upcoming / Past (try a past-dated trip)
- ☐ "DATES TBD" shows for an undated trip; countdown chip for upcoming
- ☐ Cover gradient looks good and is stable per trip (new trips derive it from the name; trips created before D24 keep their `destination`-derived gradient — `coverGradient` still reads that column first, deliberately, so existing covers don't reshuffle)
- ☐ Open a trip → hero shows name, dates, day count (no destination)
- ☐ Edit trip details (Trip settings → Edit): change name + dates via the picker
- ☐ Changing the date range reshapes the day list (shorten trims, extend adds)
- ☐ Delete a trip → in-app confirm dialog (not a browser popup) → returns to shelf
- ☐ Long-press a cover on the shelf → delete confirm

## Itinerary (Phase 1)
### Days (step 1)
- ☐ A dated trip shows Day 1..N with weekday + date; undated shows Day 1
### Items (steps 2–3)
- ☐ "+ Add" → type a title → item appears with a category-colored dot
- ☐ Add several items quickly (input stays open)
- ☐ Pick a type in the add picker → item gets that color
- ☐ Tap an item → edit sheet: change title, type, notes → saves
- ☐ Delete an item via × (immediate, no confirm — is that OK, or want undo?)
### Buckets & time (step 4)
- ☐ Add with a time-of-day picked (Morning/Afternoon/Evening) → item groups under it
- ☐ Bucket sticks across quick multi-add (add several to Morning in a row)
- ☐ A day with no buckets stays a flat list
- ☐ Edit sheet: set an exact time (e.g. 09:00) → shows next to the item
- ☐ Bad time (e.g. 25:00) is rejected with an error
- ☐ Move an item between buckets via the edit sheet → regroups correctly
### Reorder & move (step 5)
- ☐ ↑ / ↓ arrows reorder an item within its day/bucket; greyed at the ends
- ☐ Reorder holds after refresh
- ☐ Edit sheet → DAY picker moves an item to another day (appears at that day's end)
- ☐ Moved item persists on the new day after refresh
### Ideas bucket (step 6)
- ☐ An ✦ IDEAS card sits above Day 1; add items to it directly (no time-of-day picker there)
- ☐ Edit sheet → DAY picker has an "Ideas" option; move a day item to Ideas and back
- ☐ Edit sheet scrolls when tall; Save is always reachable (esp. on a short screen / with keyboard up)

## Feel / polish (subjective — note anything that bugs you)
- ☐ Typing in inputs feels responsive (no lag, cursor jumps)
- ☐ The magazine covers and typography look good on your screen
- ☐ Light vs dark mode (change your OS theme) — anything unreadable?
- ☐ On a phone: tap targets big enough? scrolling smooth? keyboard not covering inputs?

## Known deferred (don't file these)
- Trip covers are gradients, not real photos (real photos come later)
- Trip detail has no Map/Bookings tabs yet (later phases)
- Item delete has no undo yet
- Reorder / move-between-days / Ideas bucket land in steps 5–6


## Hotel coverage implementation — 2026-09-28

On phone, open Bookings, fill a gap, choose check-in/out, enter provider/code/address, mark booked, and save. Check When/Where/Proof details and itinerary check-in/checkout summaries. Toggle no-stay-needed and remove it; delete/Undo a stay. Move/shorten trip dates and verify the booking keeps its dates with a warning. Native keyboard/calendar feel still needs device testing.


## Fixed reservations (2026-09-28)

Mark a flight/train/timed activity as Fixed reservation, select its date, and record its local time. Move or shorten the trip: verify the reservation stays on its date and remains visible if outside the trip. On web/native, verify it has no drag/arrow controls. Edit the date explicitly and confirm the new placement. Flexible items should still reorder normally. Native device verification remains outstanding.
