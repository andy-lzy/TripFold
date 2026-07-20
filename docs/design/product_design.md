# TripFold — Product & Technical Design

**Status**: Design complete — Phase 0 (scaffolding) is next
**Date**: 2026-07-19
**Supersedes**: all v1 "email-first" docs (now archived in `C:\Projects\TripFold-old\docs\`)
**Siblings**: [`../product/positioning.md`](../product/positioning.md) (thesis & competitive) · [`../roadmap.md`](../roadmap.md) (phases & MVP scope) · [`ui_design.md`](ui_design.md) (visual/UX spec) · [`../decisions.md`](../decisions.md) (decision log)

---

## 1. The Pivot

### v1 thesis (retired)
> "Connect your email and your trips organize themselves."
> Email parsing was the product; trips were a *byproduct* of detected bookings. The old data model literally required a booking for a trip to exist.

### v2 thesis (refined after pain-point investigation — see `pain_points.md`)
> **"TripFold is where your trip plan lives."**
> Make the plan anywhere — ChatGPT (text *or* its generated itinerary images), a blog, your notes, our editor — then TripFold makes it *runnable*: every day glanceable, every booking tracked and proven, every change instantly everyone's. We deliberately do not compete with AI on plan *generation*; we own **import → track → follow → share**.
> Named non-goals: price shopping/OTA features; flight-status alerting (for now); full expense splitting (for now).

### What this inverts

| | v1 (email-first) | v2 (planning-first) |
|---|---|---|
| Primary object | Booking (extracted from email) | Trip → Days → Itinerary items |
| Trip creation | Automatic (detection algorithm) | Manual, instant, zero-friction |
| Email integration | The core pipeline | An optional import source (later phase) |
| User posture | Passive (watch bookings appear) | Active (plan, arrange, tweak) |
| Competitive neighbor | TripIt | Wanderlog |
| Codebase | Existing repo | **Fresh codebase** (decided); old repo kept as reference, parsers ported later |

---

## 2. Target Users & Core Use Cases

1. **The trip organizer** — the person in a friend group / family / couple who actually makes the plan. Plans on their phone (sometimes laptop), wants everything in one place instead of Notes app + screenshots + spreadssheet.
2. **The companion traveler** (v1: views a shared link; v2+: co-edits) — wants to see "what are we doing tomorrow?" without asking.
3. **The ChatGPT planner** — already asks an AI chatbot for an itinerary, ends up with a wall of text. Pastes it into TripFold and gets a structured, editable, day-by-day plan.

Core jobs-to-be-done:
- "Let me sketch my Japan trip's 9 days before I book anything."
- "Show me tomorrow's plan at a glance while I'm standing in a metro station."
- "I have a wall of text (my notes / a ChatGPT answer / a blog itinerary) — turn it into a real plan."
- "Where is everything today, on a map, in order?"
- (later) "Reorder these 6 places into something that's actually walkable with real travel times."
- (later) "My flight confirmation is in Gmail — pull it in."

---

## 3. Feature Design

### Tier 1 — Core (MVP is useless without these)

#### 3.1 Trips
- Create a trip in one screen: name, destination(s) (free text + optional geocoded place), start/end dates (dates can be fuzzy/TBD — planning often starts before dates are fixed).
- Trip list: cards grouped **Upcoming / Ongoing / Past**, with cover image (auto from destination, user-overridable), date range, day count, destination.
- Trip status is *derived* from dates, never manually managed.
- A trip with zero content is valid. (Direct reversal of v1's "trip must have a booking" rule.)

#### 3.2 Day-by-day itinerary builder
- A trip contains **days** (Day 1…N, each pinned to a calendar date once dates are set; days survive date shifts — re-dating a trip slides the dates, keeps the structure).
- Each day contains ordered **itinerary items**. Item types:
  - `place` (sight/attraction), `food` (restaurant/café), `activity` (tour, show, hike), `lodging` (check-in/out), `flight`, `transport` (train/car/ferry), `note` (free text, e.g. "buy JR pass today").
- Every item has: title, optional description, optional start/end time, optional location (free text; geocoded when picked from autocomplete), optional links, optional cost, and for booking-like types an optional confirmation block (confirmation #, provider) — this is where email import will land later.
- **Time slots are optional.** Many planners just want an ordered list ("morning: Senso-ji, then lunch in Asakusa"); forcing times kills the sketching flow. Items without times render as an ordered list; items with times render on a loose timeline.
- Drag to reorder within a day; move items between days; an **"Ideas" bucket** per trip holds unscheduled items (things you want to do but haven't placed on a day).

#### 3.3 Views
- **Trip overview**: vertical timeline of all days, each day a collapsible card showing its items — the "show someone the whole plan in one scroll" view.
- **Day view**: single day, full detail, edit-in-place — the "what are we doing today" view. Today's day is one tap from the trip card while the trip is ongoing.
- **Map view** (per day, and whole trip): pins for geocoded items, numbered in visit order, polyline connecting them. Read-only in MVP.

### Tier 2 — AI features (the differentiators)

Priority order changed based on discussion: **paste-to-plan ships first**, the route optimizer ships later. Rationale: paste-to-plan is one cheap LLM call with no maps dependency and directly serves the "I drop in a long text of detailed plans" use case; the optimizer needs a paid maps stack and careful UX.

#### 3.4 Import-to-plan (v1, flagship AI feature — multimodal)
- User pastes any free text — their own notes, a ChatGPT-generated itinerary, a travel-blog excerpt — **or an itinerary image/screenshot** (e.g. a ChatGPT-generated long itinerary picture; vision-capable model, same schema) into "Import plan".
- An LLM call with **structured output** (JSON schema = our Trip/Days/Items model) converts it into a draft itinerary.
- User sees a **preview diff** ("9 days, 34 items — Day 1: arrive HND, check in Shinjuku…"), can edit, then confirms. Nothing is written without confirmation.
- Also works *inside* an existing trip: paste text for one day, or append days.
- Model: a small/cheap model (Claude Haiku-class or equivalent) is fully capable of this extraction task. Cost: a long paste is ~3–6K tokens ≈ **well under $0.01 per import**. This is the answer to "can LLM APIs do what ChatGPT does": yes — ChatGPT-the-product and the APIs are the same models; anything ChatGPT can write, the API can write, and for *parsing/structuring* we don't even need a frontier model.
- ~~Follow-on: "Generate a draft" from a prompt~~ — **de-prioritized** after the pain-point investigation: ChatGPT does plan *generation* better in a conversation; our positioning is import → track → follow → share, not generation (see `../product/positioning.md`).

#### 3.5 Day optimizer (v2, after MVP)
- Input: a day's places. Output: suggested visit order + time slots + travel legs between items, respecting opening hours and meal times; warns when a day is overpacked.
- This is ~70% a **maps problem** (travel-time matrix + route ordering + opening-hours constraints), ~30% LLM (interpreting preferences like "slow mornings", explaining the plan). Deterministic core = trustworthy results; LLM layer = feels smart.
- Requires: Places API (details incl. opening hours) + travel-time matrix (Google Routes/Distance Matrix, or Mapbox). This is the one feature with real per-use API cost, hence deferred; the data model carries `place_id`/coords from day one so it slots in without migration.

#### 3.6 Trip assistant (later, exploratory)
- Chat-with-your-trip ("swap day 2 and 3", "find a dinner spot near the hotel"). Only after 3.4/3.5 prove out.

### Tier 3 — Supporting features

#### 3.7 Sharing → collaboration (progressive)
- **v1**: read-only share link (tokenized URL, no account needed to view). Covers "let my girlfriend/friends see the plan."
- **v2**: invite members as editors; realtime co-editing. See §5 — the architecture is collab-ready from day one, so this is an additive feature, not a migration.

#### 3.8 Email import (later — salvages v1 work)
- "Import from Gmail" scans for confirmations and proposes flight/lodging items into the matching trip (user confirms; user picks the trip if ambiguous — no more silent trip *detection*).
- Ports the existing parsing code from the old repo as a bounded feature. Explicitly **not** in the first releases.

#### 3.9 Not in scope for now
Budget splitting, packing lists, offline write support, expense tracking, social/public trip discovery. Revisit after MVP traction.

---

## 4. Data Model

Postgres (Supabase). Server is the source of truth; client caches for offline *reading*.

```sql
-- Supabase auth.users is the identity table

CREATE TABLE trips (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name          TEXT NOT NULL,
  destination   TEXT,                  -- display string, e.g. "Japan — Tokyo & Kyoto"
  start_date    DATE,                  -- nullable: dates can be TBD while sketching
  end_date      DATE,
  cover_url     TEXT,
  created_by    UUID NOT NULL REFERENCES auth.users(id),
  created_at    TIMESTAMPTZ DEFAULT now(),
  updated_at    TIMESTAMPTZ DEFAULT now()
);

-- Membership from day one, even though v1 always has exactly one row (the owner).
CREATE TABLE trip_members (
  trip_id       UUID NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  user_id       UUID NOT NULL REFERENCES auth.users(id),
  role          TEXT NOT NULL CHECK (role IN ('owner','editor','viewer')),
  created_at    TIMESTAMPTZ DEFAULT now(),
  PRIMARY KEY (trip_id, user_id)
);

CREATE TABLE trip_days (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id       UUID NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  day_number    INT NOT NULL,          -- 1..N, stable identity of the day
  date          DATE,                  -- derived from trip start_date + day_number; shifts with re-dating
  title         TEXT,                  -- optional, e.g. "Kyoto day trip"
  notes         TEXT,
  UNIQUE (trip_id, day_number)
);

CREATE TABLE itinerary_items (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id       UUID NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  day_id        UUID REFERENCES trip_days(id) ON DELETE SET NULL,  -- NULL = "Ideas" bucket
  type          TEXT NOT NULL CHECK (type IN
                  ('place','food','activity','lodging','flight','transport','car_rental','note')),
  booking_state TEXT NOT NULL DEFAULT 'n/a'
                  CHECK (booking_state IN ('n/a','needed','optional','skipped','booked','confirmed')),
  claimed_by    UUID REFERENCES auth.users(id),  -- collab: "Mika is booking this"; NULL on solo trips

  end_day_id    UUID REFERENCES trip_days(id) ON DELETE SET NULL,  -- span types (lodging, car_rental): checkout/drop-off day
  end_location_text TEXT,                                          -- car_rental: drop-off place; flights/trains: arrival
  end_lat       DOUBLE PRECISION,
  end_lng       DOUBLE PRECISION,
  title         TEXT NOT NULL,
  description   TEXT,
  start_time    TIME,                  -- optional; ordering does not depend on it
  end_time      TIME,
  order_key     TEXT NOT NULL,         -- fractional index (e.g. "a0","a0V") for conflict-free reorder
  location_text TEXT,                  -- free-text location as typed
  place_id      TEXT,                  -- provider place id when picked from autocomplete
  lat           DOUBLE PRECISION,
  lng           DOUBLE PRECISION,
  links         JSONB DEFAULT '[]',
  cost_amount   NUMERIC,
  cost_currency TEXT,
  booking       JSONB,                 -- {confirmation, provider, ...} for flight/lodging/etc.
  source        TEXT NOT NULL DEFAULT 'manual'
                  CHECK (source IN ('manual','paste_import','ai_generated','email_import')),
  created_by    UUID NOT NULL REFERENCES auth.users(id),
  created_at    TIMESTAMPTZ DEFAULT now(),
  updated_at    TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE share_links (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id       UUID NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  token         TEXT UNIQUE NOT NULL,
  revoked_at    TIMESTAMPTZ,
  created_at    TIMESTAMPTZ DEFAULT now()
);
```

Notes:
- **Plan-first bookings**: booking-like items (flight/lodging/transport/car_rental/ticketed event) can exist as *placeholders* — sketched in the plan with `booking_state = 'needed'` and no confirmation. The Bookings tab derives a checklist from these plus computed gaps (trip nights not covered by any lodging span; chapter transitions with no transport item). `optional`/`skipped` states let users dismiss legitimate choices (e.g. "car for the day trip") without nagging. See `ui_design.md` §3.5.
- **Span types** (lodging, car_rental) use `day_id` → `end_day_id` and may carry a second endpoint (`end_location_*`, used by car rentals with different drop-off, and by flights/trains for the arrival side).
- **Row-per-item, never a JSON blob per day.** This is what makes future realtime co-editing trivial (two people editing different items touch different rows — no merge logic).
- **`order_key` fractional indexing** lets any client insert/reorder without renumbering siblings — conflict-free by construction.
- **Row Level Security** policies check `trip_members`, not `trips.created_by`, from day one.
- `source` on items keeps AI/import provenance visible ("added by paste import") — useful for trust and debugging.

---

## 5. Collaboration-Readiness: the four decisions

Answer to "how hard is switching from solo to collaborative, any roadblockers?" — the retrofit is only painful if v1 bakes in solo assumptions. Four decisions, all cheap now, expensive later:

1. **Membership, not ownership.** Every access check goes through `trip_members` (v1: single owner row) instead of `trips.user_id = me`. Retrofitting this later means touching every query, API route, and RLS policy — the single biggest solo→collab migration cost, eliminated for the price of one join table.
2. **Items as rows with fractional ordering, not documents.** Itineraries are lists of small independent records, so "collaborative editing" never needs CRDTs/OT like a text editor would. Last-write-wins per item + realtime row subscriptions is genuinely sufficient for this domain.
3. **Server as source of truth, accounts from day one.** The one true roadblocker would have been going local-first/anonymous in v1 — retrofitting sync onto a local-first app is a rewrite. We use Supabase auth + Postgres from the start; offline is a read cache, not a peer.
4. **Realtime-capable backend.** Supabase Realtime already broadcasts Postgres row changes; v1 simply doesn't subscribe. v2 turns it on.

With these in place, "go collaborative" = build invite flow + role UI + subscribe to realtime channels + presence niceties. That's a normal feature sprint, not an architecture migration. **No roadblockers remain.**

The *visual* side of collaboration is likewise pre-designed — ambient presence, whispered attribution, claimable checklist needs, undo-toast conflict handling — see `ui_design.md` §5b and mockup screen 08. Components ship with the collaboration slots empty on solo trips.

---

## 6. Tech Stack (audited 2026-07-19 against phases 0–9; revisions R1/R2 below)

### Platform strategy: universal app ("web for planning, phone for tracking")
One Expo codebase, three targets — **iOS, Android, web** — via Expo Router. The web target is enabled from Phase 0 (near-free); MVP ships mobile-first; a **responsive two-pane planning layout** for wide screens (day list left, detail right) is an explicit v1.1 deliverable. Web presence is mandatory in MVP anyway: share links open in browsers (a public web route rendering the read-only trip). A separate Next.js web app is deliberately *not* built — revisit only if usage shows heavy desktop planning that react-native-web can't serve.

| Layer | Choice | Notes |
|---|---|---|
| App | **Expo (React Native) + TypeScript**, Expo Router, **dev builds / prebuild from day one** (R2) | Not Expo Go: MapLibre and the v1.1 share extension need native modules. Universal targets: iOS / Android / web. |
| Server state | TanStack Query | Cache-first reads = free offline viewing. |
| Local/UI state | Zustand | Lighter than the v1 four-context setup. |
| Backend | **Supabase** (Postgres, Auth, RLS, Realtime, Storage, **pg_cron**) | App talks to Supabase directly under RLS (membership-based). pg_cron drives v1.1 scheduled notifications. |
| Server-side logic | Supabase Edge Functions | LLM calls (key secrecy), share-link token resolution, later email import + optimizer. Import pipeline must **slice tall itinerary images into tiles** before the vision call (long screenshots exceed model image limits). |
| LLM | Claude API, Haiku-class, structured outputs; **vision-capable for image import** | Import-to-plan text + images. Frontier model not needed for extraction. |
| Maps | **MapLibre** (native module on iOS/Android, maplibre-gl on web) + free vector tiles (R1) | One choice serves everything designed: custom style JSON = the dark night-map route screen; offline tile caching = mid-trip; works on the web target. Replaces "Expo maps" from the original draft, which fails all three. |
| Geocoding (MVP) | Free tier (Nominatim/Photon or Mapbox free) | Autocomplete + pins only; validate quality in Phase 4 (open question #3). |
| Routing/Places (Phase 7) | Google Places + Routes/Distance Matrix, or Mapbox equivalents | The real cost center; deferred; schema ready (`place_id`, lat/lng). |
| Utility libs | `fractional-indexing` (order keys) · `tz-lookup` + date-fns-tz (TZ policy) · `react-native-view-shot` (image export: client-side capture of styled views — same components as the app, perfect fidelity, zero server cost) · reanimated + gesture-handler (drag) | Drag-reorder on the web target is a known react-native-web weak spot — the "Move to day…" menu (already required for accessibility) is the web fallback. |

**Cost posture (MVP):** Supabase free tier + Expo free + LLM at <$0.01/import + free-tier geocoding + free map tiles ⇒ effectively ~$0/month until real usage. First real costs arrive with Phase 7's routing APIs — by design, after the core proves out.

---

## 7. Screen Map (MVP)

```
Auth (Supabase magic link / OAuth)
└─ Trip List  ──────────────  [+ New Trip]
   └─ Trip Home
      ├─ Overview tab   — all days, collapsible, one-scroll plan
      ├─ Day view       — swipeable Day 1…N; ordered items; drag to reorder;
      │                    [+ Add item] · [Paste plan into this day]
      ├─ Map tab        — pins in visit order (day filter)
      ├─ Ideas bucket   — unscheduled items, drag onto days
      └─ Trip settings  — dates, cover, share link, delete
   └─ Import plan (modal) — paste text → LLM draft → preview → confirm
```

Design language: see [`ui_design.md`](ui_design.md) — "a travel magazine with a flight deck inside" (the v1 style guide in the old repo is superseded).

---

## 8. Build Phases

Moved to [`../roadmap.md`](../roadmap.md) — the canonical phase plan, MVP scope, and deferral map. Summary: MVP = Phases 0–4 (itinerary core with buckets, booking coverage dashboard, multimodal import-to-plan, map lite, share links); v1.1 = share extension, notifications, image export, collab-lite; then collaboration → maps full + optimizer → email import.

---

## 9. Open Questions (parked, non-blocking)

1. **Naming** — keep "TripFold"? The fold metaphor arguably fits the new day-by-day concept even better.
2. **Fuzzy dates UX** — how "date-less" can a sketched trip be (e.g. "sometime in October, ~7 days") before it hurts the UI?
3. **Geocoding provider** — validate free-tier autocomplete quality (Nominatim/Photon vs Mapbox free) during Phase 3.
4. ~~Old repo disposition~~ — resolved: v2 lives in the fresh `C:\Projects\TripFold` repo; v1 archived at `C:\Projects\TripFold-old`.
