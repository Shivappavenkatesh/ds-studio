/**
 * DS Studio web app — shell, hash router and delegated events.
 * Routes: #/projects · #/<projectId>/<route>
 */

import { badge, btn, esc, icon } from './ui.ts';
import { runProject } from './engine.ts';
import * as S from './screens.ts';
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
  load,
  newProject,
  save,
  type AppState,
  type FTab,
  type Project,
  type Route,
} from './state.ts';

const state: AppState = load();
const ui: S.UIState & { drawer: boolean; ball: boolean } = { previewMode: 'light', drawer: false, ball: false, goldenChannel: null, goldenTab: 'matrix', docPage: 'component-button', docChannel: 'all', notify: 'batch' };
const root = document.getElementById('root') as HTMLElement;

// ---------------------------------------------------------------- routing
const ROUTES = new Set<Route>(['projects', 'details', 'channels', 'intake', 'dna', 'color', 'type', 'space', 'shape', 'motion', 'components', 'golden', 'docs', 'handoff']);
function parse(): { p: Project | null; route: Route } {
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  const p = state.projects.find((x) => x.id === parts[0]) ?? null;
  const r = (parts[1] ?? 'details') as Route;
  if (!p) return { p: null, route: 'projects' };
  return { p, route: ROUTES.has(r) && r !== 'projects' ? r : 'details' };
}
function go(route: Route, p: Project | null = parse().p): void {
  const h = route === 'projects' || !p ? '#/projects' : `#/${p.id}/${route}`;
  if (location.hash !== h) history.pushState(null, '', h);
  render();
  window.scrollTo(0, 0);
}
/** Where a project should open: the first stage still waiting for the designer. */
function resumeRoute(p: Project): Route {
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
    <div class="ws"><b>SN</b><span style="flex:1">Studio Nord</span>${badge('neutral', 'Agency')}</div>
    ${items.map(([ic, l, a], i) => `<button type="button" class="nav ${(i === 1 && onProjects) || (i === 2 && !onProjects) ? 'on' : ''}" ${a === 'soon' ? 'data-action="soon"' : 'data-action="home"'}>${icon(ic, 18)}<span>${l}</span></button>`).join('')}
    <div class="grow"></div>
    <button type="button" class="nav" data-action="soon">${icon('sliders', 18)}<span>Settings</span></button>
    <div class="user"><span class="av">AS</span><span><b style="font-weight:500">Ananya Shah</b><small>Designer · Owner</small></span></div>
  </nav>`;
}

function topbar(p: Project | null, route: Route): string {
  const here = p ? (F_TABS.find((t) => t.id === route) ? `Foundations · ${F_TABS.find((t) => t.id === route)?.label}` : STAGES.find((s) => s.id === ROUTE_STAGE[route])?.label ?? '') : '';
  return `<header class="topbar"><div class="crumb"><span>Studio Nord</span><span>/</span>${p ? `<button type="button" data-action="home">Clients</button><span>/</span><span>${esc(p.client)}</span><span>/</span><b>${esc(here)}</b>` : '<b>Clients</b>'}</div>
    <div class="tright"><span class="search">${icon('search', 16)}Search clients, tokens… <kbd style="font:11px Inter;padding:0 4px;border:1px solid var(--line2);border-radius:4px">⌘K</kbd></span><button type="button" class="btn ghost" style="padding:0 6px" aria-label="Notifications" data-action="soon">${icon('bell', 18)}</button><span class="av">AS</span></div></header>`;
}

function mobilenav(p: Project | null, route: Route): string {
  const links: [string, string][] = p ? [['projects', 'Clients'], ...STAGES.map((s) => [s.route, s.label] as [string, string])] : [['projects', 'Clients']];
  return `<nav class="mobilenav" aria-label="Steps">${links.map(([r, l]) => `<button type="button" class="btn ${ROUTE_STAGE[r as Route] === ROUTE_STAGE[route] ? 'pri' : ''}" style="height:32px" data-route="${r}">${esc(l)}</button>`).join('')}</nav>`;
}

function projectHeader(p: Project, route: Route): string {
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
  const out = runProject(p);
  switch (route) {
    case 'details': return S.details(p);
    case 'channels': return S.channels(p, out);
    case 'intake': return S.intake(p, out);
    case 'dna': return S.dna(p, out);
    case 'color': return S.color(p, out, ui);
    case 'type': return S.type(p, out);
    case 'space': return S.space(p, out);
    case 'shape': return S.shape(p, out);
    case 'motion': return S.motion(p, out);
    case 'components': return S.components(p, out);
    case 'golden': return S.golden(p, out, ui);
    case 'docs': return S.docs(p, out, ui);
    case 'handoff': return S.handoff(p, out);
    default: return S.details(p);
  }
}

function render(): void {
  let { p, route } = parse();
  if (p) {
    const st = ROUTE_STAGE[route];
    if (route === 'golden' && !p.planApproved && !p.approved.includes('components')) route = 'components';
    if (st && !canVisit(p, st)) {
      route = resumeRoute(p);
      history.replaceState(null, '', `#/${p.id}/${route}`);
    }
    state.currentId = p.id;
  }
  const v = p ? view(p, route) : S.dashboard(state);
  const isF = F_TABS.some((t) => t.id === route);
  const sub = isF && p ? S.subnav(p, route as FTab) : v.sub;
  const body = p
    ? `<div class="body ${sub ? 'sub' : ''} ${v.panel ? '' : 'wide'}">${sub ? `<nav class="subnav" aria-label="${isF ? 'Foundations' : 'Section'}">${sub}</nav>` : ''}<main class="canvas">${v.main}</main>${v.panel ? `<aside class="panel">${v.panel}</aside>` : ''}</div>`
    : `<div class="body wide"><main class="canvas">${v.main}</main></div>`;
  root.innerHTML = `<div class="app">${sidebar(!p)}<div class="mainc">${topbar(p, route)}${mobilenav(p, route)}${p ? projectHeader(p, route) : ''}${body}</div></div>${ui.drawer && p ? S.activity(p, runProject(p)) : ''}`;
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

root.addEventListener('change', (e) => {
  const el = e.target as HTMLInputElement | HTMLSelectElement;
  const key = el.dataset.k;
  const p = parse().p;
  if (!key || !p) return;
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
    } else if (k === 'goldenChannel' || k === 'goldenTab' || k === 'docChannel' || k === 'notify') {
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
    case 'new': {
      const q = newProject(state);
      go('details', q);
      toast('New project created from the DS Studio base');
      break;
    }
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
      void copy(S.exportText[arg] ?? '', arg === 'ops' ? 'Figma ops' : arg === 'css' ? 'CSS' : arg === 'tokens' ? 'Tokens JSON' : 'Report');
      break;
    case 'start-golden':
      p.planApproved = true;
      p.updated = 'just now';
      toast('Plan accepted — building the golden Button first');
      go('golden', p);
      break;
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
});
root.addEventListener('keydown', (e) => {
  const t = e.target as HTMLElement;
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
