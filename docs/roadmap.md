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
| **2. Booking coverage** | Five booking kinds, WHEN→WHERE→PROOF detail pages, category coverage dashboard: STAYS nights bar + overrides (+ >14-night condensed form), TRANSIT derived legs + "Not needed" dismiss, EVENTS ticketed, CARS optional; progress math excludes optional/skipped; attachments via file/photo picker (share-extension stopgap) | The "one missing hotel night" is visible in 2 seconds; a real trip's bookings fully trackable |
| **3. Import-to-plan + first run** | Edge function, LLM structured output, preview/confirm with **leftovers → Ideas**; **multimodal: pasted text AND itinerary screenshots/long images** (vision model, same schema); empty-shelf state led by "Start from your notes" | A ChatGPT itinerary — text or image — becomes a correct editable plan; a new user reaches a planned trip in <2 minutes |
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
- **UX-review C-items**: C1–C3, C7 inside Phase 2; C8 in Phase 5; C4 in Phase 6; C5 in Phase 7; C6 is a token rule from Phase 0; C9/C10 in Phase 9. See [`design/ux_review.md`](design/ux_review.md).

## Phase 1 polish backlog (from user feedback, 2026-07-21/22)

Small items surfaced while using the built itinerary. Decide/build alongside Phase 2.

| # | Item | Notes / recommendation |
|---|---|---|
| P1 | new-trip form allows end < start | Real bug (edit-trip form already guards it). Add the same `end ≥ start` check. Cheap. |
| P2 | Item delete has no confirm/undo | **Recommend undo toast** ("Deleted · Undo", soft-restore) over a confirm dialog — items are frequent/low-stakes, and this seeds the collab undo/soft-delete pattern (design already calls for it). Trips keep the confirm dialog. *User to confirm direction.* |
| P3 | Reorder (↑/↓) feels laggy | Two sequential writes + refetch. Fix with an **optimistic update** — reorder instantly, sync in background. Independent of drag. |
| P4 | Auto-sort by exact time | Within a bucket, items with a `start_time` sort chronologically; untimed keep manual order. |
| P5 | Real drag-and-drop reorder (incl. across days/Ideas) | Already designed as the primary gesture (ui_design §4 "Drag with lift"); arrows + move-menu are the deliberate web/accessibility fallback (product_design §6 flags RN-web drag as unreliable). Build **native-first** with device builds. |
| P6 | Calendar range picker for trip dates | Phase 2 (replaces the raw YYYY-MM-DD text inputs). |
