/**
 * DS Studio web app — shell, hash router and delegated events.
 * Routes: #/projects · #/<projectId>/<route>
 */

import { badge, btn, esc, icon } from './ui.ts';
import { runProject } from './engine.ts';
import * as S from './screens.ts';
import * as U from './upliftScreens.ts';
import { SAMPLE_SCAN, UP_STEPS, canOpen, planCounts, progress, stepDone, upliftResume } from './uplift.ts';
import { LIKES, normalizeUrl, shortUrl, type ExtraKind, type ExtraSource, type FileMeta } from '../../playground/src/presets.ts';
import {
  CHANNEL_META,
  F_TABS,
  ROUTE_STAGE,
  STAGES,
  approveStage,
  approveTab,
  canVisit,
  channelLabel,
  invalidate,
  isUplift,
  load,
  newProject,
  save,
  type AppState,
  type FTab,
  type Project,
  type Route,
  type UpRoute,
  UP_ROUTES,
} from './state.ts';

const state: AppState = load();
const ui: S.UIState & U.UpUI & { drawer: boolean; ball: boolean; dashFilter: S.DashFilter } = {
  previewMode: 'light',
  drawer: false,
  ball: false,
  goldenChannel: null,
  goldenTab: 'matrix',
  docPage: 'component-button',
  docChannel: 'all',
  notify: 'batch',
  addKind: 'brandbook',
  openSrc: [],
  newMode: 'build',
  scanPct: null,
  planFilter: 'all',
  dashFilter: 'all',
};
const root = document.getElementById('root') as HTMLElement;

// ---------------------------------------------------------------- routing
const ROUTES = new Set<Route>(['projects', 'details', 'channels', 'intake', 'dna', 'color', 'type', 'space', 'shape', 'motion', 'components', 'golden', 'docs', 'handoff', ...UP_ROUTES]);
const isUpRoute = (r: Route): r is UpRoute => (UP_ROUTES as Route[]).includes(r);
function parse(): { p: Project | null; route: Route } {
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  if (parts[0] === 'new') return { p: null, route: 'new' };
  const p = state.projects.find((x) => x.id === parts[0]) ?? null;
  const r = (parts[1] ?? 'details') as Route;
  if (!p) return { p: null, route: 'projects' };
  return { p, route: ROUTES.has(r) && r !== 'projects' ? r : 'details' };
}
function go(route: Route, p: Project | null = parse().p): void {
  const h = route === 'new' ? '#/new' : route === 'projects' || !p ? '#/projects' : `#/${p.id}/${route}`;
  if (location.hash !== h) history.pushState(null, '', h);
  render();
  window.scrollTo(0, 0);
}
/** Where a project should open: the first stage still waiting for the designer. */
function resumeRoute(p: Project): Route {
  if (isUplift(p)) return upliftResume(p.uplift);
  if (p.published || p.approved.includes('docs')) return 'handoff';
  if (p.approved.includes('components')) return 'docs';
  if (p.approved.includes('foundations')) return p.planApproved ? 'golden' : 'components';
  if (p.approved.includes('dna')) return F_TABS.find((t) => !p.fApproved.includes(t.id))?.id ?? 'color';
  if (p.approved.includes('intake')) return 'dna';
  if (p.approved.includes('setup')) return 'intake';
  return 'details';
}

// ---------------------------------------------------------------- shell
function sidebar(onProjects: boolean): string {
  const items: [string, string, string][] = [
    ['grid', 'Dashboard', 'projects'],
    ['users', 'Clients', 'projects'],
    ['folder', 'Projects', 'projects'],
    ['book', 'Library', 'soon'],
    ['file', 'Reports', 'soon'],
  ];
  return `<nav class="side" aria-label="Main">
    <div class="logo"><i>◆</i>DS Studio</div>
    <button type="button" class="ws" data-action="soon" aria-label="Switch workspace"><b>SN</b><span style="flex:1;text-align:left">Studio Nord</span>${icon('chevron-down', 16)}</button>
    <span class="ov">WORKSPACE</span>
    ${items.map(([ic, l, a], i) => `<button type="button" class="nav ${(i === 1 && onProjects) || (i === 2 && !onProjects) ? 'on' : ''}" ${a === 'soon' ? 'data-action="soon"' : 'data-action="home"'}>${icon(ic, 18)}<span>${l}</span></button>`).join('')}
    <div class="grow"></div>
    <button type="button" class="nav" data-action="soon">${icon('sliders', 18)}<span>Settings</span></button>
    <div class="user"><span class="av">AS</span><span><b style="font-weight:500">Ananya Shah</b><small>Designer · Owner</small></span></div>
  </nav>`;
}

function topbar(p: Project | null, route: Route): string {
  const here = p && isUpRoute(route) ? `Uplift · ${UP_STEPS.find((x) => x.id === route)?.label ?? ''}` : p ? (F_TABS.find((t) => t.id === route) ? `Foundations · ${F_TABS.find((t) => t.id === route)?.label}` : STAGES.find((s) => s.id === ROUTE_STAGE[route])?.label ?? '') : '';
  return `<header class="topbar"><div class="crumb"><span>Studio Nord</span><span class="sep">${icon('chevron-right', 14)}</span>${p ? `<button type="button" data-action="home">Clients</button><span class="sep">${icon('chevron-right', 14)}</span><span>${esc(p.client)}</span><span class="sep">${icon('chevron-right', 14)}</span><b>${esc(here)}</b>` : route === 'new' ? `<button type="button" data-action="home">Clients</button><span class="sep">${icon('chevron-right', 14)}</span><b>New client project</b>` : '<b>Clients</b>'}</div>
    <div class="tright"><span class="search">${icon('search', 16)}Search <kbd style="font:11px Inter;padding:0 4px;border:1px solid var(--line2);border-radius:4px">⌘K</kbd></span><button type="button" class="btn ghost" style="padding:0 6px" aria-label="Notifications" data-action="soon">${icon('bell', 18)}</button><span class="av">AS</span></div></header>`;
}

function mobilenav(p: Project | null, route: Route): string {
  if (p && isUplift(p)) return `<nav class="mobilenav" aria-label="Steps"><button type="button" class="btn" style="height:32px" data-route="projects">Clients</button>${UP_STEPS.map((x) => `<button type="button" class="btn ${x.id === route ? 'pri' : ''}" style="height:32px" data-route="${x.id}" ${canOpen(p.uplift, x.id) ? '' : 'disabled'}>${esc(x.label)}</button>`).join('')}</nav>`;
  const links: [string, string][] = p ? [['projects', 'Clients'], ...STAGES.map((s) => [s.route, s.label] as [string, string])] : [['projects', 'Clients']];
  return `<nav class="mobilenav" aria-label="Steps">${links.map(([r, l]) => `<button type="button" class="btn ${ROUTE_STAGE[r as Route] === ROUTE_STAGE[route] ? 'pri' : ''}" style="height:32px" data-route="${r}">${esc(l)}</button>`).join('')}</nav>`;
}

function upliftHeader(p: Project & { uplift: NonNullable<Project['uplift']> }, route: Route): string {
  const u = p.uplift;
  const steps = UP_STEPS.map((x, i) => {
    const done = stepDone(u, x.id);
    const ok = canOpen(u, x.id);
    const cls = x.id === route ? 'cur' : done ? 'done' : '';
    return `${i ? `<span class="sline ${done ? 'done' : ''}"></span>` : ''}<button type="button" class="step ${cls}" data-route="${x.id}" ${ok ? '' : 'disabled title="Finish the previous step first"'}><span class="c">${done ? icon('check', 12, 'stroke-width="3"') : i + 1}</span>${x.label}</button>`;
  }).join('');
  return `<section class="ph"><div class="phr"><div class="pht"><span class="cl" style="background:${esc(p.colors.primary)}">${esc(p.client.slice(0, 1))}</span><div><h1>${esc(p.client)} — ${esc(p.project)}</h1><small>${esc(u.file)} · updated ${esc(p.updated)}</small></div>${badge('info', 'Uplift')}</div>
    <div class="btns">${btn('ghost', 'Activity', { 'data-action': 'activity' }, 'refresh')}${btn('sec', 'Share', { 'data-action': 'soon' }, 'share')}</div></div>
    <nav class="stepper" aria-label="Uplift steps">${steps}</nav></section>`;
}

function projectHeader(p: Project, route: Route): string {
  if (isUplift(p)) return upliftHeader(p, route);
  const cur = ROUTE_STAGE[route];
  const steps = STAGES.map((s, i) => {
    const done = p.approved.includes(s.id) || (s.id === 'handoff' && p.published);
    const ok = canVisit(p, s.id);
    const cls = s.id === cur ? 'cur' : done ? 'done' : '';
    return `${i ? `<span class="sline ${done ? 'done' : ''}"></span>` : ''}<button type="button" class="step ${cls}" data-route="${s.route}" ${ok ? '' : 'disabled title="Approve the previous step first"'}><span class="c">${done ? icon('check', 12, 'stroke-width="3"') : i + 1}</span>${s.label}</button>`;
  }).join('');
  return `<section class="ph"><div class="phr"><div class="pht"><span class="cl" style="background:${esc(p.colors.primary)}">${esc(p.client.slice(0, 1))}</span><div><h1>${esc(p.client)} — ${esc(p.project)}</h1><small>${p.base === 'house' ? 'Studio Nord house kit' : 'DS Studio base'} · updated ${esc(p.updated)}</small></div>${badge('brand', 'Build new')}</div>
    <div class="btns"><span class="chs" title="${esc(p.channels.map(channelLabel).join(', '))}">${p.channels.map((c) => `<span>${icon(CHANNEL_META[c]?.icon ?? 'box', 14)}</span>`).join('')}</span>${btn('ghost', 'Activity', { 'data-action': 'activity' }, 'refresh')}${btn('sec', 'Share', { 'data-action': 'soon' }, 'share')}</div></div>
    <nav class="stepper" aria-label="Build steps">${steps}</nav></section>`;
}

// ---------------------------------------------------------------- render
function view(p: Project, route: Route): S.View {
  if (isUplift(p)) {
    switch (route) {
      case 'report': return U.report(p);
      case 'plan': return U.plan(p, ui);
      case 'apply': return U.apply(p);
      case 'verify': return U.verify(p);
      default: return U.connect(p, ui);
    }
  }
  const out = runProject(p);
  switch (route) {
    case 'details': return S.details(p);
    case 'channels': return S.channels(p, out);
    case 'intake': return S.intake(p, out, ui);
    case 'dna': return S.dna(p, out);
    case 'color': return S.color(p, out, ui);
    case 'type': return S.type(p, out);
    case 'space': return S.space(p, out);
    case 'shape': return S.shape(p, out);
    case 'motion': return S.motion(p, out);
    case 'components': return S.components(p, out, ui);
    case 'golden': return S.golden(p, out, ui);
    case 'docs': return S.docs(p, out, ui);
    case 'handoff': return S.handoff(p, out);
    default: return S.details(p);
  }
}

function render(): void {
  let { p, route } = parse();
  if (p && isUplift(p)) {
    if (!isUpRoute(route) || !canOpen(p.uplift, route)) {
      route = upliftResume(p.uplift);
      history.replaceState(null, '', `#/${p.id}/${route}`);
    }
    state.currentId = p.id;
  } else if (p) {
    if (isUpRoute(route)) route = resumeRoute(p);
    const st = ROUTE_STAGE[route];
    if (route === 'golden' && !p.planApproved && !p.approved.includes('components')) route = 'components';
    if (st && !canVisit(p, st)) {
      route = resumeRoute(p);
      history.replaceState(null, '', `#/${p.id}/${route}`);
    }
    state.currentId = p.id;
  }
  const v = p ? view(p, route) : route === 'new' ? U.chooseMode(ui) : S.dashboard(state, ui.dashFilter);
  const isF = F_TABS.some((t) => t.id === route);
  const sub = isF && p ? S.subnav(p, route as FTab) : v.sub;
  const body = p
    ? `<div class="body ${sub ? 'sub' : ''} ${v.panel ? '' : 'wide'}">${sub ? `<nav class="subnav" aria-label="${isF ? 'Foundations' : 'Section'}">${sub}</nav>` : ''}<main class="canvas">${v.main}</main>${v.panel ? `<aside class="panel">${v.panel}</aside>` : ''}</div>`
    : `<div class="body ${v.panel ? '' : 'wide'}"><main class="canvas">${v.main}</main>${v.panel ? `<aside class="panel">${v.panel}</aside>` : ''}</div>`;
  root.innerHTML = `<div class="app">${sidebar(!p)}<div class="mainc">${topbar(p, route)}${mobilenav(p, route)}${p ? projectHeader(p, route) : ''}${body}</div></div>${ui.drawer && p ? (isUplift(p) ? U.activity(p) : S.activity(p, runProject(p))) : ''}`;
  save(state);
}

// ---------------------------------------------------------------- toast & copy
let toastTimer = 0;
function toast(msg: string): void {
  document.querySelector('.toast')?.remove();
  const t = document.createElement('div');
  t.className = 'toast';
  t.setAttribute('role', 'status');
  t.textContent = msg;
  document.body.append(t);
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => t.remove(), 3200);
}
async function copy(text: string, label: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    toast(`${label} copied to clipboard`);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.cssText = 'position:fixed;opacity:0';
    document.body.append(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    toast(ok ? `${label} copied to clipboard` : 'Copy was blocked by the browser');
  }
}

// ---------------------------------------------------------------- edits
const NUMERIC = /^(personality\.|fonts\.displayMin$|neutralTint$|typeRatio$|typeBase$)/;
function setPath(p: Project, key: string, raw: string): boolean {
  const parts = key.split('.');
  let target = p as unknown as Record<string, unknown>;
  for (const k of parts.slice(0, -1)) target = target[k] as Record<string, unknown>;
  const last = parts[parts.length - 1] as string;
  let value: unknown = raw;
  if (NUMERIC.test(key)) {
    const n = Number(raw);
    if (!Number.isFinite(n)) return false;
    value = n;
  } else if (key.startsWith('colors.') || key === 'webPrimary') {
    const hex = raw.trim().startsWith('#') ? raw.trim() : `#${raw.trim()}`;
    if (!/^#[0-9a-f]{6}$/i.test(hex)) return false;
    value = hex.toUpperCase();
  } else if (key === 'siteUrl') {
    if (!raw.trim()) value = undefined;
    else {
      const url = normalizeUrl(raw);
      if (!url) {
        toast('Enter a web address, like client.com');
        return false;
      }
      value = url;
    }
  } else if (typeof raw === 'string' && !raw.trim() && key !== 'summary') return false;
  if (target[last] === value) return false;
  target[last] = value;
  return true;
}
function edited(p: Project, key: string): void {
  const reopened = invalidate(p, key);
  if (reopened) toast(`Reopened ${reopened} — review and approve again`);
  render();
}

// ---------------------------------------------------------------- brand sources
const KINDS: ExtraKind[] = ['brandbook', 'website', 'uikit', 'inspiration'];
const KIND_LABEL: Record<ExtraKind, string> = { brandbook: 'Brand book', website: 'Website', uikit: 'UI kit', inspiration: 'Inspiration' };
const MAX_FILE = 200 * 1024 * 1024;
let seq = 0;
const newId = () => `x${Date.now().toString(36)}${(seq++).toString(36)}`;
const meta = (f: File): FileMeta => ({ name: f.name, size: f.size, type: f.type });
/** Design files are an old UI kit whatever type was picked. */
const DESIGN_FILE = /\.(fig|sketch|xd)$/i;
/** New sources open their values editor: the designer is about to describe them. */
function openRows(xs: ExtraSource[]): void {
  ui.openSrc = [...new Set([...ui.openSrc, ...xs.map((x) => x.id)])];
}
/** Moves brand source `id` to where `target` is (or one step with ±1), keeping inspirations last. */
function moveSource(p: Project, id: string, to: string | 1 | -1): void {
  const list = p.sources ?? [];
  const ranked = list.filter((s) => s.kind !== 'inspiration');
  const i = ranked.findIndex((s) => s.id === id);
  const j = typeof to === 'number' ? i + to : ranked.findIndex((s) => s.id === to);
  if (i < 0 || j < 0 || j >= ranked.length || i === j) return;
  const [x] = ranked.splice(i, 1);
  ranked.splice(j, 0, x as ExtraSource);
  p.sources = [...ranked, ...list.filter((s) => s.kind === 'inspiration')];
  sourcesChanged(p, x);
}
function focusAdd(): void {
  const el = document.getElementById('add-url');
  el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  el?.focus({ preventScroll: true });
}

/** Brand sources feed the engine, so changing them reopens Intake; inspirations only inform DNA. */
function sourcesChanged(p: Project, x: ExtraSource | undefined): void {
  if (x && x.kind !== 'inspiration') edited(p, 'sources');
  else {
    p.updated = 'just now';
    render();
  }
}

/** Downscaled JPEG preview, small enough to keep in local storage. */
async function thumbOf(f: File): Promise<string | undefined> {
  if (!f.type.startsWith('image/')) return undefined;
  try {
    const bmp = await createImageBitmap(f);
    const k = Math.min(1, 320 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(bmp.width * k));
    c.height = Math.max(1, Math.round(bmp.height * k));
    c.getContext('2d')?.drawImage(bmp, 0, 0, c.width, c.height);
    bmp.close();
    return c.toDataURL('image/jpeg', 0.72);
  } catch {
    return undefined; // e.g. an SVG the browser will not rasterize: listed without a preview
  }
}

async function addFiles(p: Project, kind: ExtraKind | 'book', files: File[]): Promise<void> {
  const ok = files.filter((f) => f.size <= MAX_FILE);
  if (ok.length < files.length) toast(`Skipped ${files.length - ok.length} file(s) over 200 MB`);
  if (!ok.length) return render();
  if (kind === 'book') {
    p.bookFile = meta(ok[0] as File);
    toast(`${p.bookFile.name} attached as the brand guidelines`);
    return edited(p, 'bookFile');
  }
  if (kind === 'website' && !ok.some((f) => DESIGN_FILE.test(f.name))) return toast('Websites are added by link: pick another type for files');
  if (kind === 'website') return addFiles(p, 'uikit', ok.filter((f) => DESIGN_FILE.test(f.name)));
  const added: ExtraSource[] = [];
  for (const f of ok) added.push({ id: newId(), kind: DESIGN_FILE.test(f.name) ? 'uikit' : kind, name: f.name, file: meta(f), thumb: await thumbOf(f), signals: {}, likes: [] });
  p.sources = [...(p.sources ?? []), ...added];
  openRows(added);
  const kinds = new Set(added.map((x) => KIND_LABEL[x.kind].toLowerCase()));
  toast(`Added ${added.length} ${[...kinds].join(' and ')}${added.length > 1 ? ' files' : ''}`);
  // A mixed drop (say, a .fig onto Inspiration) holds a brand source: that reopens Intake.
  sourcesChanged(p, added.find((x) => x.kind !== 'inspiration') ?? added[0]);
}

function addLink(p: Project): void {
  const input = document.getElementById('add-url') as HTMLInputElement | null;
  const url = normalizeUrl(input?.value ?? '');
  if (!url) return toast('Enter a web address, like client.com or a Figma link');
  if ((p.sources ?? []).some((x) => x.url === url && x.kind === ui.addKind) || (ui.addKind === 'website' && p.siteUrl === url)) return toast('That link is already a source');
  const x: ExtraSource = { id: newId(), kind: ui.addKind, name: shortUrl(url), url, signals: {}, likes: [] };
  p.sources = [...(p.sources ?? []), x];
  openRows([x]);
  toast(`${KIND_LABEL[x.kind]} added: ${x.name}`);
  sourcesChanged(p, x);
}

/** Field edits on an added source: a rejected value toasts and re-renders the old one. */
function setSourceField(p: Project, id: string, f: string, raw: string): void {
  const x = (p.sources ?? []).find((s) => s.id === id);
  if (!x) return;
  const v = raw.trim();
  if (f === 'note') {
    if ((x.note ?? '') === v) return;
    x.note = v || undefined;
    p.updated = 'just now';
    return render(); // notes are for people; the engine does not read them
  }
  const role = f.replace('signals.', '') as 'primary' | 'accent' | 'display' | 'ui';
  if (!['primary', 'accent', 'display', 'ui'].includes(role)) return;
  let value: string | undefined = v || undefined;
  if (value && (role === 'primary' || role === 'accent')) {
    const hex = (value.startsWith('#') ? value : `#${value}`).toUpperCase();
    if (!/^#[0-9A-F]{6}$/.test(hex)) {
      toast('Colors are 6-digit hex, like #2B59C3');
      return render();
    }
    value = hex;
  }
  x.signals = { ...x.signals };
  if (x.signals[role] === value) return render();
  if (value) x.signals[role] = value;
  else delete x.signals[role];
  sourcesChanged(p, x);
}

root.addEventListener('change', (e) => {
  const el = e.target as HTMLInputElement | HTMLSelectElement;
  const key = el.dataset.k;
  const p = parse().p;
  if (!p) return;
  if (el instanceof HTMLInputElement && el.type === 'file' && el.dataset.upload) {
    const kind = el.dataset.upload as ExtraKind | 'book';
    void addFiles(p, kind, [...(el.files ?? [])]);
    return;
  }
  if (el.dataset.src && el.dataset.f) return setSourceField(p, el.dataset.src, el.dataset.f, el.value);
  if (!key) return;
  if (setPath(p, key, el.value)) edited(p, key);
  else render();
});
// Keep the paired hex text field in sync while the native color picker is open.
root.addEventListener('input', (e) => {
  const el = e.target as HTMLInputElement;
  if (el.type !== 'color' || !el.dataset.k) return;
  const twin = el.parentElement?.querySelector<HTMLInputElement>('input[type=text]');
  if (twin) twin.value = el.value.toUpperCase();
});

const SEG_KEYS = new Set(['chroma', 'typeRatio', 'typeBase', 'componentSet', 'voice']);
root.addEventListener('click', (e) => {
  const t = (e.target as HTMLElement).closest<HTMLElement>('[data-route],[data-action],[data-seg]');
  if (!t || (t as HTMLButtonElement).disabled) return;
  const p = parse().p;
  if (t.dataset.seg) {
    const k = t.dataset.seg;
    const v = t.dataset.v ?? '';
    if (k === 'previewMode') {
      ui.previewMode = v === 'dark' ? 'dark' : 'light';
      render();
    } else if (k === 'goldenChannel' || k === 'goldenTab' || k === 'docChannel' || k === 'notify' || k === 'planFilter' || k === 'dashFilter') {
      (ui as unknown as Record<string, string>)[k] = v;
      render();
    } else if (p && SEG_KEYS.has(k) && setPath(p, k, v)) edited(p, k);
    return;
  }
  if (t.dataset.route) {
    go(t.dataset.route as Route, p);
    return;
  }
  const arg = t.dataset.arg ?? '';
  switch (t.dataset.action) {
    case 'home':
      go('projects', null);
      break;
    case 'open': {
      const q = state.projects.find((x) => x.id === arg);
      if (q) go(resumeRoute(q), q);
      break;
    }
    case 'new':
      go('new', null);
      break;
    case 'import-library':
      ui.newMode = 'uplift';
      go('new', null);
      break;
    case 'new-mode':
      ui.newMode = arg === 'uplift' ? 'uplift' : 'build';
      keepClientName(render);
      break;
    case 'create':
      create();
      break;
    case 'soon':
      toast('Not in this prototype yet — coming in Phase 1');
      break;
    case 'activity':
      ui.drawer = true;
      render();
      break;
    case 'activity-close':
      ui.drawer = false;
      render();
      break;
  }
  if (!p) return;
  switch (t.dataset.action) {
    case 'base':
      if (p.base !== arg) {
        p.base = arg === 'house' ? 'house' : 'ds';
        edited(p, 'base');
      }
      break;
    case 'channel': {
      const id = arg as Project['channels'][number];
      if (p.channels.includes(id)) {
        if (p.channels.length === 1) return toast('Keep at least one channel');
        p.channels = p.channels.filter((c) => c !== id);
        if (p.primary === id) p.primary = p.channels[0] ?? 'web';
      } else p.channels = [...p.channels, id];
      edited(p, 'channels');
      break;
    }
    case 'primary':
      e.stopPropagation();
      p.primary = arg as Project['primary'];
      edited(p, 'primary');
      break;
    case 'approve-setup':
      approveStage(p, 'setup');
      go('intake', p);
      break;
    case 'resolve': {
      const [id, value] = arg.split('|');
      if (id && value) {
        p.resolutions = { ...p.resolutions, [id]: value };
        edited(p, 'resolutions');
      }
      break;
    }
    case 'add-kind':
      if (KINDS.includes(arg as ExtraKind)) ui.addKind = arg as ExtraKind;
      render();
      document.getElementById('add-url')?.focus();
      break;
    case 'add-focus':
      focusAdd();
      break;
    case 'add-inspiration':
      ui.addKind = 'inspiration';
      render();
      focusAdd();
      break;
    case 'add-link':
      addLink(p);
      break;
    case 'src-edit':
      ui.openSrc = ui.openSrc.includes(arg) ? ui.openSrc.filter((x) => x !== arg) : [...ui.openSrc, arg];
      render();
      break;
    case 'src-remove': {
      const x = (p.sources ?? []).find((s) => s.id === arg);
      if (!x) break;
      p.sources = (p.sources ?? []).filter((s) => s.id !== arg);
      ui.openSrc = ui.openSrc.filter((id) => id !== arg);
      toast(`Removed ${x.name}`);
      sourcesChanged(p, x);
      break;
    }
    case 'src-up':
    case 'src-down':
      // Reorder among brand sources only; inspirations keep their place.
      moveSource(p, arg, t.dataset.action === 'src-up' ? -1 : 1);
      break;
    case 'src-like': {
      const [id, like] = arg.split('|');
      const x = (p.sources ?? []).find((s) => s.id === id);
      if (!x || !like || !(LIKES as readonly string[]).includes(like)) break;
      const has = (x.likes ?? []).includes(like);
      x.likes = has ? (x.likes ?? []).filter((l) => l !== like) : [...(x.likes ?? []), like];
      sourcesChanged(p, x);
      break;
    }
    case 'approve-intake':
      approveStage(p, 'intake');
      toast('Intake approved — Brand DNA drafted from your sources');
      go('dna', p);
      break;
    case 'approve-dna':
      approveStage(p, 'dna');
      toast('Brand DNA confirmed');
      go('color', p);
      break;
    case 'approve-tab': {
      const tab = arg as FTab;
      approveTab(p, tab);
      const next = F_TABS.find((x) => !p.fApproved.includes(x.id));
      toast(next ? `${F_TABS.find((x) => x.id === tab)?.label} approved` : 'Foundations approved — on to the component plan');
      go(next ? next.id : 'components', p);
      break;
    }
    case 'copy':
      void copy(S.exportText[arg] ?? U.upExport[arg] ?? '', arg === 'ops' ? 'Figma ops' : arg === 'css' ? 'CSS' : arg === 'tokens' ? 'Tokens JSON' : arg === 'migration' ? 'Migration log' : 'Report');
      break;
    case 'start-golden': {
      if (ui.working) break;
      ui.working = true;
      render();
      const id = p.id;
      window.setTimeout(() => {
        ui.working = false;
        const q = state.projects.find((x) => x.id === id);
        if (!q) return;
        q.planApproved = true;
        q.updated = 'just now';
        toast('Golden Button built — review it before the rest');
        if (parse().p?.id === id) go('golden', q);
        else save(state);
      }, 1300);
      break;
    }
    case 'reopen-components':
      ui.confirmReopen = true;
      render();
      break;
    case 'reopen-cancel':
      ui.confirmReopen = false;
      render();
      break;
    case 'reopen-confirm': {
      ui.confirmReopen = false;
      const what = invalidate(p, 'componentSet');
      toast(what ? `Reopened ${what} — review and approve again` : 'Components reopened');
      render();
      break;
    }
    case 'approve-golden':
      approveStage(p, 'components');
      toast(`Button approved — the remaining components build in batches`);
      go('docs', p);
      break;
    case 'doc-page':
      ui.docPage = arg;
      render();
      break;
    case 'apply-term': {
      const from = (document.getElementById('term-from') as HTMLInputElement | null)?.value.trim() ?? '';
      const to = (document.getElementById('term-to') as HTMLInputElement | null)?.value.trim() ?? '';
      if (!from || !to || from.toLowerCase() === to.toLowerCase()) return toast('Enter the word to replace and its replacement');
      const n = S.termCount(p, from);
      p.terms = [...(p.terms ?? []), { from, to }];
      p.approved = p.approved.filter((x) => x !== 'docs' && x !== 'handoff');
      p.published = false;
      render();
      toast(n ? `“${from}” → “${to}” applied to all docs (${n} change${n === 1 ? '' : 's'})` : `No “${from}” in the docs yet — the rule applies to future pages`);
      break;
    }
    case 'undo-term':
      p.terms = (p.terms ?? []).filter((_, i) => String(i) !== arg);
      render();
      break;
    case 'approve-docs':
      approveStage(p, 'docs');
      toast('Docs approved — ready for handoff');
      go('handoff', p);
      break;
    case 'publish':
      p.published = true;
      approveStage(p, 'handoff');
      render();
      toast(`${p.client} v1.0 published`);
      break;
    case 'play': {
      ui.ball = !ui.ball;
      const ball = document.querySelector<HTMLElement>('#track i');
      if (ball) ball.style.left = ui.ball ? 'calc(100% - 32px)' : '8px';
      break;
    }
  }
  if (isUplift(p)) upliftAction(p, t.dataset.action ?? '', arg);
});

// ---------------------------------------------------------------- new project
/** Re-render the choose-mode screen without losing the typed client name. */
function keepClientName(fn: () => void): void {
  const v = (document.getElementById('new-client') as HTMLInputElement | null)?.value ?? '';
  fn();
  const el = document.getElementById('new-client') as HTMLInputElement | null;
  if (el) el.value = v;
}
function create(): void {
  const name = (document.getElementById('new-client') as HTMLInputElement | null)?.value.trim() ?? '';
  if (!name) {
    toast('Enter the client’s name');
    document.getElementById('new-client')?.focus();
    return;
  }
  const q = newProject(state, name, ui.newMode);
  if (ui.newMode === 'uplift') {
    go('connect', q);
    toast(`${q.client} uplift created — connect their library`);
  } else {
    go('details', q);
    toast('New project created from the DS Studio base');
  }
}

// ---------------------------------------------------------------- uplift
type UP = Project & { uplift: NonNullable<Project['uplift']> };
let scanTimer = 0;
let applyTimer = 0;
const BATCH_MS = 600;

function upliftAction(p: UP, action: string, arg: string): void {
  const u = p.uplift;
  switch (action) {
    case 'start-scan': {
      if (ui.scanPct !== null) return;
      const file = (document.getElementById('up-file') as HTMLInputElement | null)?.value.trim();
      if (file) u.file = file;
      u.connected = true;
      ui.scanPct = 0;
      render();
      clearInterval(scanTimer);
      scanTimer = window.setInterval(() => {
        ui.scanPct = Math.min(100, (ui.scanPct ?? 0) + 10);
        if (ui.scanPct >= 100) {
          clearInterval(scanTimer);
          ui.scanPct = null;
          u.scanned = true;
          p.updated = 'just now';
          toast(`Scan complete — ${SAMPLE_SCAN.findings.length} findings in the gap report`);
          if (parse().p?.id === p.id) go('report', p);
          else save(state);
          return;
        }
        if (parse().p?.id === p.id && parse().route === 'connect') render();
      }, 140);
      return;
    }
    case 'map-pick': {
      const [id, to] = arg.split('|');
      if (!id || !to || u.planApproved) return;
      u.decisions = { ...u.decisions, [id]: to };
      p.updated = 'just now';
      return render();
    }
    case 'map-reset': {
      if (u.planApproved) return;
      const { [arg]: _, ...rest } = u.decisions;
      u.decisions = rest;
      return render();
    }
    case 'approve-plan': {
      if (u.planApproved) return;
      const c = planCounts(SAMPLE_SCAN, u.decisions);
      u.planApproved = true;
      u.paused = false;
      p.updated = 'just now';
      toast(c.needs ? `Plan approved — ${c.needs} undecided value${c.needs === 1 ? ' stays' : 's stay'} unchanged` : 'Plan approved — applying in batches');
      go('apply', p);
      tickApply();
      return;
    }
    case 'apply-pause':
      u.paused = !u.paused;
      toast(u.paused ? 'Paused after the current batch' : 'Resumed');
      render();
      tickApply();
      return;
    case 'apply-undo':
      if (!u.applied) return;
      u.applied -= 1;
      u.paused = true;
      toast(`Batch ${u.applied + 1} rolled back — paused`);
      return render();
    case 'up-publish':
      if (!progress(SAMPLE_SCAN, u.applied).finished) return;
      u.published = true;
      p.published = true;
      p.updated = 'just now';
      render();
      toast(`${u.duplicate} published`);
      return;
  }
}

/** Advances every running uplift one verified batch at a time. */
function tickApply(): void {
  clearTimeout(applyTimer);
  const running = state.projects.filter((q): q is UP => isUplift(q) && q.uplift.planApproved && !q.uplift.paused && !progress(SAMPLE_SCAN, q.uplift.applied).finished);
  if (!running.length) return;
  applyTimer = window.setTimeout(() => {
    for (const q of running) {
      if (q.uplift.paused) continue;
      q.uplift.applied += 1;
      q.updated = 'just now';
      if (progress(SAMPLE_SCAN, q.uplift.applied).finished) toast(`${q.client}: all batches applied and verified`);
    }
    const here = parse();
    if (!here.p ? here.route === 'projects' : running.some((q) => q.id === here.p?.id) && (here.route === 'apply' || ui.drawer)) render();
    else save(state);
    tickApply();
  }, BATCH_MS);
}
// Drag a ranked source row onto another to change its trust.
const ROW_TYPE = 'application/x-ds-source';
let dragging: string | null = null;
const rowAt = (e: Event) => (e.target as HTMLElement).closest<HTMLElement>('[data-drag]');
const clearDropMarks = () => root.querySelectorAll('.dropto').forEach((el) => el.classList.remove('dropto'));
root.addEventListener('dragstart', (e) => {
  const row = rowAt(e);
  if (!row || !e.dataTransfer || (e.target as HTMLElement).closest('input,button,a,label')) return;
  dragging = row.dataset.drag ?? null;
  e.dataTransfer.effectAllowed = 'move';
  e.dataTransfer.setData(ROW_TYPE, dragging ?? '');
  row.classList.add('dragging');
});
root.addEventListener('dragend', () => {
  dragging = null;
  clearDropMarks();
  root.querySelectorAll('.dragging').forEach((el) => el.classList.remove('dragging'));
});
root.addEventListener('dragover', (e) => {
  if (!dragging) return;
  const row = rowAt(e);
  if (!row || row.dataset.drag === dragging) return;
  e.preventDefault();
  clearDropMarks();
  row.classList.add('dropto');
});
root.addEventListener('drop', (e) => {
  if (!dragging) return;
  const row = rowAt(e);
  const p = parse().p;
  const id = dragging;
  dragging = null;
  clearDropMarks();
  if (!row || !p || !row.dataset.drag) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  moveSource(p, id, row.dataset.drag);
});
// Drop files on the "Add a source" card.
root.addEventListener('dragover', (e) => {
  const zone = (e.target as HTMLElement).closest<HTMLElement>('[data-drop]');
  if (!zone || !e.dataTransfer?.types.includes('Files')) return;
  e.preventDefault();
  zone.classList.add('over');
});
root.addEventListener('dragleave', (e) => {
  const zone = (e.target as HTMLElement).closest<HTMLElement>('[data-drop]');
  if (zone && !zone.contains(e.relatedTarget as Node | null)) zone.classList.remove('over');
});
root.addEventListener('drop', (e) => {
  const zone = (e.target as HTMLElement).closest<HTMLElement>('[data-drop]');
  const p = parse().p;
  if (!zone || !p) return;
  e.preventDefault();
  zone.classList.remove('over');
  void addFiles(p, ui.addKind, [...(e.dataTransfer?.files ?? [])]);
});
root.addEventListener('keydown', (e) => {
  const t = e.target as HTMLElement;
  if (e.key === 'Enter' && t.dataset.enter === 'create') {
    e.preventDefault();
    create();
    return;
  }
  if (e.key === 'Enter' && t.dataset.enter === 'add-link') {
    e.preventDefault();
    const p = parse().p;
    if (p) addLink(p);
    return;
  }
  if ((e.key === 'Enter' || e.key === ' ') && t.getAttribute('role') === 'button') {
    e.preventDefault();
    t.click();
  }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && ui.drawer) {
    ui.drawer = false;
    render();
  }
});
window.addEventListener('hashchange', render);
window.addEventListener('popstate', render);
if (!location.hash) history.replaceState(null, '', '#/projects');
render();
tickApply();
