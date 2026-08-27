# TripFold — Roadmap

**Status**: Canonical phase plan. Finalized 2026-07-19 after the UX review and competitive investigation.
**MVP test**: *one person can plan a real trip, track their bookings, and use it mid-trip — and it feels great.* Anything not serving that loop waits.

## Design rules baked in from Phase 0

The UX-review trust-breakers ([`design/ux_review.md`](design/ux_review.md) A1–A4) apply from the first line of code:
1. **Destination-local timezone policy** everywhere; flights show both endpoints' local times; "Today" computed in the current chapter's TZ.
2. **Night-coverage overrides**: overnight transit auto-covers its night; any night can be marked "no stay needed" (rendered as neutral hatching, never a false gold gap).
3. **Import never silently drops text**: unparsed fragments go to Ideas as notes, and the preview says so.
4. **No guessed travel legs**: leg durations only from real routing data (absent in MVP → plain connectors).

## Phases

| Phase | Scope | Exit criterion |
|---|---|---|
| **0. Skeleton** | Expo app (**dev builds, universal: iOS/Android/web targets enabled**) + Supabase project in this repo, accounts-first auth (magic link + Apple/Google), trip CRUD, magazine shelf with covers, TZ-policy foundations, design tokens + Avatar/collab component slots (empty on solo trips) | Create/see/edit trips on device and in a browser |
| **1. Itinerary core** | Days, items (all types incl. car_rental), **part-of-day buckets** (Morning/Afternoon/Evening + optional exact times), **Ideas row** above Day 1, reorder/move, Day rail + Overview | Fully plan a real trip by hand, no time-typing required |
| **2. Booking coverage** | Per-type booking forms + **dedicated detail pages** (WHEN→WHERE→PROOF); one flexible `activity` type, ticketing as a `booking_state` attribute (D22); **Itinerary \| Bookings** tab on the trip screen (D25); coverage **derived from the plan, not a destination** (D23): STAYS nights bar from dates + overrides (+ >14-night condensed form), TRANSIT **seeded outbound/return legs** + "Not needed" dismiss (mid-trip auto-legs → Phase 4), EVENTS ticketed, CARS optional; gaps computed / dismissals stored; progress math excludes optional/skipped; **booking-cost total + auto category breakdown** (bookings only, D27); **`destination` removed** (D24) + **calendar range picker** (P6); text proof now, file/QR proof rides import (D26) | The "one missing hotel night" is visible in 2 seconds; a real trip's bookings fully trackable |
| **3. Import-to-plan + first run** | Edge function, LLM structured output, preview/confirm with **leftovers → Ideas**; **multimodal: pasted text AND itinerary screenshots/long images** (vision model, same schema); import **captures booking cost + ticket/QR images as proof** (the source image *is* the ticket — D26/D27) via Supabase Storage; empty-shelf state led by "Start from your notes" | A ChatGPT itinerary — text or image — becomes a correct editable plan; a new user reaches a planned trip in <2 minutes |
| **4. Map lite, share, ship** | Geocoding on item add, per-chapter pin maps (free tiles; no routing), read-only share links (booking codes hidden by default), polish, store build | Companion views the live plan via link; TestFlight/Play internal release |
| **5. Fast-follow (v1.1)** | • **OS share extension** ("Share → TripFold" from Mail/Photos; LLM extraction pre-fills bookings)  • **3 notifications** (check-in opened; evening-before day summary; booking-gap reminder — permission asked in context, never at onboarding)  • **Image export**: styled shareable long image of the trip, always regenerable from the live plan, booking states optional, **small QR/link back to the live trip** — the growth loop; no competitor has a designed image export (Wanderlog = browser print-to-PDF)  • **Collab-lite**: suggest-mode share links (guests add Ideas + 👍 from a browser, no account/install) and **paste-the-group-chat import** (extract everyone's wishes into Ideas, attributed)  • **responsive two-pane planning layout for the web target** ("web for planning, phone for tracking") • sample trip • between-trips "next up" strip | Confirmations enter without typing; the plan exports as a beautiful image in one tap; friends contribute places without installing anything; planning on a laptop feels deliberate, not accidental |
| **6. Collaboration (full)** | Invites, editor role, realtime co-editing, claims on the coverage checklist, undo toasts, soft deletes, presence | Two accounts co-edit one trip live; "Mika is booking this" works |
| **7. Maps full + optimizer** | Routing stack, day route strip + glowing dark route screen, travel-leg durations, offline tile pre-cache; then AI "Optimize order" (travel-time matrix + opening hours) | "Optimize my day" produces a sane schedule |
| **8. Email import** | Port v1 parsers (from `TripFold-old`) as a Gmail import feature feeding the coverage dashboard | Flight confirmation becomes a booking in one tap |
| **9. Delight backlog** | Journey view (world-arc relive/share), +1 reactions on Ideas, duplicate-trip-as-template, cross-trip search, home widgets / Live Activities, flight-status alerts (re-evaluate) | — |

## Scope decisions attached to phases

- **MVP = Phases 0–4.** Auth: **accounts-first** (deferred signup revisited only if funnel data shows drop-off).
- **Collab-lite (Phase 5) vs full collab (Phase 6)**: contribution-without-install ships early because it rides on MVP infrastructure (share links + Ideas + LLM import) and no competitor has it; realtime co-editing waits — Wanderlog proves co-editing alone doesn't win the market.
- **De-prioritized**: "generate a trip from a prompt" (ChatGPT owns generation; we own import → track → follow → share).
- **Named non-goals**: OTA/price-shopping features; flight-status alerting (for now — Flighty's turf, needs data providers); full expense splitting (for now — revisit at Phase 6; per-item cost fields already exist).
- **Cost tracking (Phase 2) = bookings only** (D27): a shareable trip total + automatic category breakdown from booking-item costs, auto-filled by import. Food/incidental spend is excluded (too variable); on-trip expense tracking + splitting stay non-goals until Phase 6.
- **Coverage without a destination** (D23/D24): the `destination` field is removed; trip structure and all coverage needs derive from the plan (dates + stays + located items). Mid-trip inter-city transit legs wait for geocoding (Phase 4).
- **UX-review C-items**: C1–C3, C7 inside Phase 2; C8 in Phase 5; C4 in Phase 6; C5 in Phase 7; C6 is a token rule from Phase 0; C9/C10 in Phase 9. See [`design/ux_review.md`](design/ux_review.md).

## Phase 1 polish backlog (from user feedback, 2026-07-21/22)

Small items surfaced while using the built itinerary. Decide/build alongside Phase 2.

| # | Item | Status / notes |
|---|---|---|
| P1 | new-trip form allows end < start | ✅ Done (2026-07-22), then **superseded by P6** (2026-07-23): the explicit `end ≥ start` check went away with the raw date inputs. The range calendar now makes an inverted range unreachable — tapping a day before the start moves the start (`pick()` in `DateRangePicker.tsx`). Verified 2026-08-23. |
| P2 | Item delete has no confirm/undo | ✅ Done (2026-07-22). **Undo toast** ("Item deleted · Undo") — delete is deferred through a 5s grace window; undo restores the row with no re-insert (id/order survive), unmount flushes the pending delete. `src/components/Toast.tsx` + queue/undo state in `trip/[id].tsx`. Trips keep the confirm dialog. Seeds the collab soft-delete/undo pattern. |
| P3 | Reorder (↑/↓) feels laggy | ✅ Done (2026-07-22). **Optimistic update** — the reorder mutation swaps order keys in cache and re-sorts instantly (`onMutate`), writes + refetch reconcile in the background (`trip/[id].tsx`). |
| P4 | Auto-sort by exact time | ✅ Done (2026-07-22). `sortByTime` (item-display.ts): timed items arrange chronologically in the slots they occupy; untimed items keep their manual `order_key` slots. Applied per-bucket in DayCard. *Known tension:* the ↑/↓ arrows on timed items are re-overridden by the time sort — acceptable for now (setting a time signals chronological intent); revisit when native drag (P5) lands. |
| P5 | Real drag-and-drop reorder (incl. across days/Ideas) | ✅ **Web done + verified** (2026-08-25). Built 2026-07-22 via `@dnd-kit` behind a platform split: `ItineraryBoard.web.tsx` renders `WebDayCard.tsx` (grip handles); native keeps `ItineraryBoard.tsx`/`DayCard.tsx` with ↑/↓ arrows. Supports within-day reorder, cross-day + Ideas moves, and cross-bucket moves that **clear the exact time** (D21). **Verified 2026-08-25 by 14 Playwright e2e tests + 18 unit tests**, which caught two real defects: (a) `closestCorners` resolved every drop to the enclosing day container, so `over` was never a row — dragging a row *upward* silently did nothing; (b) the pointer-first collision strategy left `over` null for keyboard drags, so the KeyboardSensor a11y path moved nothing. Both fixed; collision detection is now pointer-aware and prefers the row over its container. Drop resolution was extracted from the component into `resolveDrop()` (`drag-model.ts`) so it is unit-testable. **Native drag still deferred** to device builds. |
| P6 | Calendar range picker for trip dates | ✅ Done (2026-07-23) as Phase 2 step 8, bundled with **destination removal** (D24). Custom dependency-free `DateRangeField`/month-grid range calendar (`components/DateRangePicker.tsx`), replacing the raw YYYY-MM-DD inputs on both create + edit forms. |
