/**
 * App state: an agency workspace with several pharma client projects. Each project runs the
 * Phase 1 MVP journey (mvp.ts). The Uplift flow stays as a Phase 2 preview on one hidden sample.
 */

import { newUplift, SAMPLE_SCAN, type UpliftState } from './uplift.ts';
import { groupsOf, lockCapture, reviewGroup, log, newMvp, sampleDiscovery, sampleState, sendForReview, decide, items, candidates, PILOT_CHECKS, type Brand, type MvpState, type Reviewer } from './mvp.ts';

/** Kept for the Uplift screens: 'build' is the MVP journey. */
export type Mode = 'build' | 'uplift';
export type UpRoute = 'connect' | 'report' | 'plan' | 'apply' | 'verify';
export const UP_ROUTES: UpRoute[] = ['connect', 'report', 'plan', 'apply', 'verify'];

export interface Project {
  id: string;
  client: string;
  project: string;
  mode: Mode;
  updated: string;
  /** Header color: the corporate brand. */
  colors: { primary: string };
  published?: boolean;
  mvp?: MvpState;
  uplift?: UpliftState;
  /** Phase 2 previews are not listed on the dashboard. */
  hidden?: boolean;
}
export interface AppState {
  projects: Project[];
  currentId: string | null;
}

const STORE_KEY = 'ds-studio-web-v2';

export type MP = Project & { mvp: MvpState };
export const isUplift = (p: Project): p is Project & { uplift: UpliftState } => p.mode === 'uplift' && !!p.uplift;
export const isMvp = (p: Project): p is MP => p.mode === 'build' && !!p.mvp;

function sampleProject(key: string, id: string, client: string): MP {
  const m = sampleState(key);
  return { id, client, project: 'Enterprise design system', mode: 'build', updated: 'today', colors: { primary: m.brands[0]?.hex ?? '#5B4BDB' }, mvp: m };
}

/** Moves a sample along the journey, the way its team would have. */
function advance(p: MP, to: 'discover' | 'consolidate' | 'approve' | 'delivered'): void {
  const m = p.mvp;
  const key = m.sample ?? '';
  if (to === 'discover') {
    m.crawl = 65;
    log(m, `Crawl started · ${m.sites.length} sites`, '09:12');
    return;
  }
  m.discovery = sampleDiscovery(key);
  log(m, `Discovery finished · ${m.discovery?.pages.length ?? 0} pages`, '09:40');
  if (!m.discovery) return;
  // The design team checked every group and approved the capture.
  for (const g of groupsOf(m, m.discovery)) reviewGroup(m, g.id, 'confirmed');
  lockCapture(m, m.discovery, 'Design team (sample)', '2026-12-01T09:50:00.000Z');
  log(m, 'Capture approved and locked', '09:50');
  if (to === 'consolidate') return;
  m.consolidated = true;
  for (const g of groupsOf(m, m.discovery)) if (g.decide) m.decisions[g.id] = g.kind === 'button' ? 'keep' : 'merge';
  log(m, 'Consolidation confirmed', '10:05');
  const all = items(m);
  sendForReview(m, all.map((i) => i.id));
  log(m, `Sent ${all.length} items for review`, '10:30');
  if (to === 'approve') {
    // Most reviewers have answered; a few items still wait, one came back with changes.
    all.forEach((it, i) => {
      if (i % 4 !== 1) decide(m, it.id, true, it.reviewer?.name ?? 'Reviewer');
    });
    const rej = all.find((it) => it.area === 'brands' && m.status[it.id] === 'review');
    if (rej) decide(m, rej.id, false, rej.reviewer?.name ?? 'Brand lead', 'Primary reads too dark next to the brand book’s web palette. Use the lighter tint for buttons.');
    return;
  }
  for (const it of all) decide(m, it.id, true, it.reviewer?.name ?? 'Reviewer');
  const pick = candidates(m.discovery)[0];
  m.pilot = { page: pick?.page.url ?? '', built: true, checks: PILOT_CHECKS.map((c) => c.id), signed: true };
  m.delivered = true;
  p.published = true;
  log(m, 'Pilot signed off · deliverables handed over', '16:20');
}

export function seed(): AppState {
  const acme = sampleProject('acme', 'acme', 'Acme Health');
  advance(acme, 'discover');
  acme.updated = '2 min ago';
  const north = sampleProject('northwind', 'northwind', 'Northwind Therapeutics');
  advance(north, 'consolidate');
  north.updated = '1 h ago';
  const lumen = sampleProject('lumen', 'lumen', 'Lumen Biosciences');
  advance(lumen, 'approve');
  lumen.updated = 'yesterday';
  const kestrel = sampleProject('kestrel', 'kestrel', 'Kestrel Labs');
  advance(kestrel, 'delivered');
  kestrel.updated = 'last week';
  return { projects: [acme, north, lumen, kestrel, upliftSample()], currentId: null };
}

/** Phase 2 preview: Northwind's existing Figma library, scanned and waiting on the gap report. */
export function upliftSample(): Project {
  return { id: 'northwind-uplift', client: 'Northwind Therapeutics', project: 'Library uplift (Phase 2 preview)', mode: 'uplift', updated: '4 min ago', colors: { primary: '#0E5A8A' }, uplift: { ...newUplift(SAMPLE_SCAN.file), connected: true, scanned: true }, hidden: true };
}

export function load(): AppState {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const s = JSON.parse(raw) as AppState;
      if (Array.isArray(s.projects) && s.projects.length) {
        if (!s.projects.some((p) => p.mode === 'uplift')) s.projects.push(upliftSample());
        return s;
      }
    }
  } catch {
    /* storage unavailable */
  }
  return seed();
}

// ---------------------------------------------------------------- saving on the DS Studio server
/** 'on' once the server's copy has been read: from then on every save goes to the server too. */
let remote: 'off' | 'loading' | 'on' = 'off';
let remoteTimer: ReturnType<typeof setTimeout> | undefined;
export const remoteState = () => remote;
// Read through globalThis so this file also typechecks (and runs) in Node, where tests render screens.
const servedHere = () => !!(globalThis as { location?: { protocol: string } }).location?.protocol.startsWith('http');
/** Projects the server kept as they were, because the signed-in person may not make those changes (src/roles.ts). */
export type Refused = { id: string; reason: string }[];
let refusedHandler: (r: Refused) => void = () => {};
export const onSaveRefused = (fn: (r: Refused) => void) => void (refusedHandler = fn);
/** Projects that exist on the server but the signed-in person may not see: dropped from this browser's copy too. */
export const denied = new Set<string>();
let mayCreate = true;
/** False when the server says the signed-in person's role can't start projects. */
export const canCreateHere = () => mayCreate;
function pushRemote(s: AppState): void {
  clearTimeout(remoteTimer);
  remoteTimer = setTimeout(() => {
    const projects = s.projects.filter((p) => !denied.has(p.id));
    void fetch('/api/projects', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ state: { ...s, projects } }) })
      .then((r) => (r.ok ? (r.json() as Promise<{ refused?: Refused }>) : null))
      .then((d) => {
        if (d?.refused?.length) refusedHandler(d.refused);
      })
      .catch(() => {
        /* offline: the browser copy still has it, and the next save retries */
      });
  }, 600);
}
/** Saves to the server now, and waits: for a server action that reads the saved project (a guest review link). */
export async function flushRemote(s: AppState): Promise<boolean> {
  if (remote !== 'on') return false;
  clearTimeout(remoteTimer);
  try {
    const projects = s.projects.filter((p) => !denied.has(p.id));
    const r = await fetch('/api/projects', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ state: { ...s, projects } }) });
    const d = r.ok ? ((await r.json()) as { refused?: Refused }) : null;
    if (d?.refused?.length) refusedHandler(d.refused);
    return r.ok;
  } catch {
    return false;
  }
}
/** The server's copy of some projects, to put back after a refused save. */
export async function fetchRemote(): Promise<AppState | null> {
  try {
    const res = await fetch('/api/projects');
    if (!res.ok) return null;
    return ((await res.json()) as { state: AppState | null }).state;
  } catch {
    return null;
  }
}
/**
 * Reads the projects saved on the server and merges this browser's in: the server's copy of a project wins, and
 * projects only this browser has are kept. From then on every save goes to the server too.
 */
export async function connectRemote(local: AppState): Promise<AppState | null> {
  if (!servedHere()) return null;
  remote = 'loading';
  try {
    const res = await fetch('/api/projects');
    if (!res.ok) throw new Error(String(res.status));
    const data = (await res.json()) as { state: AppState | null; deny?: string[]; create?: boolean };
    remote = 'on';
    for (const id of data.deny ?? []) denied.add(id);
    mayCreate = data.create !== false;
    if (data.state && Array.isArray(data.state.projects) && data.state.projects.length) {
      // The server's copy of a project wins; projects only this browser has are kept and sent up.
      // Someone whose role can't start projects keeps only the server's: this browser's own (its samples) would be refused.
      const ids = new Set(data.state.projects.map((p) => p.id));
      const mine = !mayCreate ? [] : local.projects.filter((p) => !ids.has(p.id) && !denied.has(p.id));
      const merged: AppState = { ...data.state, projects: [...data.state.projects, ...mine] };
      pushRemote(merged);
      return merged;
    }
    if (!mayCreate) return { ...local, projects: [] }; // nothing on the server they may see, and nothing of theirs to send
    pushRemote(local);
    return null;
  } catch {
    remote = 'off';
    return null;
  }
}

export function save(s: AppState): void {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(s));
  } catch {
    /* ignore: a large capture can exceed the storage quota; the server copy still has it */
  }
  if (remote === 'on') pushRemote(s);
}

export function reset(): AppState {
  try {
    localStorage.removeItem(STORE_KEY);
  } catch {
    /* ignore */
  }
  return seed();
}

export function newProject(s: AppState, client: string, industry: string, brands: Brand[], reviewers: Reviewer[]): MP {
  const m = newMvp(brands, reviewers, industry);
  const p: MP = { id: `p${Date.now().toString(36)}`, client: client.trim() || 'New client', project: 'Enterprise design system', mode: 'build', updated: 'just now', colors: { primary: brands[0]?.hex ?? '#5B4BDB' }, mvp: m };
  log(m, 'Project created');
  s.projects.unshift(p);
  return p;
}
