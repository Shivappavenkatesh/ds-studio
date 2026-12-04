# DS Studio

DS Studio builds brand-specific design systems for design agencies: drop in a brand,
get a reasoned, standards-checked design system written into Figma, ready for every
channel the client needs.

This repository is **Phase 0 — the core engine**. It proves the riskiest parts before
any web UI exists: the canonical model, deterministic design engines, standards
knowledge compiled into checks, and a Figma write path that is idempotent and
reversible.

```
brand inputs ─▶ Intake ─▶ Brand DNA ─▶ Foundations ─▶ Figma ops ─▶ DS Studio plugin ─▶ Figma library
                  │           │             │              │
             reconcile    synthesize    engines +      diff, batch,
             conflicts    (agent slot)  standards      inverse
```

## Quick start

Requires Node **22.18+** (TypeScript runs natively — no build step for the engine).

```bash
npm install            # dev tooling only: typescript, @types/node, esbuild
npm run verify         # typecheck + 37 tests + Acme example + playground and web app builds
npm run build:acme     # writes out/acme/*
open out/acme/preview.html
```

`build:acme` runs the full Build New flow for the fictional client in
`examples/acme/brand.json` and writes:

| File | What it is |
|---|---|
| `model.json` | The approved design system model (head version) |
| `history.json` | Every version: patch, author (`designer:`, `agent:`, `engine:`), reason |
| `report.md` | Standards report — WCAG 2.2, platform and email checks, with citations |
| `ops.json` | Figma operations for the plugin |
| `tokens.css` / `tokens.json` | Web projection (light + dark) and a DTCG-style export |
| `preview.html` | Visual review: ramps, light/dark UI sample, type per channel, findings |

## The DS Studio app (product UI)

`apps/web` is the product front end, built from the Figma screens "DS Studio — Product UI · Build new". It is wired to the Phase 0 engine:

```bash
npm run web:build          # → apps/web/dist/index.html (one self-contained file)
open apps/web/dist/index.html
```

- **Agency workspace.** Sidebar, client dashboard, and a project header with the 7-step stepper (Setup → Intake → Brand DNA → Foundations → Components → Docs → Handoff).
- **Each step runs the real pipeline.** Steps covered: channel cards, ranked intake with conflict decisions, Brand DNA with personality sliders, and the Color, Type, Space, Shape and Motion foundations with standards checks. Handoff exports the Figma ops (paste them into the plugin), CSS, tokens JSON and the report.
- **Approvals and locks.** Approvals gate the next step. Editing an approved stage reopens it and everything after it, matching the model's stage locks.
- **Sample data.** Three fictional sample clients are included; state is kept in the browser's localStorage.
- **Phase 2.** Components and Docs are placeholders for now.
- **No framework.** It is vanilla TypeScript (an HTML-string UI kit in `src/ui.ts`) with no framework; the helpers map 1:1 to React components later.

## Try it in the browser — Playground

```bash
npm run playground:build   # → apps/playground/dist/index.html (one self-contained file)
open apps/playground/dist/index.html
```

The Playground runs the same engine packages in the browser. Edit brand colors, typefaces,
personality, channels and type settings on the left; the right side re-runs the Build New
pipeline on every change and shows:

- **Gates** (Setup → Intake → Brand DNA → Foundations) — the Lumen Retail sample has a
  primary-color conflict, so intake blocks until you pick a value
- **Color** — OKLCH ramps (brand colors pinned), light/dark UI preview, semantic tokens with
  contrast and the reason for every automatic fix
- **Type** — one scale translated per channel, plus a specimen
- **Scales** — radius, spacing, control heights per channel, motion you can play
- **Standards** — every finding with its citation
- **History** — every model version with author and reason
- **Export** — copy Figma ops (paste them into the plugin), tokens.css, tokens.json, model.json

## Try it in Figma

1. `npm run plugin:build`
2. Figma desktop → **Plugins → Development → Import plugin from manifest…** → `apps/figma-plugin/manifest.json`
3. Open a scratch file, run **DS Studio**, load `out/acme/ops.json` (or paste ops copied from the
   Playground's Export tab), click **Apply & verify**.

You get four variable collections (Primitives · Color with Light/Dark · Scales · Type with
one mode per channel) and text styles per channel. Apply again and nothing changes
(idempotent). **Undo** reverts exactly what was applied.

> Figma plans limit the number of modes per collection. If your plan can't hold all
> channel modes, the plugin applies what it can and reports a warning.

## Repository layout

```
packages/
  model/       Canonical DSModel types, validators, JSON Patch + guardrails, versioned store
  engines/     Color (OKLCH ramps, contrast, ΔE), semantic tokens with auto-fix, type per channel, scales
  knowledge/   Rule schema, starter rules (WCAG 2.2 + platform + email), rule compiler, LLM extraction (offline)
  ops/         Figma op catalog + compiler (diff → ordered, idempotent batches + inverse)
  pipeline/    Build New flow with approval gates, intake reconciliation, exports
apps/
  cli/            `build` and `check` commands
  web/            DS Studio product UI (Build new flow) wired to the engine
  playground/     Browser UI for testing the engine (bundled to one HTML file with esbuild)
  figma-plugin/   The only writer to Figma (manifest, code.ts, ui.html)
examples/acme/    Example intake output
docs/             Architecture, decisions, roadmap
```

Packages import each other through Node subpath imports (`#model`, `#engines`, …) declared
in the root `package.json`, so there is no install or build step between packages.

## Guardrails that are already enforced

- **Agents propose, they never write.** All changes are JSON Patches validated against the
  schema. Agents and engines cannot touch pinned paths or stages a designer approved.
- **Engines do the math.** Ramps, contrast fixes, type scales and target sizes are
  deterministic code with tests — never LLM output.
- **Every gate is explicit.** Unresolved intake conflicts, a missing primary channel or
  standards errors stop the pipeline (`GateBlockedError`, CLI exit code 2).
- **Rules need a human.** LLM-extracted rules are forced to `proposed` and are never
  compiled until a designer approves them.
- **Figma writes are safe to retry and undo.** Every op is an upsert with a key the plugin
  remembers in the file; every compile ships an inverse.

## What is real and what is a stand-in

| Area | Phase 0 status |
|---|---|
| Model, patches, versioning, guardrails | Real |
| Color / contrast / type / scale engines | Real (web, desktop, website, iOS, Android, email adapters; iCVA and others report "adapter later") |
| Standards rules + compiler | Real; starter rules marked `reviewedBy: "seed"` need agency review |
| Intake parsing (PDF, website, screenshots) | **Stand-in:** signals are hand-written in `examples/acme/brand.json` |
| Brand DNA agent | **Stand-in:** deterministic synthesizer; Phase 1 plugs in the LLM agent at the same step |
| Rule extraction from guidelines | Real prompt + validation; needs a `ModelProvider` (Claude API, Bedrock, Vertex, or self-hosted) |
| Figma plugin | Real; tested against a mock Plugin API — test in a real file before client use |
| Components, docs, handoff | Phase 1–2 (model shapes already exist) |

See [`docs/ROADMAP.md`](docs/ROADMAP.md) for what comes next.
