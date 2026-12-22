# Gap analysis: product scope vs. the app

Compared on 22 Dec 2026 against *DS Studio: product scope*. Status values:
- **Done**: fixed or already there.
- **Partly done**: some of the requirement is met; the rest is listed in the row.
- **Open**: still to do; the Phase column says when.

## Phase 1: Honest base (this change)

| Scope requirement | Before | Now | Status |
|---|---|---|---|
| No screen shows a check that didn't run | The pilot showed "ISI words changed: 0" and "Hard-coded values N → 0", but neither was measured. Every deliverable was marked "Ready". Anyone could approve every item with "Approve all (demo)". | The pilot shows only what the capture measured, and labels its checklist "Confirmed by people". Each deliverable is marked Ready only if it is: tokens that fail their checks are blocked. Bulk approval works only on sample data. | Done |
| Real previews drawn from the spec with real tokens | Previews used typed-in greys and realistic claims ("52% reduction", "Median PFS 11.2 mo", "WARNING: Serious infections"). | Previews use the role colors the tokens export (`paletteOf`) and obvious placeholders. A test checks both. | Done |
| One system record | Previews, checks and tokens each used their own colors. | Previews, proof checks and tokens share one palette and one set of theme values. Button, Hero and ISI each have one spec (`specs.ts`): choices, content fields, slots, flexibility, states, sizes, keyboard and component tokens. The tokens file, the previews, the proof checks and all five doc pages read from it. | Done for the three proof components; the other 22 follow in phase 4 |
| Evidence: Need, Precedent, Standard, Proof | Not modelled | Shown on every component: <br>• **Need** comes from capture pages, or from a page the team added.<br>• **Precedent** is recorded by people: 3 systems from a fixed list; for pharma, 1 source, and the client's approved pages count.<br>• **Standard** lists the WCAG 2.2 criteria and the ARIA pattern; pharma components also need the client's regulatory rule.<br>• **Proof** is the contrast and target-size checks the app ran in every brand, with their numbers. Keyboard, screen reader, long content and the visual check are listed as **not run**. | Done |
| Status labels: Draft, Candidate, Stable, User-tested | Only the review states: Draft, Under review, Approved, Changes requested | Lifecycle is worked out from the evidence. Stable needs all four types of evidence and an approval. User-tested is given only when a research link is attached. The review states stay as the approval workflow. | Done |
| Origin label on every value: Found, Inferred or Default | None | Labels appear on color ramps, the type scale, the heading font, spacing, layouts, motion and brand themes, and on every token in `tokens.json`. | Done |
| Capture review before Consolidate | Only keep/merge decisions on rare groups | New review on the Discover screen:<br>• Each group has a confidence level.<br>• "Confirm all clear matches" skips safety components, which are always checked one by one.<br>• Reviewers can confirm, rename, exclude, or add a missed component with its page.<br>• **Split**: tick the variants of a group that are a different component and name it. It becomes its own group and component (with its own token), never offered for merging back; both groups need deciding again; a split can be undone until the capture is approved.<br>• Merging happens at Consolidate.<br>• Approval records a name and date and locks the capture; Consolidate is blocked until then. | Done |
| Written permission before capture, naming HCP-gated sites | None | Intake records who gave permission and when, and which HCP sites it names. A real capture won't start until it covers every HCP-gated site. | Done |
| Component-level capture: crop, data, states and sizes, source | Captures colors, sizes and a page thumbnail per element group | `apps/capture` photographs the first instance of each variant (budget `--components`, default 40): cropped picture, its place on the page outlined, hover, keyboard focus and open states where they apply, and a 375-wide mobile view. It records accessible name, HTML outline and styles. The component page shows all of it with the capture date and every page it was found on; a state that applies but has no picture shows as Not captured.<br>• **Sizes** are pictured side by side on the component page, smallest first.<br>• **Dialogs** closed on the page are opened with the button that opens them (never a link), photographed, and closed again.<br>• **Dropdowns** are pictured open: a custom list with its popup; a native select as a list of its options, labelled as such because the browser draws the real menu where a screenshot can't see it. | Done |
| Projects saved on a server | Browser localStorage only | `web:serve` saves the workspace to `~/.ds-studio/projects.json` (or `DS_STUDIO_DATA`). Browser and server copies merge by project. Only DS Studio itself can read the file (same origin, loopback host, no CORS). | Partly done: single machine, single user. A hosted multi-user server with accounts is still to do |
| Original token names | Already DS Studio's own names | Unchanged | Done |

## Foundations and tokens

| Scope requirement | Now | Status |
|---|---|---|
| DTCG format, stable 2025.10 | Rewritten: colors are `{colorSpace, components, hex}`, and dimensions and durations are `{value, unit}`. Dotted names (`heading.1`, `button.filled`) are fixed. | Done |
| Three levels; components never use base values | `base`, `role` and `component`. Component radii point at `role.radius.*`, and a check enforces it. | Done |
| Modes never in token names | A token holds its default value; its values per brand and per layout sit in `$extensions["com.ds-studio"].modes`. | Done for the exported file. Figma still names brand primitives `brand/<id>/…` (the Figma brand ramps, Phase 5) |
| Audience mode (HCP or patient) | A third mode axis next to brand and layout. Patient pages get body and small text one step up (body 14/22 becomes 16/26) and more room between blocks (stack md, lg and xl one space step up). The values sit in each token's modes, never in its name, and `tokenChecks` fails a token with an audience value missing. The Typography and Spacing pages show HCP and patient side by side. | Done |
| Each token records name, purpose, CSS name, value per mode, origin | Yes, all checked | Done |
| The build fails on an unset mode, a duplicate name, or leftover values for a removed brand | `tokenChecks` runs 7 checks: those three, plus valid names, references that resolve, recorded purpose, and the level rule. Any error blocks the tokens deliverable. | Done |
| Eight foundations, each with a live page in the app | All eight have a page and a review item: Color, Typography, Spacing, Layout, Shape, Elevation, Motion, Icons and content. Each page shows its must-pass check, usage rules and tokens, with values in two brands where a brand changes them (`foundations.ts`). | Done |
| Each foundation's must-pass rule | Checked on the real values, per brand: color contrast and brand-vs-status difference (also with simulated red-green color blindness), one type scale and the brand font, spacing roles on the scale, component radii from a role, a stated use per elevation level, a reduced-motion behavior on every transition (now in the tokens), and named icon-only controls from the capture. A foundation that fails can't be sent for approval or approved. | Done. Found on the samples: Acme's Calibrin orange is too close to the warning color; Kestrel's secondary text is 4.48:1 and its green is too close to success; Lumen's and Kestrel's Study design spilled over at 320px (fixed: it now wraps) |
| Color "must pass" rules | Proof checks cover the color pairs each component uses; the Color foundation checks text, control and focus pairs and brand-vs-status difference in every brand. | Done |
| Every component works from 320px | The Layout page draws every component in a 320px frame and measures, in the browser, which spill over; the result is kept with the project. Until the page is opened the check says Not run. | Done for the app's drawings of each component; real components are checked again in phase 3 |
| Designer accepts at least 80% of values without edits (phase 2 gate) | Measured: every base and role value is compared with what the app proposed, and any value a designer changed (in the app or in Figma) counts as an edit. The System overview's Foundations gate card shows the four gate rows (token checks, every foundation passes, every foundation approved, at least 80% unedited) and the unedited count per foundation. A failing value can be fixed on its foundation page, with a suggested value that passes or a typed one; the item then goes back to review. | Done. The 80% counts only once a designer has approved all eight foundations |

## Components and documentation (Phases 3–4)

| Scope requirement | Status |
|---|---|
| 25 components (17 core, 8 pharma) | **Open (Phase 4)**:<br>• Capture now recognises Hero (the opening band with the page's h1). It doesn't recognise Icon Button, Link, Alert or Footnote.<br>• Radio, Search, Safety Callout, Exit-Site Notice and Data Callout exist as roles, not their own components.<br>• Efficacy chart and Study design should go to the backlog with page counts. |
| Stable checklist: every state, a keyboard spec, long content | **Done for Button, Hero and ISI**: all nine items, shown on each component. The app checks states, tokens only, keyboard spec, contrast and touch size, and draws each one at 320px in every brand with its longest content, optional content left out, and text at 200%, measured in the browser (a result counts only for the values it ran on). People record the visual check, the written pages and approval. Found on the samples: the Hero spilled at 200% text (fixed: long words break), and Kestrel's hero eyebrow is 4.07:1 (its muted gray) |
| Flexibility levels: Locked, Choose, Fill, Extend; slots with approved content | **Done for the proof components**: each spec lists what is locked, the choices, the slots with their approved content, and what an exception looks like. Found roles become choice options (filled, outline and text buttons are Button with Emphasis = Primary, Secondary, Tertiary) |
| Five doc pages per component: Usage, Style, Handoff, Accessibility, Evidence | **Done for the proof components**: the app fills every fact from the spec and tokens (examples, every brand at three widths, states, sizes, token values, props, content fields, slots, behavior, changelog, contrast results, keyboard table, need, precedent, standards, origin labels). People write when to use it, do and don't, notes for developers, screen reader notes and why this design was chosen |
| Ready-for-code record: permanent ID, props, content fields, slots | **Done for the proof components**: permanent ID (`ds.button`), props, content fields with required and maximum length, slots, what authors can't change and CSS token names, mapped to Drupal and AEM on the Handoff page, with the record as JSON |
| An approver who didn't build the component | **Done for the proof components**: who built it is recorded; its builder can't approve it, and approval waits until every other checklist item is done. ISI also needs the client's MLR reviewer, who can't be the builder. Approvals record who and when |
| Phase 3 gate: an outside designer builds a page from the docs, a developer finds no gaps | **Done (measured)**: the Components page shows the gate. Both reviews are recorded by name and can't come from a builder; any gap the developer lists fails the gate |

## Release readiness and pilot (Phase 6)

| Scope requirement | Status |
|---|---|
| Ready / Ready with known gaps / Not ready, with reasons | **Open**: the app has M0–M3 maturity, not this result |
| Rebuild 10 pages (5 most visited, 3 with safety content, 2 unusual) | **Open**: the pilot rebuilds 1 page |
| A failed safety check always means Not ready | **Open** |

## Decisions for you

1. **Email.** The scope puts "page building, email, mobile apps and migration" out of scope, but the app already supports an email channel. Keep it, or hide it behind a flag?
2. **Industries.** The app still offers Medical devices, Consumer health and Other, and one sample client (Kestrel Labs) is a device maker. Limit the choice to pharma and life sciences?
3. **Uplift preview.** The hidden "uplift an existing Figma library" preview scores a client's library, which the scope rules out. Remove it?
4. **Pharma precedent.** I read the scope as: one source is enough for pharma components, and the client's approved pages count as that source. Confirm, or require three like core components?
