# TripFold — Decision Log

One line of context: this log exists so decisions don't get relitigated. Each entry: what was decided, why, and where the detail lives. All entries 2026-07-19 (the design sprint) unless noted.

| # | Decision | Why | Detail |
|---|---|---|---|
| D1 | **Pivot**: email-first booking aggregator → planning-first trip app; email parsing demoted to a later import feature | User made email magic too central; the trip plan is what people actually want | `design/product_design.md` §1 |
| D2 | **Fresh codebase**; v1 archived at `C:\Projects\TripFold-old` | v1 architecture inverted the data model (booking → trip); fighting it costs more than restarting; parsers get ported later | product_design §1 |
| D3 | **Expo React Native, mobile-first**; Expo web output as laptop bonus | User's chosen stack; planning has a desktop moment but mobile is the product | product_design §6 |
| D4 | **Supabase, server as source of truth, accounts-first auth** | Eliminates most custom backend; realtime built in; local-first was the one true collab roadblocker | product_design §5–6 |
| D5 | **Solo v1, collab-ready architecture**: trip_members access checks, row-per-item + fractional order keys, RLS via membership | Makes "go collaborative" a feature sprint, not a migration | product_design §5 |
| D6 | **UI direction: "a travel magazine with a flight deck inside"** (round 2; round 1 pure-ticket look judged not eye-catching enough) | Research: Tripsy wins on magazine feel, Flighty on airport-board data discipline, Airbnb 2025 moved the industry warm | `design/ui_design.md` §1; mockups `design/mockups/` + artifact |
| D7 | **Map rules: scoped / earned / flights-never-drawn / journey-view-later** | One glowing route is great in one city, absurd across flights; Wanderlog & Polarsteps evidence | ui_design §3.4 |
| D8 | **Plan-first bookings**: placeholders in the plan drive a derived booking checklist (gaps: uncovered nights, unbooked legs, untickted events; optional needs skippable) | User's insight: the plan already knows which bookings should exist | ui_design §3.5 |
| D9 | **Bookings tab = category coverage dashboard** (STAYS nights bar, TRANSIT legs, EVENTS, CARS), chronology stays in the day rail | User request: see "one missing hotel night" instantly; category = coverage report | ui_design §3.5 |
| D10 | **Five booking kinds, one grammar** (WHEN → WHERE → PROOF → actions); stays are spans, car rentals are spans with two endpoints | Honor type differences in fields, hide them in layout | ui_design §3.5b |
| D11 | **Collab UX layer designed ahead**: ambient (not a mode), whispered attribution, claims on the checklist, undo-not-merge conflicts; components ship with empty collab slots | So collaboration adds to screens instead of redesigning them; cost = one `claimed_by` column | ui_design §5b; mockup screen 08 |
| D12 | **MVP = Phases 0–4** (itinerary core + buckets, coverage dashboard, multimodal import, map lite, share links); trust-breaker rules (TZ policy, night overrides, import leftovers, no guessed legs) from day 0 | UX review triage: MVP test = plan, track, follow, feels great | `roadmap.md`; `design/ux_review.md` |
| D13 | **Repositioning: "TripFold is where your trip plan lives"** — don't compete with AI on generation; own import → track → follow → share; "generate from prompt" de-prioritized | Triggered by ChatGPT's long itinerary images: every AI plan is a homeless plan | `product/positioning.md`; `product/pain_points.md` §1 |
| D14 | **Import goes multimodal in MVP** (text + itinerary images); **image export with QR-to-live-trip in v1.1** | The image is both a competitor artifact to absorb and our growth loop; Wanderlog's best is print-to-PDF | roadmap Phases 3, 5 |
| D15 | **Collab-lite in v1.1** (suggest-mode links, paste-the-group-chat); full realtime co-editing stays Phase 6 | Contribution-without-install is the gap Wanderlog can't match; co-editing alone demonstrably doesn't win the market | roadmap §Scope decisions |
| D16 | **Named non-goals**: OTA/price features; flight-status alerts (for now); expense splitting (for now) | Focus; each has an entrenched owner (OTAs, Flighty, Splitwise) | positioning.md |

| D17 | **Universal app strategy**: one Expo codebase → iOS/Android/**web**; web target on from Phase 0; responsive two-pane planning layout in v1.1; no separate Next.js app unless usage demands it | "Web for planning, phone for tracking" is real; share links force a web presence in MVP anyway; Expo makes web near-free | product_design §6 |
| D18 | **MapLibre for all map surfaces** (native + web) with free vector tiles; Expo dev-builds/prebuild from day one (native modules: MapLibre, later share extension) | Only option covering all three designed needs: custom dark night-map styling, offline tile caching, web support | product_design §6 (stack audit R1/R2) |

| D19 | **Reversibility principle**: lock only one-way doors now (language/framework, DB + schema + RLS model, identity, platform strategy, data conventions); everything swappable (LLM, geocoding, tiles, routing, push, export mechanism) sits behind a one-module adapter seam with a noted default, decided at the phase that needs it | Decision rigor belongs where replacement is expensive; defaults ≠ commitments | product_design §6 |

| D20 | **Booking-type forms stay in Phase 2**; Phase 1 keeps the generic title-based item | Raised when the generic add-input looked wrong for flight/car. Design already solves it (ui_design §3.5b: per-type WHEN→WHERE→PROOF fields); it's a sequencing call. Finish Phase 1 (Ideas bucket) first, then build per-type booking forms in Phase 2 — which should also handle the plan-first placeholder→detail transition (booking items sketched now get their real fields there). | ui_design §3.5b; roadmap Phase 2 |

| D21 | **Drag vs. exact-time precedence**: exact time auto-places an item (bucket + chronological slot) *on save*; dragging manually places it; **whichever the user did last wins**. A cross-bucket drag clears the item's exact time; a within-bucket drag keeps it. Auto-place is one-shot at save, never a live re-sort. | Direct manipulation must be honored (Google Calendar / Trello / Notion standard); snap-back and dead-drops read as broken. Resolves the "arrows fight the sort" tension from the first P4 cut. | roadmap P4/P5; `services/items.ts` (`placeByTime`), `ItineraryBoard.web.tsx` |

Open questions (not yet decided): app naming ("TripFold" vs alternatives); fuzzy-dates UX depth. Deferred-by-design choices live in product_design §6 "Swappable" table with their decide-at phases.
