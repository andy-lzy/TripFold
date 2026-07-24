# TripFold v2 — UI/UX Design Specification (Round 2)

**Status**: Draft for discussion — round 2, research-backed
**Date**: 2026-07-19
**Companion**: [`product_design.md`](product_design.md) (product/technical design)
**Visual mockups**: https://claude.ai/code/artifact/460d98cc-96bb-4675-b9c1-8c9109373d7f — six high-fidelity screens plus the research evidence and round-1→2 deltas.

---

## 1. Research Basis

Round 1 ("plans that read like tickets") was judged clean but not eye-catching enough. Round 2 was rebuilt on research into the travel apps users demonstrably love:

| Source | Finding | Decision it drives |
|---|---|---|
| **Tripsy** (App Store Award finalist) | Reviewers call it "a modern travel magazine" vs TripIt's "corporate spreadsheet from 2012". Its loved traits: cover photos on every trip, live photo background during trip creation, colorful category icons, native modal sheets. | Full-bleed photo covers, editorial serif display type, color-coded category system, sheet-based editing |
| **Flighty** (Apple Design Award 2023, interaction) | Philosophy: "airport boards have one line per flight — 50 years of figuring out what's important." Key info front and center, progress rings, calm "boringly obvious" restraint. | One-line itinerary items, monospaced data voice, Day 3/9 progress ring, restraint everywhere data appears |
| **Flighty's signature surface** | Its most-shared screen is the dark map with a glowing route — simultaneously the prettiest and clearest read of a journey. | New **dark route map** screen + a mini route strip atop every day |
| **Airbnb 2025 redesign** ("Lava") | Industry moved from flat minimalism to warm/tactile/alive: soft depth, texture, playful gradients, motion. | Grain-textured cover art, gradient AI CTAs, soft shadows — clean but never sterile |
| **2025–26 trend reports** | Minimalism now means *clarity*, not emptiness; personalization and micro-interactions differentiate. | Whitespace + big type, but every screen keeps one emotional moment |

**Round 2 thesis: "A travel magazine, with a flight deck inside."** The shell (trips, covers, headers) is photographic and editorial — that's what makes users *want* to open the app. The data layer (times, codes, routes) keeps airport-board discipline — that's what makes them *trust* it. Ticket DNA from round 1 survives exactly where it earned its keep: booking cards, stubs, mono codes.

## 2. Design Tokens

### Color
| Token | Value | Role |
|---|---|---|
| Ink | `#141B2D` | Text, primary buttons |
| Cloud | `#FAFAF8` | App background |
| Card | `#FFFFFF` | Surfaces |
| **Sunset** | `#FF5A3C` (gradient CTA: `#FF5A3C → #FF8A5C`) | Now / today / primary & AI actions |
| **Confirmed teal** | `#17A08C` | Booking confirmed |
| **Attention gold** | `#E59F35` | Needs action |
| **Night** | `#0B1220` | Dark map ground; app dark mode ground |
| Category hues | EAT `#E8823F` · SEE `#4A7FD4` · TRN `#8A6FD1` · STY `#4AA860` · EVT `#D45F9E` · FLT `#3FA3C9` | Item categories (dots, stub spines) |

Rules unchanged: semantic colors never decorative; status = color + word; sunset appears once per screen as the "now/act" signal. Category dots may repeat (they're data).

### Typography — three voices
- **Story (serif display)**: trip names, screen titles, share sheet headers — New York (iOS) / serif stack. This is the magazine voice; it appears wherever the *trip* is the subject.
- **Interface (sans)**: system font for all controls and body text.
- **Fact (mono)**: times, dates, codes, countdowns, distances, stats chips. If it's ticket data, it's mono.

### Texture & depth
- Cover art carries a subtle film-grain overlay (SVG turbulence) — the Airbnb-era warmth cue; prevents gradients reading as flat vector fills. Real app: Unsplash-style destination photography with the same grain + scrim treatment; gradients are the offline/no-photo fallback.
- Glass chips (blurred translucent pills) for metadata sitting on photography: countdowns, hero stats, map labels.
- One soft shadow tier for elevated cards; 1px borders elsewhere. Radii 14–22px.

## 3. The Six Screens

### 3.1 Trip Shelf (home) — *pain: see all trips future/past*
- Greeting header (date in mono, "Your trips" in serif).
- **Ongoing trip = compact Now card**: progress ring ("D3/9"), trip name, next timed event in mono. One tap → today's rail.
- **Upcoming = full-bleed magazine covers** (~170pt): grain-textured destination art, serif title + mono dates on a bottom scrim, glass countdown chip, companion avatars.
- **Past = desaturated photo tile grid** — a quiet archive that still looks like memories, not rows in a table.
- Ink FAB "+ New trip".

### 3.2 Trip Hero — *the arrival moment*
- Opening a trip morphs its cover into a **full-bleed hero** (~190pt): serif title, glass stat chips (dates · days · travelers), glass back/share buttons. Status bar renders light-on-photo.
- Below: segmented `Days | Map | Bookings`, then the day timeline.
- **Day cards are one line**: `D4 · SEP 17 — Kyoto temples — 24°`, plus a row of **category color dots** previewing the day's shape ("● ● ● ● 4 stops"). Today gets the sunset ring + TODAY pill.

### 3.3 Day Rail — *pain: easy access to detailed plans*
- **Route strip** at top: miniature dark map with the day's glowing path, "5 STOPS · 4.2 KM", tap → full map. Every day leads with its shape.
- Items follow Flighty's one-line rule: time (mono) · category dot · name; sub-detail one line under, everything else one tap deeper.
- Travel legs between items in small mono caps ("8 MIN WALK").
- **Boarding-pass card** (unchanged from round 1) for bookings, in sequence in the day.
- Bottom bar: `+ Add` (ink) and `✦ Paste plan` (sunset gradient — the AI entry point).

### 3.4 Route Map (dark) — *the screen people screenshot*
- Full-screen **night map**: faint street grid, park/river hints, the day's route as a glowing sunset path with numbered glow-dot stops.
- Glass bottom sheet: day title, "4 STOPS · 4.2 KM · MOSTLY WALKING", ordered stop list with times, and **"✦ Optimize order"** (gradient) — the future AI optimizer has a natural home from day one; pre-optimizer it can simply re-order by geography.
- This screen doubles as the share-image generator later (social-exportable day maps).

#### Map behavior rules (multi-city / flights)
Research basis: Wanderlog scopes its planning map to the destination and keeps flights off it entirely; Polarsteps' world-journey arc is beloved *as a memory feature*, not a planning surface. Hence:

1. **Scoped** — a route map renders exactly one day's stops within one coherent area (cluster radius ~50 km). The trip-level Map tab shows one **chapter per city** (derived by distance-clustering geocoded items; user can rename chapters), presented as swipeable city cards — never one zoomed-out map of the whole trip.
2. **Earned** — the day route strip and map only appear once a day has ≥2 geocoded stops in one cluster. Zero placed stops → no map UI at all, not an empty placeholder. This is the "user adds it if they want" behavior: attaching locations is what summons the map.
3. **Flights are transitions, not routes** — flights/long trains are boarding-pass cards in the rail and chapter dividers on the Map tab (`✈ TYO → KYO` between city maps). They are never drawn as lines on a planning map.
4. **Journey view is dessert** — a Polarsteps-style zoomed-out arc view connecting chapters is a post-MVP *relive/share* surface (great for the end-of-trip recap and social export), never the default planning view.

Consequence for data model: none needed beyond what exists (items already carry lat/lng); chapter derivation is computed, not stored, though a `trip_chapters` cache table can be added later if renaming sticks.

### 3.5 Booking Checklist — *pain: track bookings* (upgraded from a passive "pocket")
The plan itself declares which bookings should exist, so the bookings tab is a **checklist that knows what's missing**, not a filing cabinet.

**How needs are derived from the plan:**
- **Lodging coverage**: every trip night should be covered by a stay's span. Nights in a city chapter with no stay → "Nights Sep 16–20 in Kyoto · no stay booked" gap.
- **Transit coverage**: every chapter transition (Tokyo → Kyoto; home → first city; last city → home) needs a transport booking. Sketching "Tokyo → Kyoto on Sep 16" *without* details creates a **placeholder item** in the rail and a "to book" entry here. Booking it later fills both.
- **Ticketed events**: an event item marked "needs ticket" is a gap until a ticket/confirmation is attached.
- **Optional needs**: some gaps are legitimate choices ("Car for Nara day trip — train works too"); they carry an OPTIONAL treatment and a **Skip** action that dismisses them without nagging.

**Screen layout** (mockup screen 05) — **category sections, each a coverage report** (plan vs booked per kind, so a single missing hotel night is instantly visible):
- Progress header: "5 OF 7 BOOKED" + slim teal bar — prep anxiety, quantified away.
- **Trip cost** (D27): a quiet total + automatic category breakdown (by booking type) from booking-item costs — bookings only, auto-filled by import, shareable. No food/incidental spend, no splitting (that's Phase 6).
- **STAYS — "8 OF 9 NIGHTS"**: a **nights coverage bar** (one segment per trip night, teal = covered by a stay's span, dashed gold = uncovered), then rows: gaps as dashed-gold rows with an Add chip ("Night of Sep 18 · no stay"), booked stays as slim rows with a category color spine and a teal ✓.
- **TRANSIT — "2 OF 3 LEGS"**: one row per leg the plan implies (chapter transitions + home↔trip). Booked legs ✓ with carrier/conf; missing legs are gold Add rows ("Return · Osaka → SF · FROM YOUR PLAN").
- **EVENTS — "1 OF 1 TICKETED"**: ticketed ✓ vs unticketed gold rows.
- **CARS — OPTIONAL**: optional needs with Skip; skipped items collapse silently.
- Category counts turn gold when their section has a gap; every row taps through to the booking detail page. Sections with nothing in the plan don't render at all.
- The chronological "what's next" view is deliberately *not* here — that's the day rail's job. Bookings is the prep dashboard.
- Email import (later) lands proposed bookings here for one-tap confirm — and auto-satisfies matching gaps.
- Shared mode (screen 08): the same rows accept claims — see §5b.

### 3.5b Booking types — five shapes, one grammar
Booking kinds are genuinely different objects; the design honors the difference in *fields* and hides it in *layout*. Every booking detail page reads in the same order — **WHEN → WHERE → PROOF → actions** — and forms only show the fields their type needs.

| Kind | Shape | WHEN block | WHERE block | Special | Rail presence |
|---|---|---|---|---|---|
| **FLT** flight | point → point | depart/arrive times + timezones | two airports | check-in window countdown; PNR | once, at departure (boarding-pass card) |
| **TRN** train/bus/ferry | point → point | depart/arrive | two stations | platform/track, seat/car | once, at departure |
| **STY** stay | **span of nights** | check-in day/from-time → check-out day/by-time, nights count | one address | nights-coverage feeds the checklist | twice (check-in, check-out) + quiet "Staying at…" footer on nights between |
| **EVT** event | fixed moment | one datetime (+ doors/lead time) | one venue | tickets count, QR/PDF surfaced on the day | once, at its slot |
| **CAR** rental | **span, two endpoints** | pickup datetime → drop-off datetime | pickup place + drop-off place (may differ) | driver name; needs usually OPTIONAL | at both ends + "Driving" footer between |

Detail page grammar (mockup screen 07, shown as a Stay): serif title + mono kind line → WHEN card (two-column with arrow, nights chip) → WHERE card (address + mini dark-map chip) → PROOF card (perforated-stub styling: conf code, status pill, attachment chip) → action row (Directions · Call · Copy code) → "In your plan" line showing where the booking touches the rail. The PROOF block is identical across all five kinds — proof always looks like proof.

**Kind ≠ item type** (D22): the five *kinds* are booking-form shapes **derived from an item's `type`**, not a second field the user picks. FLT←`flight`, TRN←`transport`, STY←`lodging`, CAR←`car_rental`, EVT←a **ticketed `activity`**. There is no separate `event` type — an `activity` gains the moment/ticket fields when its `booking_state` says it needs a ticket (idea→planned→ticketed, no re-typing); a restaurant is `food` with an optional reservation. The coverage EVENTS section keys off "needs ticket" (`booking_state`), not the literal type, so a timed-entry zoo counts and a free concert doesn't. **PROOF file/QR is designed now but filled later** — it arrives via import (Phase 3 screenshot / Phase 8 email; the source image *is* the ticket), text proof (code/status) ships in Phase 2 (D26).

### 3.6 Share — *pain: easy to share*
- Sheet rises over the trip's own cover — **what you share looks like where you're going**.
- Link card + Copy; toggles: "Anyone with link can view" and "Hide booking codes" (default ON for viewers).
- Travelers list with role chips; "Invite co-planner" designed in, gated until the collaboration phase.

## 4. Signature Interactions

1. **Cover → hero morph** — shared-element expansion when opening a trip; the app's identity transition.
2. **Paste-to-plan deal-in** — imported items animate onto the rail one by one; reviewable, undoable, then Confirm.
3. **Route draw-on** — opening the map draws the glowing path stop-to-stop (~600ms), progress-ring style.
4. **Drag with lift** — reorder with tilt + slot preview; alternative "Move to day…" menu for accessibility.
5. All motion respects reduced-motion; nothing loops idly.

## 5. States, Edge Cases, Accessibility

(Carried from round 1, unchanged in substance)
- Empty trip → ghost days + "Add first stop" / "Paste a plan" CTAs. Dates-TBD trips fully functional with `D1…DN`.
- Overpacked day → gold "tight day" hint on the day card.
- Offline: cache-first reads; queued writes with quiet "will sync" chip. Mid-trip reads never require network.
- Link viewers: read-only, codes hidden by default, no account.
- Status never color-alone; touch targets ≥44pt; Dynamic Type-safe layouts; scrims guarantee ≥4.5:1 text contrast on photography; category dots always paired with text at first occurrence.
- **App dark mode** ships at MVP: Night ground `#0B1220`, cards `#161E33`; covers/heroes unchanged (photography is theme-neutral); sunset/teal/gold lightened ~8%.

## 5b. The Collaboration Layer (designed now, shipped later)

Architecture is already collab-ready (`trip_members`, row-per-item, realtime — see product doc §5). This section fixes how collaboration *looks*, so enabling it is additive and no screen gets redesigned. Mockup screen 08 shows the checklist in shared mode.

**Rule 1 — Ambient, not a mode.** A shared trip renders the identical screens plus: presence avatars in trip headers (green dot = viewing now), member avatars on trip covers (already in the shelf mockups), and bylines where they earn their place. Solo trips show none of it — the solo planner pays zero clutter tax.

**Rule 2 — Whispered attribution.** Each member gets a hue on join (coral, blue, violet, …) used for their avatar and attribution dots. Items added by *others* carry a 15px avatar dot; your own items are unmarked. No "last edited by" audit noise in the UI (provenance stays in data via `created_by`).

**Rule 3 — Claims turn the checklist into the group's todo list.** This is the killer collaborative feature, and the checklist was already shaped for it. Need-card lifecycle: **unclaimed** (dashed gold, "Claim"/"Add") → **claimed** (solid blue tint, claimant's avatar, "MIKA IS BOOKING THIS") → **booked** (stub with "booked by Mika" byline). One tap answers the classic group-trip failure: nobody booked the train / two people booked the hotel. Claims are visible to everyone in realtime; a claimed need blocks duplicate "Add booking" flows with a gentle "Mika's on it" notice.

**Rule 4 — Polite conflicts: undo, don't merge.** Row-per-item + last-write-wins makes true conflicts rare. When someone else's change affects what you're viewing, a quiet toast names it ("Mika moved 'Nishiki Market' to Day 5 · Undo"). Deletes on shared trips are soft (30-day restore). No locking, no merge dialogs, ever.

**Also designed-in for later:** +1 reactions on Ideas-bucket items (lightweight group decision-making, not a poll system); an activity line on trip open ("Mika added 3 places to Day 4 · 2h ago") instead of a full feed; per-member view filter ("show Mika's additions") if groups ask for it.

**Component impact today (build these hooks in Phase 0/1):**
- `Avatar` component with member-hue system; header slot for presence row (empty on solo trips).
- Need cards get an optional `claimedBy` prop; stub footer gets an optional byline slot.
- Toast system with undo action (needed for deletes anyway).
- Schema: `itinerary_items.claimed_by UUID NULL` — the one column claims need; everything else already exists.

## 6. Real-Photo Strategy (post-mockup)

- **Covers now**: the `destination` field is removed (D24), so covers default to **name-derived gradients** (`coverGradient`, deterministic + always on-brand). No photo fetch at creation, no destination to type.
- **Photos later (Phase 4+)**: an optional cover image derived from a place the user picked or their located plan items (stays/places), with a manual swap/upload — Unsplash search keyed on *that*, gradient as fallback. Never keyed on a typed-in destination. (Original Tripsy-style "photo updates as you type destination" is dropped along with the field.)
- All photography rendered through the same treatment (grain + bottom scrim + glass chips) so mixed sources still look like one app.

## 7. Open Questions

1. Serif choice on Android (no New York): Lora / Fraunces via embedded font, or accept platform serif?
2. Route strip on every day requires early map-tile dependency — MapLibre + free tiles vs defer strip to the map tab only for MVP? (Softened by the "earned" rule: many days won't qualify for a map at all.)
3. Weather on day cards (shown in mockup): free tier (Open-Meteo) is available — include in MVP or cut?
