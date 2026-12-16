/**
 * App state: an agency workspace with several pharma client projects. Each project runs the
 * Phase 1 MVP journey (mvp.ts). The Uplift flow stays as a Phase 2 preview on one hidden sample.
 */

import { newUplift, SAMPLE_SCAN, type UpliftState } from './uplift.ts';
import { groups, log, newMvp, sampleDiscovery, sampleState, sendForReview, decide, items, candidates, PILOT_CHECKS, type Brand, type MvpState, type Reviewer } from './mvp.ts';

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
  if (to === 'consolidate' || !m.discovery) return;
  m.consolidated = true;
  for (const g of groups(m.discovery)) if (g.decide) m.decisions[g.id] = g.kind === 'button' ? 'keep' : 'merge';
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

export function save(s: AppState): void {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(s));
  } catch {
    /* ignore: a large capture can exceed the storage quota; the session keeps working */
  }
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
