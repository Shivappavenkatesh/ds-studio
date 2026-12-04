# Architecture (Phase 0)

This maps the code to the end-to-end architecture board ("Build new — end-to-end
architecture" in the DS Product Figma page).

## The golden rule

| Actor | Does | Where |
|---|---|---|
| Agents | Propose patches to the model — never write to Figma | `packages/pipeline/src/build.ts` (`agent:dna-synth` slot), `packages/knowledge/src/extract.ts` |
| Engines | Validate and compute — the LLM never does math | `packages/engines` |
| Designers | Approve every stage | `ModelStore.approve()`, gates in `buildNew()` |
| The bridge | Syncs the approved model into Figma — idempotent, reversible | `packages/ops`, `apps/figma-plugin` |

## The model

`packages/model/src/types.ts` defines `DSModel`, one JSON document per project:

- `project` — channels (one primary), locales, brands, stage
- `brand` — sources (ranked), signals, conflicts, Brand DNA
- `tokens` — primitives (OKLCH ramps, pinned brand colors) and semantic tokens (light/dark)
- `type` — one token set, translated per channel (`perChannel`)
- `scales` — space, radius, control heights per channel, motion — each with a DNA rationale
- `components` — specs per component: tier, group, per-channel variant kind (shared · native · material · bulletproof · table-safe), sizes, token bindings, adaptations. Docs are a projection of the model, never stored
- `decisions`, `approvals` — governance

Dimensions decided on day one: **channel × mode × locale × brand**.

Every change is a `PatchEnvelope { ops, author, reason, dnaRef? }`. `checkPatchAllowed`
enforces the schema, pinned paths and approved-stage locks; `ModelStore` records each
commit as a version with a parent (branch-ready).

## Engines

- **color.ts** — sRGB ⇄ OKLab/OKLCH, gamut mapping, WCAG contrast, ΔE, 11-step ramps with
  the brand color pinned on the step closest to its lightness.
- **semantic.ts** — roles (text, surface, border, action, on-action, focus, feedback) for
  light and dark; walks a ramp until each pair meets its WCAG target and records why.
- **type.ts** — modular scale → web rem, iOS Dynamic Type styles, Android sp, website
  display ratio, email px with safe fonts. Unsupported channels are reported, not guessed.
- **scales.ts** — radius, rhythm and motion from personality; control heights per channel.

## Knowledge compiler

```
guideline section ─▶ LLM proposes rules (offline) ─▶ validate ─▶ designer approves ─▶ compile ─▶ checks
```

Rules are data (`packages/knowledge/src/starter-rules.ts`) with paraphrased titles, numbers and
citations. `compileRule` turns each rule kind into a check; `runRules` produces a report.

## Figma write path

`desiredOps(model)` describes the whole library; `compileOps(prev, next)` diffs two
versions into ordered batches (collections → primitives → semantic/scales/type →
text styles → removals) with deterministic keys, plus inverse batches. The plugin applies
ops with upsert semantics, checkpoints applied keys in the file after every batch, verifies
by re-reading the file, and can undo.

## Where Phase 1 plugs in

| Phase 1 piece | Plugs into |
|---|---|
| Intake parsers (PDF, website capture, screenshots) | produce `BrandSignal[]` for `buildNew` |
| Brand DNA agent (LLM) | replaces `synthesizeDNA`; output is a patch validated by `checkPatchAllowed` |
| Web app + API | wraps `ModelStore`, gates become UI approvals |
| Workflow engine | each stage of `buildNew` becomes a durable step; gates become signals |
| Postgres | `ModelStore` persistence (snapshots + patch log) |
| Plugin pairing | replace file loading in `ui.html` with an authenticated WebSocket |
