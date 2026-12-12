# TripFold — Documentation Index

The registry of every design file: what it's for, and when to update it. If a file isn't listed here, it shouldn't exist; when adding a file, add its row.

## Current files

| File | Purpose | Update when… |
|---|---|---|
| [`INDEX.md`](INDEX.md) | This registry | Any doc is added/removed/renamed |
| [`decisions.md`](decisions.md) | Dated log of every product/design decision + rationale (through D37; text import date suggestions 2026-12-08) | A decision is made or reversed — one row, never edit history |
| [`roadmap.md`](roadmap.md) | **Canonical** phase plan: MVP scope (Phases 0–4), v1.1, deferrals, non-goals | Scope changes — this file wins over any phase info elsewhere |
| [`product/positioning.md`](product/positioning.md) | Thesis ("where your trip plan lives"), differentiators, sharing tiers, non-goals, market calibration | Positioning shifts or a new competitor matters |
| [`product/pain_points.md`](product/pain_points.md) | Evidence: pain map across planning/booking/following, ChatGPT-image analysis, Wanderlog deep-dive | New research or competitive findings |
| [`design/product_design.md`](design/product_design.md) | Features (tiers 1–3), data model (SQL schema), collab-readiness, tech stack, screen map | Feature behavior or schema changes |
| [`design/ui_design.md`](design/ui_design.md) | Visual system (tokens, three type voices), screen-by-screen UX spec, map rules, booking grammar, collab layer, states/accessibility | Any UI/UX behavior changes |
| [`design/ux_review.md`](design/ux_review.md) | UX review findings (A/B/C severity) + resolution mapping into the roadmap | New review rounds — append, don't rewrite |
| [`design/mockups/tripfold-ui-direction.html`](design/mockups/tripfold-ui-direction.html) | Source of the visual mockups (8 screens + rationale). **Predates D29–D32 map revision; current behavior is in the product/UI specs.** Published copy: https://claude.ai/code/artifact/460d98cc-96bb-4675-b9c1-8c9109373d7f | Mockups iterate — keep file and artifact in sync |
| [`../README.md`](../README.md) | Project one-pager for anyone landing in the repo | Status milestones |
| [`../CLAUDE.md`](../CLAUDE.md) | Working context for Claude Code sessions (doc map, conventions, current phase) | Phase transitions or convention changes |
| [`qa/manual_testing.md`](qa/manual_testing.md) | Human-testing checklist — mobile, real input, feel | A feature lands that a person must judge |
| [`qa/automated_testing.md`](qa/automated_testing.md) | What the test suites cover, how to run them, and what is still uncovered | Tests are added, or coverage gaps close |
| [`engineering/coverage_rules.md`](engineering/coverage_rules.md) | Implemented stay-night derivation, fixed reservation dates, overrides and access rules | Coverage behavior changes |
| [`engineering/import_pipeline.md`](engineering/import_pipeline.md) | Local and model-backed text previews, Ideas fallback, setup, and confirmation contract | Import behavior changes |

## Planned files (created when their phase starts — add rows here as they land)

| File | Arrives in | Purpose |
|---|---|---|
| `engineering/architecture.md` | Phase 0 | Concrete app structure: Expo Router layout, Supabase config, env/secrets, edge functions |
| `engineering/design_tokens.md` (or `src/theme/`) | Phase 0 | Tokens from ui_design §2 encoded for React Native |

## House rules

- One topic, one home; other files link rather than restate. Where duplication is unavoidable, `roadmap.md` wins on scope, `positioning.md` on messaging, `product_design.md` on behavior/schema.
- Decisions go in `decisions.md` as appended rows; docs describe the *current* state, the log preserves the path.
- The old repo (`C:\Projects\TripFold-old`) is reference-only: parsers (Phase 8) and nothing else. Its CLAUDE.md and docs are superseded.
