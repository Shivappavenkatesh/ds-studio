/**
 * App state: an agency workspace with several client projects. Each project carries its
 * brand inputs (the same shape the engine's intake takes) plus the designer's approvals.
 * Editing something owned by an approved stage reopens that stage and everything after it,
 * mirroring the model-level stage locks.
 */

import type { ChannelId, ComponentSetId } from '#model';
import { PRESETS, type PlayState } from '../../playground/src/presets.ts';
import { newUplift, progress, upliftResume, SAMPLE_SCAN, UP_STEPS, type UpliftState } from './uplift.ts';

export type Stage = 'setup' | 'intake' | 'dna' | 'foundations' | 'components' | 'docs' | 'handoff';
export type FTab = 'color' | 'type' | 'space' | 'shape' | 'motion';
export type UpRoute = 'connect' | 'report' | 'plan' | 'apply' | 'verify';
export type Route = 'projects' | 'new' | 'details' | 'channels' | 'intake' | 'dna' | FTab | 'components' | 'golden' | 'docs' | 'handoff' | UpRoute;
export type Mode = 'build' | 'uplift';
export const UP_ROUTES: UpRoute[] = ['connect', 'report', 'plan', 'apply', 'verify'];
export type Voice = 'friendly' | 'neutral' | 'technical';

export const STAGES: { id: Stage; label: string; route: Route }[] = [
  { id: 'setup', label: 'Setup', route: 'details' },
  { id: 'intake', label: 'Intake', route: 'intake' },
  { id: 'dna', label: 'Brand DNA', route: 'dna' },
  { id: 'foundations', label: 'Foundations', route: 'color' },
  { id: 'components', label: 'Components', route: 'components' },
  { id: 'docs', label: 'Docs', route: 'docs' },
  { id: 'handoff', label: 'Handoff', route: 'handoff' },
];
export const F_TABS: { id: FTab; label: string; icon: string }[] = [
  { id: 'color', label: 'Color', icon: 'droplet' },
  { id: 'type', label: 'Type', icon: 'type' },
  { id: 'space', label: 'Space', icon: 'grid' },
  { id: 'shape', label: 'Shape', icon: 'box' },
  { id: 'motion', label: 'Motion', icon: 'refresh' },
];

export const ROUTE_STAGE: Record<Route, Stage | null> = {
  projects: null,
  new: null,
  connect: null,
  report: null,
  plan: null,
  apply: null,
  verify: null,
  details: 'setup',
  channels: 'setup',
  intake: 'intake',
  dna: 'dna',
  color: 'foundations',
  type: 'foundations',
  space: 'foundations',
  shape: 'foundations',
  motion: 'foundations',
  components: 'components',
  golden: 'components',
  docs: 'docs',
  handoff: 'handoff',
};

export interface Project extends PlayState {
  id: string;
  /** Build new (default) or Uplift an existing system. */
  mode?: Mode;
  /** Uplift progress; present when mode is 'uplift'. */
  uplift?: UpliftState;
  base: 'ds' | 'house';
  approved: Stage[];
  fApproved: FTab[];
  published: boolean;
  updated: string;
  /** Component set for the plan (Starter · Product · Enterprise). */
  componentSet?: ComponentSetId;
  /** Plan accepted → golden review unlocked. Golden approval approves the Components stage. */
  planApproved?: boolean;
  /** Docs voice; omitted = derived from the Brand DNA personality. */
  voice?: Voice;
  /** Terminology changes applied to every doc page, in order. */
  terms?: { from: string; to: string }[];
}

export interface AppState {
  projects: Project[];
  currentId: string | null;
}

const STORE_KEY = 'ds-studio-web-v1';
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

function fromPreset(key: string, id: string): Project {
  return { ...clone(PRESETS[key] as PlayState), id, base: key === 'acme' ? 'house' : 'ds', approved: [], fApproved: [], published: false, updated: 'today' };
}

export function seed(): AppState {
  const acme = fromPreset('acme', 'acme');
  acme.approved = ['setup', 'intake', 'dna'];
  acme.fApproved = ['type', 'space'];
  const north = fromPreset('northwind', 'northwind');
  north.approved = ['setup'];
  const lumen = fromPreset('lumen', 'lumen');
  lumen.approved = ['setup'];
  return { projects: [acme, north, lumen, upliftSample()], currentId: null };
}

/** The sample Uplift project: Northwind's App v4 library, scanned and waiting on the gap report. */
export function upliftSample(): Project {
  const p = fromPreset('northwind', 'northwind-uplift');
  p.project = 'App v4 uplift';
  p.mode = 'uplift';
  p.uplift = { ...newUplift(SAMPLE_SCAN.file), connected: true, scanned: true };
  p.updated = '4 min ago';
  return p;
}

export const isUplift = (p: Project): p is Project & { uplift: UpliftState } => p.mode === 'uplift' && !!p.uplift;

export function load(): AppState {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const s = JSON.parse(raw) as AppState;
      if (Array.isArray(s.projects) && s.projects.length) {
        // Workspaces saved before Uplift existed get the sample Uplift project too.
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
    /* ignore */
  }
}

export function newProject(s: AppState, client = 'New client', mode: Mode = 'build'): Project {
  const p = fromPreset('acme', `p${Date.now().toString(36)}`);
  p.client = client.trim() || 'New client';
  p.project = mode === 'uplift' ? 'Library uplift' : 'Design system 1.0';
  p.summary = 'Describe the brand in one sentence.';
  p.base = 'ds';
  p.mode = mode;
  p.updated = 'just now';
  if (mode === 'uplift') p.uplift = newUplift(`${p.client} — main library`);
  s.projects.unshift(p);
  return p;
}

const idx = (st: Stage) => STAGES.findIndex((x) => x.id === st);

export function canVisit(p: Project, st: Stage): boolean {
  if (st === 'setup') return true;
  const prev = STAGES[idx(st) - 1];
  return prev ? p.approved.includes(prev.id) : true;
}

/** Which stage (and foundations tab) owns an input key. */
export function ownerOf(key: string): { stage: Stage; tab?: FTab } {
  if (key === 'channels' || key === 'primary' || key === 'client' || key === 'project' || key === 'base') return { stage: 'setup' };
  if (key.startsWith('colors.') || key === 'webPrimary' || key === 'sources' || key === 'siteUrl' || key === 'bookFile' || key === 'fonts.display' || key === 'fonts.ui' || key.startsWith('resolutions')) return { stage: 'intake' };
  if (key === 'summary' || key.startsWith('personality.') || key === 'fonts.displayLicense' || key === 'fonts.displayMin' || key === 'fonts.email') return { stage: 'dna' };
  if (key === 'typeRatio' || key === 'typeBase') return { stage: 'foundations', tab: 'type' };
  if (key === 'componentSet') return { stage: 'components' };
  if (key === 'voice' || key === 'terms') return { stage: 'docs' };
  return { stage: 'foundations', tab: 'color' };
}

/** Reopens the owning stage and everything after it. Returns the label of what was reopened, if anything. */
export function invalidate(p: Project, key: string): string | null {
  const { stage, tab } = ownerOf(key);
  const before = p.approved.length + p.fApproved.length + (p.planApproved ? 1 : 0) + (p.published ? 1 : 0);
  if (stage === 'foundations' && tab) {
    p.fApproved = p.fApproved.filter((t) => t !== tab);
    p.approved = p.approved.filter((s) => idx(s) < idx('foundations'));
  } else {
    // Setup edits keep setup itself approved (it is a form, not a review), later stages reopen.
    const from = stage === 'setup' ? idx('intake') : idx(stage);
    p.approved = p.approved.filter((s) => idx(s) < from);
    if (from <= idx('foundations')) p.fApproved = [];
  }
  if (idx(stage) <= idx('components')) p.planApproved = false;
  p.published = false;
  p.updated = 'just now';
  const after = p.approved.length + p.fApproved.length + (p.planApproved ? 1 : 0);
  if (after === before) return null;
  return stage === 'foundations' ? `Foundations · ${tab}` : (STAGES.find((s) => s.id === stage)?.label ?? stage);
}

export function approveStage(p: Project, st: Stage): void {
  if (!p.approved.includes(st)) p.approved.push(st);
  p.updated = 'just now';
}

export function approveTab(p: Project, t: FTab): void {
  if (!p.fApproved.includes(t)) p.fApproved.push(t);
  if (F_TABS.every((x) => p.fApproved.includes(x.id))) approveStage(p, 'foundations');
}

export function stageProgress(p: Project): { done: number; total: number; label: string } {
  if (isUplift(p)) {
    const u = p.uplift;
    const at = upliftResume(u);
    const pr = progress(SAMPLE_SCAN, u.applied);
    const done = [u.scanned, u.planApproved, u.planApproved, pr.finished, u.published].filter(Boolean).length;
    const label = u.published ? 'Published' : at === 'apply' && u.applied ? `Applying · ${pr.pct}%` : (UP_STEPS.find((x) => x.id === at)?.label ?? at);
    return { done, total: UP_STEPS.length, label };
  }
  const live = STAGES;
  const done = live.filter((s) => p.approved.includes(s.id)).length + (p.published ? 1 : 0) - (p.approved.includes('handoff') ? 1 : 0);
  const next = live.find((s) => !p.approved.includes(s.id) && !(s.id === 'handoff' && p.published));
  return { done: Math.min(done, live.length), total: live.length, label: p.published ? 'Published v1.0' : next ? `${next.label}` : 'Ready to publish' };
}

export const CHANNEL_META: Record<string, { label: string; icon: string; desc: string; group: 'PRODUCT UI' | 'MARKETING' | 'PHYSICAL'; ready: boolean }> = {
  web: { label: 'Web app', icon: 'monitor', desc: 'rem units · breakpoints · density modes', group: 'PRODUCT UI', ready: true },
  ios: { label: 'iOS app', icon: 'smartphone', desc: 'Dynamic Type · 44pt targets', group: 'PRODUCT UI', ready: true },
  android: { label: 'Android app', icon: 'tablet', desc: 'sp/dp units · 48dp targets', group: 'PRODUCT UI', ready: true },
  desktop: { label: 'Desktop app', icon: 'monitor', desc: 'Pointer-first · dense tables', group: 'PRODUCT UI', ready: true },
  website: { label: 'Marketing website', icon: 'globe', desc: 'Larger display type · hero/CTA', group: 'MARKETING', ready: true },
  email: { label: 'Email', icon: 'mail', desc: 'Email-safe fonts · capped headlines', group: 'MARKETING', ready: true },
  icva: { label: 'iCVA', icon: 'tablet', desc: 'Interactive visual aids on iPad', group: 'MARKETING', ready: false },
  social: { label: 'Social & ads', icon: 'megaphone', desc: 'Social/ad size templates', group: 'MARKETING', ready: false },
  presentations: { label: 'Presentations', icon: 'presentation', desc: 'Slide masters · chart palette', group: 'MARKETING', ready: false },
  print: { label: 'Print', icon: 'printer', desc: 'CMYK equivalents · pt scale', group: 'PHYSICAL', ready: false },
  signage: { label: 'Signage & kiosk', icon: 'frame', desc: 'Large-type scale · high contrast', group: 'PHYSICAL', ready: false },
};

export const channelLabel = (c: ChannelId | string): string => CHANNEL_META[c]?.label ?? c;
