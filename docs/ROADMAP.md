# Roadmap

## Phase 0 — core engine (this repo) ✅
- [x] Canonical model with channel × mode × locale × brand dimensions
- [x] JSON Patch, guardrails (pins, approved-stage locks), versioned store
- [x] Color, semantic, type (6 channel adapters) and scale engines
- [x] Knowledge compiler: rule schema, 13 starter rules with citations, extraction + review
- [x] Figma op compiler (diff, ordering, idempotent keys, inverse) and plugin (apply, verify, undo)
- [x] Build New pipeline with approval gates, CLI, exports, 37 tests

## Next: finish Phase 0 with real inputs
- [ ] Run 3–5 real agency brand books through the pipeline; record where engines or DNA miss
- [ ] Test the plugin in real Figma files (plan mode limits, large files, missing fonts)
- [ ] Designer review of the starter rules (replace `reviewedBy: "seed"`)
- [ ] Benchmark set: brand inputs + expert-approved outputs, scored in CI

## Phase 1 — MVP: Build New for web (~3 months)
- [ ] Intake parsers: PDF (pages, images), website capture (Playwright), logo, screenshots
- [ ] Brand DNA agent behind a `ModelProvider` gateway (Claude API first, swappable)
- [ ] Web app (Next.js): Setup with channels, Intake, Brand DNA, Foundations (6 tabs)
- [ ] API + Postgres persistence for `ModelStore`; workflow engine for stages and gates
- [ ] Plugin pairing over WebSocket; per-file op queue
- [ ] Space / Shape / Elevation / Motion tabs; foundations doc export

## Phase 2 — Components
- [ ] Golden component + evaluator loop; tiered builds; batch review
- [ ] Reference pattern library (3–4 open-source systems) and the Expert review lenses
- [ ] Docs writer, white-label docs site, client report, handoff

## Later
Adoption analytics · Uplift (gap analysis) · Email, iCVA, native and hybrid mobile adapters ·
Origination (modular content) · Migration · Localization (scripts, RTL, expansion) ·
branches/merge for large teams · cell-based scaling.
