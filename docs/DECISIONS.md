# Decisions

Short architecture decision records. Newest last.

## 001 — TypeScript everywhere, zero runtime dependencies in Phase 0
The Figma plugin and web app must be TypeScript; sharing one model schema across plugin,
engines and (later) the web app removes a whole class of drift bugs. Node 22.18+ runs `.ts`
directly (type stripping), so Phase 0 has no build step and no runtime packages. Code uses
erasable syntax only (no enums, namespaces or parameter properties).

## 002 — Packages linked with Node subpath imports
`#model`, `#engines`, `#knowledge`, `#ops`, `#pipeline` are declared in the root
`package.json` `imports`. No workspace install is needed. When the repo becomes a pnpm /
Turborepo workspace in Phase 1, the same names become package names.

## 003 — One versioned model, changes as JSON Patch
Every output (Figma, CSS, docs, reports) is a projection of `DSModel`. Changes are RFC 6902
patches with an author and a reason, which gives history, review, undo and later
branch/merge for large teams without a data migration.

## 004 — Guardrails live in the model layer, not in prompts
Pinned paths and approved-stage locks are enforced by `checkPatchAllowed`, so no agent,
prompt or bug can bypass them.

## 005 — OKLCH for color, WCAG 2.x ratios for compliance
Ramps are generated in OKLCH for perceptual evenness. Compliance uses WCAG 2.x contrast
ratios because they are the legal and contractual standard today; APCA can be added as an
advisory rule kind.

## 006 — Figma writes through the plugin with upsert ops
The plugin is the only writer. "ensure" operations make re-runs safe; keys recorded in the
file make retries cheap; inverse batches make undo exact. Server-side writes can be added
later if Figma's REST API allows it for the operations we need.

## 007 — LLM is used at build time for knowledge, not for math
Rule extraction from guidelines runs offline and always produces `proposed` rules that a
designer approves. Runtime checks are compiled code.

## 008 — Eight doc pages per component instead of five
The scope listed five pages (Usage, Style, Handoff, Accessibility, Evidence). Each component now
has eight: Overview, Anatomy, Style, Tokens, Usage, Accessibility, Handoff, Evidence. Anatomy and
Tokens are separate because designers and developers each look for them first. Style shows only
pictures. Token names, values, modes and origins live on Tokens alone instead of being spread over
Style, Handoff and Evidence. The Stable checklist still counts only the four pages people write
(Usage, Accessibility, Handoff, Evidence). The other four are drawn whole from the spec and tokens.
