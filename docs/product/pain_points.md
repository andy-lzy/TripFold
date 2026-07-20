# TripFold — Pain-Point Investigation

**Date**: 2026-07-19
**Trigger**: ChatGPT (and peers) now generate beautiful long-image itineraries (see: user's Alaska Aug 1–6 plan — day tables with times, driving legs, notes, tips). If AI can produce that, what is TripFold *for*? This doc re-examines the pain points across the three phases the user named — **planning, booking, following** — against survey evidence, and re-tests our feature set.

---

## 1. The ChatGPT-image test

### What the static itinerary image does brilliantly
- Complete, thoughtful content: per-day tables, time slots, drive durations, per-day tips ("don't over-pack the day", "bring windproof jacket").
- One artifact: sendable to any chat app, viewable offline, zero learning curve.
- Proof that the *format* people want is exactly our Day-rail/Overview structure — day-by-day, time-ordered, glanceable. Our information design is validated by what the market's best generator chooses to output.

### What a static image structurally cannot do — each failure is a TripFold feature
| The image's limit | Real-world moment where it hurts | TripFold answer |
|---|---|---|
| **Frozen** — any change means regenerate + re-send | Alaska: glacier kayak & helicopter are weather-dependent; day 2 rain reshuffles days 2–4 | Live plan; drag to reorder; everyone's link/app updates instantly |
| **No "now"** — finding the current step means scrolling a 9-screen image | Standing at the dock at 08:25 asking "what was the parking note?" | Now strip + Today rail, one tap |
| **"已预订" is just text** — no codes, no proof, no coverage | Hotel says "no reservation found"; helicopter deposit never actually charged; one night accidentally uncovered | Coverage dashboard (nights bar, legs), PROOF blocks, ACTION states |
| **Not tappable** — "599 Mt Hood Dr" must be retyped into a maps app | Every single navigation moment, ~10×/day | Geocoded items → tap → directions |
| **No reminders** — check-in windows, "cruise boards 45 min early" live in your memory | The 07:30 alarm you forgot to set | Notifications (v1.1): check-in, evening-before summary |
| **Version hell in groups** — companions hold v1 while the organizer has v3 | "Wait, I thought we canceled the Byron Glacier hike?" | One shared source of truth; edits propagate |

### Strategic conclusion — repositioning, not retreat
**ChatGPT owns the planning *conversation*. TripFold should not compete with plan generation — it should be where the plan *lives*.** Content can come from anywhere (ChatGPT text, ChatGPT images, blog posts, our own editor); TripFold's jobs are: **import it → keep it alive → attach proof → guide the days → keep everyone current.** The rise of AI-generated itineraries *increases* demand for us: every one of those images is a homeless plan.

Two feature consequences (adopted into roadmap):
1. **Image import — paste-to-plan goes multimodal.** Accept screenshots/long images of itineraries (like the Alaska one), not just text. Same structured-output machinery, vision-capable model. This is now table stakes: it's the exact bridge from "ChatGPT made me this" to "TripFold runs my trip."
2. **Image export — we can generate that artifact too, better.** From structured data, render the same beautiful long image (magazine styling, booking states included) for WeChat/social sharing — except ours is always regenerable from the current plan in one tap. Complements share links for audiences that want a picture, not a URL.
3. (De-prioritized: "generate a draft trip from a prompt" — ChatGPT does this better in a conversation; keep paste/import as the AI centerpiece.)

---

## 2. Evidence-based pain map

### Phase 1 — Planning
| Pain (evidence) | Severity | TripFold answer | Status |
|---|---|---|---|
| Time sink: ~18 hrs average research/compare/book per vacation (Go City 2024 survey) | High | Not ours to fully solve (content research) — but import kills the *re-entry* cost: research once in ChatGPT/blogs, structure instantly | MVP (paste + image import) |
| Information overload / analysis paralysis, esp. groups choosing among many options | High | Ideas bucket as a low-pressure holding pen; +1 reactions later | MVP / collab |
| Group: one person carries all the work; open questions get silence (group-travel guides consensus) | High | Collaboration: claims, roles; structured "claim it" beats "someone should book…" | Phase 6 |
| Group: misaligned expectations (luxury vs hostel) collide late | Med | Visible shared plan early = expectations surfaced early; budget fields exist per item | Partial; budget tools deferred |
| Plans start fuzzy (no dates) but tools demand precision | Med | Dates-TBD trips, buckets not timestamps | MVP |

### Phase 2 — Booking
| Pain (evidence) | Severity | TripFold answer | Status |
|---|---|---|---|
| Hidden fees / shifting prices — #1 booking frustration (61%, Fullstory) | High | **Explicitly not our fight** — we are not an OTA and gain trust by having no booking commissions to defend | Out of scope (state it) |
| Bookings scattered across emails/apps; "did we book everything?" | High | Coverage dashboard: nights bar, legs, ticketed events | MVP — core |
| Confirmation ≠ ticketed; limbo reservations (Points Guy reader stories) | Med | PROOF block with status; ACTION state nudges verification | MVP |
| Group: who books what; double-booking / nobody-booked | High | Claims on the checklist | Phase 6 |
| Cost splitting — "money ruins friendships" | High (groups) | Deferred deliberately; per-item cost fields exist, split/settle is a later module (or integrate Splitwise) | Backlog — revisit at collab |

### Phase 3 — Following (mid-trip)
| Pain (evidence) | Severity | TripFold answer | Status |
|---|---|---|---|
| Reservation "lost" at check-in; need proof fast (Modern Day Adventurer, Rick Steves forum) | High | PROOF block offline-cached; screenshots attachable; codes copyable | MVP |
| "What's next / where / what was the note" while moving | High | Now strip, Today rail, tap-for-directions | MVP |
| Delay/cancellation anxiety (46% fear it, TNMT) | High | Not MVP — flight-status alerts need data providers (Flighty's turf); candidate for later via flight-data API | Backlog, honest gap |
| Plans change mid-trip (weather, energy, closures) | High | Live editable plan; drag day-to-day; (later: optimizer re-plans the day) | MVP / Phase 7 |
| Offline & timezone chaos | Med | Cache-first reads, destination-local TZ policy | MVP rules |
| Post-trip: relive/share | Low | Journey view, image export | Backlog |

### What the evidence says we got right
The three heaviest pains we *can* own — scattered bookings/coverage, group coordination, and the mid-trip "now" — are exactly MVP-core, Phase 6, and MVP-core. The investigation confirms the roadmap's spine rather than overturning it.

### What it changes
1. **Import is the moat-side door**: multimodal (image) import joins text paste in Phase 3 of MVP. Effort delta is small (vision model + same schema).
2. **Image export** added to fast-follow (v1.1) — cheap (render trip → styled long image) and culturally important for image-first sharing (WeChat 等).
3. **De-emphasize AI plan generation** as a selling point; the pitch is "your plan, alive," not "we write plans."
4. **Named non-goals** (write into positioning): price shopping/OTA features; flight-status alerting (for now); full expense splitting (for now). Saying no is part of the design.

---

## 2b. Competitive deep-dive: Wanderlog (the incumbent to beat)

**Facts**: founded 2019 by twin brothers Peter Xu (ex-Stripe/McKinsey) and Harry Yu (ex-Google PM), Yale CS; Y Combinator S19; $1.5M seed (General Catalyst, Abstract) announced Sep 2021; reported ~$1M ARR as a small team; monetizes via Pro subscription (offline maps etc.) + affiliate. **Read**: 7 years in, the category leader is a modest, sustainable business — the market is real but travel planning monetizes slowly and usage is episodic (a few trips/year). Sharp differentiation matters more than feature breadth; expectations should be calibrated accordingly.

**Their center of gravity**: build-your-plan-in-our-app — map-first road-trip planning, Google-Docs-style co-editing, guides/content, web+mobile. Mature and good.

**Our different center of gravity** (each maps to a documented Wanderlog weakness or structural choice):
| Axis | Wanderlog | TripFold |
|---|---|---|
| How plans get in | Manual building in-app (reviews: "requires more manual input"); email forwarding for reservations | **Import-first**: paste text / itinerary images / group-chat dumps → structured plan in minutes |
| Bookings | Stores reservations you already have | **Computes what's missing** (nights bar, derived legs) and **who's responsible** (claims) |
| Mid-trip | Planning-forward; no real-time notifications; offline maps paywalled | **Following-first**: Now strip, destination-TZ policy, offline proof, day rail built for the dock at 08:25 |
| Group contribution | Every participant needs account + app | **Suggest-mode links**: contribute from a browser, no install (v1.1 candidate) |
| Design bar | Functional, utilitarian | Magazine identity; "happy on first sight" |

**Positioning sentence vs them**: Wanderlog is where you *build* a plan; TripFold is where a plan — built anywhere — *lives and runs*.

## 3. Positioning statement (v2, post-investigation)

> **TripFold is where your trip plan lives.** Make it anywhere — ChatGPT, a blog, your notes, our editor — then TripFold makes it *runnable*: every day glanceable, every booking tracked and proven, every change instantly everyone's, on a map when it helps, in your pocket when you're standing at the dock at 08:25.

Sources: Go City trip-planning survey 2024 · Fullstory booking-frustration study · TNMT air-travel pain points · Deloitte holiday travel survey 2025 · HuffPost/SquadTrip/MonkeyTravel group-trip guides · The Points Guy / Rick Steves forum / Modern Day Adventurer mid-trip reservation failures.
