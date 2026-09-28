# TripFold v2 — UI/UX Design Specification (Round 2)

**Status**: Planned UX specification; map direction revised 2026-09-26 (D29–D32). These map features are not yet implemented. Existing HTML/published mockups predate this revision; this specification governs behavior.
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
| **Flighty's signature surface** | Dark route styling inspired the original map concept. | Optional dark presentation; daylight readability and trip readiness now govern the map (D29–D32) |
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
- **Next commitment first during travel**: time, arrival instructions, directions, and proof action precede any map strip. A single located stop can open a map. An optional route strip appears only when useful; routed paths and distances wait for Phase 7 data.
- Items follow Flighty's one-line rule: time (mono) · category dot · name; sub-detail one line under, everything else one tap deeper.
- Travel legs between items in small mono caps ("8 MIN WALK").
- **Boarding-pass card** (unchanged from round 1) for bookings, in sequence in the day.
- Bottom bar: `+ Add` (ink) and `✦ Paste plan` (sunset gradient — the AI entry point).

### 3.4 Trip / Day Map — *where, when, and what still needs arranging*

The map supports the questions **"Will this day work?"** and **"What still needs arranging?"** Build order: booking gaps on the journey (Phase 4), actual arrival points (Phase 5), fixed-time checks (Phase 7). Behavior and future data requirements live in `product_design.md` §3.3a/3.5; `../roadmap.md` governs scope.

#### Map behavior rules (D29; supersedes D7)

1. **Two scales** — `Trip` shows overnight locations and transitions across the whole journey; `Day` shows the selected day's stops. During travel, default to today; during preparation, default to Trip. Switching scale preserves the selected day. The practical trip overview ships in MVP; a decorative post-trip journey recap remains backlog.
2. **Useful with one pin** — one located hotel or meeting point is enough to open its map. Two endpoints are needed for a connector, and routing data is needed for a routed path. With no located items, show an explanation and an add-location action, without fabricated pins.
3. **Editable geography** — suggest city/area chapters from the plan, but let travelers rename, regroup, or override them. A 50 km radius is not a hard boundary. Preserve explicit choices; missing or ambiguous locations stay unresolved.
4. **Honest connections** — flights and long trains may appear as labeled schematic transitions in Trip view; they are not street routes. Day view focuses on local stops and relevant arrival/departure endpoints. MVP has pins and schematic connectors only, with no inferred route distances or travel times.
5. **Readable outdoors** — use a clear light presentation for daylight and offer dark styling. Status uses words/icons as well as color. A glow or glass treatment must not obscure labels, and no decorative animation is required to understand the plan.
6. **Commitments before decoration** — the Day map sheet shows the next commitment, arrival instructions, directions, and proof action. A miniature map never displaces those details in the day rail.

#### Booking gaps on the journey (Phase 4; D30)

- Show the coverage engine's existing gaps in context: "Tonight: no accommodation recorded" or "Kyoto → Tokyo: transport not arranged." Selecting a gap opens the same booking task/detail used by Bookings; there is no second checklist or separate status to maintain.
- A missing stay has no invented hotel pin. Attach its label to a known overnight area or keep it in the sheet when location is unknown. Nearby attractions alone do not establish the overnight city.
- Use a dashed, labeled schematic connector for an unresolved transfer only when its endpoints are known. It means "arrangement unresolved," not a real road/train route. Booking status and availability of routing data are separate.
- Offer "Driving," "Buy tickets there," and "No booking needed" resolutions with visible meaning; these resolve the arrangement without claiming a reservation exists. Do not infer that every city change needs an advance ticket.
- Distinguish no confirmation recorded, traveler-marked booked, and confirmation attached. An imported itinerary mentioning a hotel is not proof of a booking; an attachment is not independent provider verification.

#### Actual arrival points (Phase 5; D31)

- An item may carry parking, an entrance, a tour meeting point, pickup point, or station exit alongside the venue. The selected navigation target is labeled explicitly; the venue remains visible.
- Extract instructions from confirmations when available, retain source references, and let the traveler review/correct them. Unresolved instructions remain text rather than a guessed coordinate.
- Day sheet example: "Pier 3 meeting point · arrive 20 minutes early" with `Directions` and `Open ticket`. Sensitive proof follows the same share permissions as booking details.

#### Check this day (Phase 7; D32)

- Replace the early "Optimize order" CTA with **"Check this day"**, only once the checking capability ships. Fixed commitments use a lock label; flexible activities remain distinguishable. A time alone need not mean a reservation.
- Show travel estimates and available buffers between commitments. Example: lunch ends at 14:00, estimated travel is 40 minutes, and boarding closes at 14:30 → a 10-minute shortfall. Explain the times and assumptions behind each warning.
- Missing travel/duration data yields "Cannot assess yet," not a reassuring pass. Offer manual changes such as shorten, move, or skip a flexible activity. Never silently move or clear a fixed reservation time.
- Later optimization may propose moving flexible stops around fixed commitments, with a preview and explicit acceptance. Comprehensive opening-hours checks, live traffic, and automatic replanning are deferred.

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
3. **Map transitions** — preserve context when switching Trip/Day or selecting a gap; optional route draw-on only after routing ships, never required to reveal essential details.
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
2. ~~Route strip on every day~~ — resolved by D29/D32: optional, below the next commitment; routed strips wait for Phase 7. MVP maps show pins/schematic connections.
3. Weather on day cards (shown in mockup): free tier (Open-Meteo) is available — include in MVP or cut?
