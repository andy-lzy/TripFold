# TripFold v2 — UX Review (Round 2 design)

**Date**: 2026-07-19
**Scope**: full review of the round-2 design ([`ui_design.md`](ui_design.md) + mockups) walking every flow: first run → planning → pre-trip prep → mid-trip → sharing → collaboration.
**Verdict**: the core structure is sound; no screen needs redesigning. Findings below are ranked: **A = trust-breakers** (would make users doubt the app — fix in design before build), **B = high-value gaps** (missing pieces that decide adoption), **C = polish/edge cases** (address during build).

---

## A. Trust-breakers

### A1. False "missing night" gaps — overnight transit & no-stay nights
The nights coverage bar counts a night as a gap unless a stay's span covers it. But: red-eye flights (SFO→HND lands next day), overnight trains, and "staying with friends/family" nights would all show as false gold gaps. **A checklist that nags wrongly loses all its authority.**
**Fix**: (1) any transit item whose span crosses a night auto-covers that night ("covered by NH 107 ✈"); (2) every night segment is tappable → "No stay needed" (mark covered, with an optional reason chip: friends/camping/overnight transit); dismissed nights render as neutral hatched segments, not teal, so the story stays honest.
**Cost**: one derived rule + a `night_overrides` list on the trip (or reuse `booking_state='skipped'` on a placeholder). Small.

### A2. No timezone policy
Mid-trip "Today", the Now strip's "14:05", check-in countdowns, and the day boundary all break subtly when phone TZ ≠ trip TZ (the norm while traveling, and *before* traveling when planning from home).
**Fix (policy, one line, applied everywhere)**: all times in trip UI are **destination-local for the day's chapter**; flights show both endpoints' local times ("11:35 SFO → 14:50+1 HND"); "Today" is computed in the current chapter's TZ; countdown nudges compute in the relevant venue's TZ. Never show device-TZ times inside a trip.
**Cost**: a `tz` field per chapter/day (derivable from geocoding) + discipline. Must be decided pre-build — retrofitting TZ policy is miserable.

### A3. Paste-to-plan must show its leftovers
The preview shows what the LLM parsed. If three lines of the user's pasted text didn't map to anything and silently vanish, trust in the flagship AI feature dies on first use.
**Fix**: preview ends with an explicit remainder section — "2 lines couldn't be placed → kept as notes in Ideas" — so **no pasted text is ever silently dropped**. Unmatched fragments become MEMO items in the Ideas bucket by default.

### A4. Travel legs ("8 MIN WALK") must never guess
Pre-optimizer, leg durations need both endpoints geocoded + a routing call. Showing a wrong walking time between two un-geocoded items is worse than showing nothing.
**Fix**: legs render only when both neighbors are geocoded and routing succeeded; otherwise the connector is a plain dotted line with no label. Label estimates honestly ("~8 min walk"). Never fabricate.

## B. High-value gaps

### B1. First-run experience is undesigned (the most important screen we haven't drawn)
A new user sees an empty shelf. The magazine aesthetic has nothing to show and paste-to-plan — the wow moment — is buried behind creating a trip.
**Fix**: empty shelf shows two big affordances: **"Start from your notes"** (paste-to-plan directly — it creates the trip *and* the plan in one step, the single best first-minute demo of the product) and "Start fresh". Plus an explorable **sample trip** ("Weekend in Lisbon · sample") that demonstrates covers, day rail, coverage bar, and map — deletable, clearly labeled.
Also consider: let the user build their first trip *before* signup and gate saving/sync on account creation (deferred auth converts far better than an upfront wall). If deferred auth is too much for MVP, at least make the sample trip browsable pre-signup.

### B2. Time entry friction — add part-of-day buckets
Exact times are tedious and most planning doesn't need them ("morning: market, then gardens"). The current design offers only "no time" or "exact time".
**Fix**: a third granularity — **Morning / Afternoon / Evening buckets** as one-tap chips when adding an item. Day rail groups by bucket with items ordered inside; exact times still available and sort within buckets. This matches how humans sketch days and makes the rail usable with zero time-typing. Paste-to-plan benefits too: "afternoon: Fushimi Inari" parses to a bucket, not a fake 14:00.

### B3. Getting proof into the app before email import exists
The PROOF block and booking pocket assume confirmations get in somehow, but email import is phases away. Manual typing of confirmation codes is the worst version of the app.
**Fix**: ship the **OS share extension in MVP** — "Share → TripFold" from Mail/Gmail/Files sends a PDF/screenshot/text into a trip; a cheap LLM pass extracts code/dates/type (same structured-output machinery as paste-to-plan) and pre-fills the booking. This is 80% of email import's value at 10% of its cost, and it makes the coverage checklist actually fillable from day one.

### B4. Notifications are undesigned
The prep dashboard knows things worth telling the user, and mid-trip the app's best moments are proactive: "check-in opens now", "tomorrow starts at 9:00 with Fushimi Inari".
**Fix (design now, minimal set)**: exactly three notification types at MVP — (1) check-in window opened (FLT), (2) evening-before day summary (opt-in, one per day, quiet hours respected), (3) booking gap reminder ~1 week before an uncovered night/leg. Ask for notification permission **at the first relevant moment** (when the first flight is added — "want a check-in reminder?"), never at onboarding.

### B5. "Ideas" bucket has no home in the mockups
It's in the IA but appears on no screen; unscheduled items are the natural first artifact of planning ("I want to go to X sometime").
**Fix**: Ideas is a **pinned row above Day 1** in the Days tab (collapsed count chip, e.g. "IDEAS · 7") and a drop target while dragging. Paste-to-plan leftovers land there (A3). In collab, Ideas is where +1 reactions live later.

## C. Polish & edge cases

- **C1. Long trips break the nights bar**: >14 nights → segments get too thin. Switch to a condensed bar + text summary ("3 uncovered: Oct 2 · 5 · 11") past 14 nights.
- **C2. Progress math**: optional/skipped needs must not count in "5 OF 7 BOOKED" (denominator = required needs only), or Skip feels like cheating the number down.
- **C3. Derived transit legs need a dismiss**: any inferred leg gets "Not needed" (walking distance chapters, friend is driving). Same interaction as optional-skip. All derivations must be refusable — the app suggests, never insists.
- **C4. Stale claims (collab)**: a need claimed 2+ weeks ago with no booking gets a gentle staleness hint to the claimer only ("Still booking this? Release it?"). Never public shaming.
- **C5. Offline map tiles**: mid-trip abroad without data is the norm. Pre-cache today's + tomorrow's chapter map tiles on Wi-Fi. Day rail already works offline via cache; the map should too.
- **C6. Serif legibility floor**: serif display only at ≥17pt; below that, sans. (Mockups already comply; make it a token rule.)
- **C7. Tap targets**: the route strip's "MAP" pill is small — make the whole strip tappable; nights-bar segments need a ≥44pt hit area via a magnified tap sheet ("Night of Sep 18 — covered by Granvia / mark no stay needed").
- **C8. Cross-trip "next up"**: shelf shows the ongoing trip's next event, but between trips the nearest future booking (e.g. next week's flight) deserves the Now-strip slot ("Next: SFO → HND · in 6 days"). Cheap and keeps the shelf alive between trips.
- **C9. Search**: not needed at MVP; revisit when users have >10 trips ("where was that ramen place").
- **C10. Duplicate trip / re-use as template**: frequent travelers repeat structures; "Duplicate trip (plan only, no bookings)" is cheap and loved. Post-MVP.

---

## Resolution (2026-07-19)

Prioritized with the MVP test: *one person can plan a real trip, track bookings, and use it mid-trip — and it feels great.* Encoded in `../roadmap.md` (canonical phase plan):

- **In MVP**: A1–A4 as design rules from Phase 0; B2 part-of-day buckets (Phase 1); B5 Ideas row (Phase 1); full booking coverage incl. C1/C2/C3/C7 (Phase 2); B1 first-run built around paste-to-plan (Phase 3); map **lite** — pins only, no routing (Phase 4).
- **Fast-follow v1.1**: B3 share extension (MVP stopgap: file/photo picker on PROOF), B4 three notifications, sample trip, C8 next-up strip.
- **Deferred with their features**: C4 → collaboration phase; C5 → maps-full phase; C9/C10 → delight backlog.
- **Auth decision**: accounts-first; deferred signup revisited only on funnel evidence.
