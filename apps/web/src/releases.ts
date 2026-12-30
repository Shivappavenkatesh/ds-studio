/**
 * Versions after v1.0: each release is a snapshot of the system and what changed since the one before.
 *
 * Semantic versioning, as design systems use it:
 *   major  something is removed (a token with no same-valued replacement, a component, a brand or a layout), or the
 *          names deprecated since the last major are dropped
 *   minor  something is added, or renamed (the old name stays as a deprecated alias, so nothing breaks)
 *   patch  values change, nothing is added or removed
 *
 * A rename keeps working everywhere: in code the old name is a `$deprecated` alias of the new one until the next
 * major release; in Figma the variable is renamed in place, so layers bound to it keep their binding.
 */
import { figmaLibrary } from './figma.ts';
import { resolve, type Ctx } from './componentDocs.ts';
import { EXT, cssNameOf, tokens, walk } from './tokensExport.ts';
import { deprecatedAliases, layoutsOf, themes, type MvpState, type Release, type ReleaseChange, type ReleaseSnapshot } from './mvp.ts';
import type { Discovery } from './discovery.ts';

/** FNV-1a: a short, stable fingerprint of a value across every mode. */
function hash(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

const show = (v: unknown): string => {
  if (v === undefined || v === null) return '—';
  if (typeof v === 'string' || typeof v === 'number') return String(v);
  if (typeof v === 'object' && 'hex' in (v as object)) return String((v as { hex: string }).hex).toUpperCase();
  if (typeof v === 'object' && 'value' in (v as object) && 'unit' in (v as object)) return `${(v as { value: number }).value}${(v as { unit: string }).unit}`;
  return JSON.stringify(v).slice(0, 80);
};

/** What the system is now, in the form a release keeps. */
export function snapshot(m: MvpState, d: Discovery): ReleaseSnapshot {
  const t = tokens(m, d);
  const modes = ((t.$extensions as Record<string, { modes?: Record<string, string[]> }> | undefined)?.[EXT]?.modes ?? {}) as Record<string, string[]>;
  const ctxs: Ctx[] = [{}, ...(modes.brand ?? []).map((brand) => ({ brand })), ...((modes.layout ?? []) as Ctx['layout'][]).map((layout) => ({ layout }))];
  const out: ReleaseSnapshot['tokens'] = {};
  for (const x of walk(t)) {
    const path = x.path.join('.');
    const vals = ctxs.map((c) => resolve(t, path, c));
    out[x.token.$extensions[EXT].cssName] = { p: path, t: x.token.$type, h: hash(JSON.stringify(vals)), v: show(vals[0]) };
  }
  const lib = figmaLibrary('release', m, d);
  const ops = lib.batches.flatMap((b) => b.ops);
  const vars: ReleaseSnapshot['vars'] = {};
  const sets: string[] = [];
  for (const o of ops) {
    if (o.op === 'ensureVariable') vars[`${o.collection}/${o.name}`] = (o.codeSyntax?.WEB ?? '').replace(/^var\((.*)\)$/, '$1');
    if (o.op === 'ensureComponentSet' || o.op === 'ensureComponentTree') sets.push(`${o.page} / ${o.name}`);
  }
  const names = new Map(lib.components.map((c) => [c.id, c.set]));
  const components = Object.fromEntries(lib.components.map((c) => [c.id, { n: names.get(c.id) ?? c.id, fp: c.fp }]));
  return { tokens: out, vars, components, sets: [...new Set(sets)], brands: themes(m, d).map((x) => x.brand.name), layouts: layoutsOf(m).map((l) => l.label) };
}

export interface ReleaseDraft {
  /** The version this would be, and why. */
  version: string;
  bump: 'major' | 'minor' | 'patch' | 'none' | 'first';
  why: string;
  changes: ReleaseChange[];
  aliases: Release['aliases'];
  figma: Release['figma'];
  /** Deprecated names a major release drops. */
  dropping: string[];
  snapshot: ReleaseSnapshot;
}

const last = (m: MvpState) => (m.releases ?? []).at(-1);
export const currentVersion = (m: MvpState) => last(m)?.version ?? null;

const parse = (v: string) => v.split('.').map(Number) as [number, number, number];
function bumped(v: string, b: 'major' | 'minor' | 'patch'): string {
  const [x, y, z] = parse(v);
  return b === 'major' ? `${x + 1}.0.0` : b === 'minor' ? `${x}.${y + 1}.0` : `${x}.${y}.${z + 1}`;
}

/** Shared trailing then leading path segments: how alike two token names are. */
function likeness(a: string, b: string): number {
  const x = a.split('.');
  const y = b.split('.');
  let tail = 0;
  while (tail < Math.min(x.length, y.length) && x[x.length - 1 - tail] === y[y.length - 1 - tail]) tail++;
  let head = 0;
  while (head < Math.min(x.length, y.length) && x[head] === y[head]) head++;
  return tail * 10 + head;
}

/**
 * What releasing now would mean: the changes since the last release, the version they call for, and what the plugin
 * must rename or remove in Figma. dropDeprecated makes it a major release that removes the deprecated aliases.
 */
export function draftRelease(m: MvpState, d: Discovery, opts: { dropDeprecated?: boolean } = {}): ReleaseDraft {
  // Screens ask several times per render; the answer only moves when the project does.
  const key = `${opts.dropDeprecated ? 1 : 0}|${JSON.stringify({ ...m, log: undefined, figma: undefined, delivered: undefined })}`;
  if (cached?.key === key && cached.d === d) return cached.draft;
  const draft = computeDraft(m, d, opts);
  cached = { key, d, draft };
  return draft;
}
let cached: { key: string; d: Discovery; draft: ReleaseDraft } | null = null;

function computeDraft(m: MvpState, d: Discovery, opts: { dropDeprecated?: boolean }): ReleaseDraft {
  const now = snapshot(m, d);
  const prev = (m.releases ?? []).map((r) => r.snapshot).filter((s): s is ReleaseSnapshot => !!s).at(-1);
  const empty = { aliases: [], figma: { renames: [], removes: [], removeSets: [] }, dropping: [] };
  if (!prev) return { version: '1.0.0', bump: 'first', why: 'The first release of the system', changes: [], ...empty, snapshot: now };

  const changes: ReleaseChange[] = [];
  const aliasPaths = new Set(deprecatedAliases(m).map((a) => a.from));
  const added = Object.keys(now.tokens).filter((k) => !prev.tokens[k]);
  const gone = Object.keys(prev.tokens).filter((k) => !now.tokens[k]);
  const aliases: Release['aliases'] = [];
  const renamedTo = new Map<string, string>(); // old CSS name → new CSS name
  const taken = new Set<string>();
  for (const k of gone) {
    const old = prev.tokens[k]!;
    // A deprecated alias that went away (its target was removed) is a removal like any other.
    const same = added.filter((n) => !taken.has(n) && now.tokens[n]!.t === old.t && now.tokens[n]!.h === old.h);
    const best = same.sort((a, b) => likeness(now.tokens[b]!.p, old.p) - likeness(now.tokens[a]!.p, old.p))[0];
    if (best && !aliasPaths.has(old.p)) {
      taken.add(best);
      renamedTo.set(k, best);
      aliases.push({ from: old.p, to: now.tokens[best]!.p });
      changes.push({ kind: 'renamed', what: 'token', name: k, to: best });
    } else changes.push({ kind: 'removed', what: 'token', name: k, from: old.v });
  }
  for (const k of added) if (!taken.has(k)) changes.push({ kind: 'added', what: 'token', name: k, to: now.tokens[k]!.v });
  for (const [k, x] of Object.entries(now.tokens)) {
    const p = prev.tokens[k];
    if (p && p.h !== x.h) changes.push({ kind: 'changed', what: 'token', name: k, from: p.v, to: x.v });
  }
  for (const [id, c] of Object.entries(now.components)) {
    const p = prev.components[id];
    if (!p) changes.push({ kind: 'added', what: 'component', name: c.n });
    else if (p.fp !== c.fp) changes.push({ kind: 'changed', what: 'component', name: c.n });
  }
  for (const [id, c] of Object.entries(prev.components)) if (!now.components[id]) changes.push({ kind: 'removed', what: 'component', name: c.n });
  for (const b of now.brands) if (!prev.brands.includes(b)) changes.push({ kind: 'added', what: 'brand', name: b });
  for (const b of prev.brands) if (!now.brands.includes(b)) changes.push({ kind: 'removed', what: 'brand', name: b });
  for (const l of now.layouts) if (!prev.layouts.includes(l)) changes.push({ kind: 'added', what: 'layout', name: l });
  for (const l of prev.layouts) if (!now.layouts.includes(l)) changes.push({ kind: 'removed', what: 'layout', name: l });

  // Figma: a variable whose token was renamed is renamed in place; one whose token is gone is removed.
  const byCss = new Map(Object.entries(now.vars).map(([v, css]) => [css, v]));
  const renames: Release['figma']['renames'] = [];
  const removes: Release['figma']['removes'] = [];
  for (const [v, css] of Object.entries(prev.vars)) {
    if (now.vars[v] !== undefined) continue;
    const [collection, ...rest] = v.split('/');
    const to = byCss.get(renamedTo.get(css) ?? css);
    if (to && to.startsWith(`${collection}/`)) renames.push({ collection: collection!, from: rest.join('/'), to: to.slice(collection!.length + 1) });
    else removes.push({ collection: collection!, name: rest.join('/') });
  }
  const removeSets = prev.sets.filter((s) => !now.sets.includes(s)).map((s) => {
    const i = s.lastIndexOf(' / ');
    return { page: s.slice(0, i), name: s.slice(i + 3) };
  });

  // Any major release drops the names deprecated since the last one, so the notes list them too.
  const breaking = changes.some((c) => c.kind === 'removed') || !!opts.dropDeprecated;
  const dropping = breaking ? deprecatedAliases(m).map((a) => cssNameOf(a.from.split('.'))) : [];
  for (const k of dropping) changes.push({ kind: 'removed', what: 'token', name: k, from: 'deprecated' });
  const removal = breaking;
  const addition = changes.some((c) => c.kind === 'added' || c.kind === 'renamed');
  const bump = removal ? 'major' : addition ? 'minor' : changes.length ? 'patch' : 'none';
  const base = last(m)?.version ?? '1.0.0';
  const why =
    bump === 'major' ? (dropping.length && !changes.some((c) => c.kind === 'removed' && c.from !== 'deprecated') ? 'Drops the names deprecated since the last major release' : 'Removes something teams may use: a breaking change')
    : bump === 'minor' ? 'Adds or renames, and nothing breaks: renamed tokens keep their old name as a deprecated alias'
    : bump === 'patch' ? 'Values change; nothing is added, renamed or removed'
    : 'Nothing has changed since the last release';
  return { version: bump === 'none' ? base : bumped(base, bump), bump, why, changes, aliases, figma: { renames, removes, removeSets }, dropping, snapshot: now };
}

/** Makes the release: a version, its notes, and the snapshot the next one is compared with. */
export function release(m: MvpState, d: Discovery, by: string, notes: string, opts: { dropDeprecated?: boolean; at?: string } = {}): Release | null {
  const draft = draftRelease(m, d, opts);
  if (draft.bump === 'none') return null;
  for (const r of m.releases ?? []) delete r.snapshot; // only the latest keeps one
  const r: Release = { version: draft.version, at: opts.at ?? new Date().toISOString(), by, notes: notes.trim(), major: draft.bump === 'major' || draft.bump === 'first', changes: draft.changes, aliases: draft.aliases, figma: draft.figma };
  m.releases = [...(m.releases ?? []), r];
  // Taken again now the release is recorded: its new aliases are in the system, and dropped ones are out.
  r.snapshot = snapshot(m, d);
  return r;
}

/** The CSS names still kept as deprecated aliases: the next major release drops them. */
export const deprecatedNames = (m: MvpState): string[] => deprecatedAliases(m).map((a) => cssNameOf(a.from.split('.')));

/** True when the system has changed since its last release (nothing to say before the first). */
export const unreleased = (m: MvpState, d: Discovery): boolean => !!m.releases?.length && draftRelease(m, d).bump !== 'none';

const label: Record<ReleaseChange['kind'], string> = { added: 'Added', changed: 'Changed', renamed: 'Renamed', removed: 'Removed' };
function line(c: ReleaseChange): string {
  const name = c.what === 'token' ? `\`${c.name}\`` : `${c.name} (${c.what})`;
  if (c.kind === 'renamed') return `- ${name} → \`${c.to}\`. The old name still works and is deprecated until the next major release.`;
  if (c.kind === 'changed') return c.from && c.to ? `- ${name}: ${c.from} → ${c.to}` : `- ${name}`;
  if (c.kind === 'removed') return c.from === 'deprecated' ? `- ${name} (deprecated earlier)` : `- ${name}`;
  return `- ${name}`;
}

/** Release notes for every version, newest first: what teams that use the system need to know. */
export function changelog(client: string, m: MvpState): string {
  const rs = [...(m.releases ?? [])].reverse();
  const out = [`# ${client} design system: changelog`, '', 'Versions follow semantic versioning: major removes something, minor adds or renames (old names keep working until the next major), patch changes values.', ''];
  if (!rs.length) out.push('No release yet.');
  for (const r of rs) {
    out.push(`## ${r.version} · ${r.at.slice(0, 10)}`, '', `Released by ${r.by}.${r.major && r.version !== '1.0.0' ? ' **Breaking:** check the removals below before updating.' : ''}`, '');
    if (r.notes) out.push(r.notes, '');
    if (r.version === '1.0.0' && !r.changes.length) out.push('The first release.', '');
    for (const kind of ['removed', 'renamed', 'added', 'changed'] as const) {
      const xs = r.changes.filter((c) => c.kind === kind);
      if (!xs.length) continue;
      out.push(`### ${label[kind]} (${xs.length})`, '', ...xs.slice(0, 200).map(line), ...(xs.length > 200 ? [`- …and ${xs.length - 200} more`] : []), '');
    }
    const f = r.figma;
    if (f.renames.length || f.removes.length || f.removeSets.length) {
      out.push('### In Figma', '', ...(f.renames.length ? [`- ${f.renames.length} variables renamed in place: layers bound to them keep their binding.`] : []), ...(f.removes.length ? [`- ${f.removes.length} variables removed.`] : []), ...(f.removeSets.length ? [`- ${f.removeSets.length} component sets removed: ${f.removeSets.map((s) => s.name).join(', ')}. Detach or swap their instances first.`] : []), '');
    }
  }
  return out.join('\n');
}
