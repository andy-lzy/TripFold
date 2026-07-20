# TripFold — Positioning

**Status**: Settled 2026-07-19 after pain-point + competitive investigation ([`pain_points.md`](pain_points.md)).

## Thesis

> **TripFold is where your trip plan lives.**
> Make the plan anywhere — ChatGPT (text or its generated itinerary images), a blog, your notes, a group chat, our editor — then TripFold makes it *runnable*: every day glanceable, every booking tracked and proven, every change instantly everyone's, on a map when it helps, in your pocket when you're standing at the dock at 08:25.

We deliberately **do not compete with AI on plan generation**. ChatGPT owns the planning conversation and produces beautiful static itineraries — every one of which is a *homeless plan*. Our territory is everything after: **import → track → follow → share**.

## The one-sentence competitive frame

> **Wanderlog is where you build a plan. TripFold is where a plan — built anywhere — lives and runs.**

## The four differentiators (each maps to a competitor weakness)

1. **Import-first** — paste text, an itinerary image, or a group-chat thread → structured trip in under two minutes. Every competitor requires building the plan manually inside their app (Wanderlog's most-cited weakness: "requires more manual input"). *The import moment is the whole ballgame: if the first two minutes don't feel magical, we're just a prettier Wanderlog.*
2. **Coverage, not storage** — competitors file the reservations you already have; we *compute what's missing* (the uncovered hotel night as a visible gold gap, the unbooked return leg) and, in groups, *who's responsible* (claims). No product connects the plan to booking accountability.
3. **Following-first mid-trip** — Now strip, destination-local timezones, offline proof, one-line day rail. The category is planning-forward; mid-trip experience is an afterthought (Wanderlog paywalls offline maps, has no notifications).
4. **Contribution & sharing without installation** — suggest-mode links (friends add places from a browser, no account) and designed **image export** with a QR back to the live trip (competitors' best: browser print-to-PDF). Every shared image is distribution.

Plus the design bar itself: the category is utilitarian; our identity ("a travel magazine with a flight deck inside") is built to make people happy on first sight — see [`../design/ui_design.md`](../design/ui_design.md).

## Sharing model (three tiers, one data source)

| Tier | Artifact | For the friend who… | Phase |
|---|---|---|---|
| Live share link | always-current web view, codes hidden by default | wants to follow along | MVP |
| Image export | styled long image, QR → live trip | just wants a picture in the chat | v1.1 |
| Co-planning | suggest links → full co-editing with claims | wants to contribute | v1.1 → Phase 6 |

## Named non-goals

- **OTA / price shopping** — not our fight; being commission-free is a trust asset.
- **Flight-status alerting** — Flighty's turf; needs paid data providers. Re-evaluate later.
- **Full expense splitting** — Splitwise exists; per-item cost fields ship, split/settle waits for the collab era.

## Target users

1. **The trip organizer** — the person in every group who actually makes the plan; wants one place instead of Notes + screenshots + spreadsheet.
2. **The companion traveler** — wants "what are we doing tomorrow?" without asking; follows via link or image, later contributes via suggest links.
3. **The ChatGPT planner** — already has an AI-generated plan (text or image); TripFold is where it becomes real.

## Market calibration

Wanderlog — the category leader, YC S19, $1.5M seed, founded 2019 by Peter Xu & Harry Yu — is ~$1M ARR with a small team after 7 years. The market is real but monetizes slowly (usage is episodic). Implications: differentiation must be sharp (above), costs must stay near zero until traction (they do — see tech stack), and the image-export QR loop is the cheapest distribution we can build. Full competitive analysis: [`pain_points.md`](pain_points.md) §2b.
