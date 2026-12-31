/**
 * DS Studio web app — shell, hash router and delegated events.
 * Routes: #/projects · #/new · #/<projectId>/<route>
 */

import { badge, btn, esc, icon } from './ui.ts';
import * as S from './mvpScreens.ts';
import * as U from './upliftScreens.ts';
import { SAMPLE_SCAN, UP_STEPS, canOpen as upCanOpen, planCounts, progress, stepDone as upStepDone, upliftResume } from './uplift.ts';
import { SCOPE_MAX, emailSite, normHex, parsePaths, parseImport } from './discovery.ts';
import { FOUNDATIONS, applyFix, foundationCheck } from './foundations.ts';
import { approvalBlock, builders, recordDocs, specFingerprint, type DocPage } from './componentDocs.ts';
import { specById } from './specs.ts';
import { acceptEdit, mergeIncoming, openEdits, rejectEdit, type Incoming } from './figmaEdits.ts';
import { syncState } from './figmaSync.ts';
import { figmaLibrary } from './figma.ts';
import { changelog, release } from './releases.ts';
import { applyGuest, guestLabel, linkState, type GuestState } from './guest.ts';
import {
  MVP_ROUTES,
  ROUTE_STEP,
  STEPS,
  STEP_ROUTE,
  adoptDiscovery,
  captureRequest,
  architectureReport,
  canOpen,
  decide,
  discoveryReport,
  emailsOf,
  hasEmail,
  intakeReady,
  inventoryCsv,
  items,
  addMissed,
  captureLocked,
  groupsOf,
  splitGroup,
  undoSplit,
  confirmClear,
  lockCapture,
  permissionGaps,
  reviewGroup,
  log,
  maturity,
  pilotReport,
  rationalizationReport,
  resume,
  revise,
  sampleDiscovery,
  SAMPLES,
  sendForReview,
  statusOf,
  stepDone,
  undecided,
  type Channel,
  type FigmaSend,
  type MvpRoute,
  type MvpState,
} from './mvp.ts';
import { tokens } from './tokensExport.ts';
import { checkRow, initials, profileUI, profileView, pwChecks, type Me } from './profile.ts';
import { MAX_UPLOADS } from './manualScreens.ts';
import { agents as agentsView } from './agentScreens.ts';
import { peopleUI, peopleView, type PeopleData } from './peopleScreens.ts';
import { LEVELS, approvalOf, canApprove, canEdit, levelFor, roleOf, type Approval, type Person } from './roles.ts';
import { agentOf, agentState, approveAgent, runAgent, runReady, type AgentId } from './agents.ts';
import { PREBUILT, decideFill, fillBlock, fillStatus, fills } from './fills.ts';
import { decideLook, decideMatch, lockMatches, matches, reopenMatches, type Call, type LookChoice } from './matcher.ts';
import { pdfText } from './pdfText.ts';
import { bookLine, readBook } from './bookReader.ts';
import { acceptOpenGaps, addUpload, decideGap, hasManual, manualOf, removeUpload, retagUpload, setSiteScope, startManual, togglePreset, withManual, type GapDecision } from './mvp.ts';
import { SPECS as LIBRARY } from './specs.ts';
import { recordEvidence } from './evidence.ts';
import { KINDS, type Kind } from './discovery.ts';
import { UP_ROUTES, canCreateHere, connectRemote, denied, fetchRemote, flushRemote, onSaveRefused, isMvp, isUplift, load, newProject, reset, save, type AppState, type MP, type Project, type UpRoute } from './state.ts';

type Route = 'projects' | 'new' | 'profile' | 'people' | MvpRoute | UpRoute;
let state: AppState = load();
const blankDraft = (): S.MvpUI['draft'] => ({ client: '', industry: 'Pharma & life sciences', channels: ['web'], brands: [{ id: 'corporate', name: '', area: 'Corporate', hex: '#1F5FA8' }], reviewers: [{ id: 'r1', name: '', role: 'UX Director', scope: ['all'] }] });
const ui: S.MvpUI & U.UpUI & { drawer: boolean; agent: AgentId | null } = {
  agent: null,
  dashFilter: 'all',
  comp: null,
  approveFilter: 'all',
  draft: blankDraft(),
  importError: null,
  drawer: false,
  newMode: 'build',
  scanPct: null,
  planFilter: 'all',
};
const root = document.getElementById('root') as HTMLElement;

// ---------------------------------------------------------------- routing
const isUpRoute = (r: string): r is UpRoute => (UP_ROUTES as string[]).includes(r);
const isMvpRoute = (r: string): r is MvpRoute => (MVP_ROUTES as string[]).includes(r);
function parse(): { p: Project | null; route: Route } {
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  if (parts[0] === 'new') return { p: null, route: 'new' };
  if (parts[0] === 'profile') return { p: null, route: 'profile' };
  if (parts[0] === 'people') return { p: null, route: 'people' };
  const p = state.projects.find((x) => x.id === parts[0]) ?? null;
  if (!p) return { p: null, route: 'projects' };
  const r = parts[1] ?? '';
  if (parts[2] && r === 'component') ui.comp = decodeURIComponent(parts[2]);
  if (r === 'agents') ui.agent = parts[2] !== undefined && /^\d+$/.test(parts[2]) && Number(parts[2]) <= 17 ? (Number(parts[2]) as AgentId) : null;
  return { p, route: isMvpRoute(r) || isUpRoute(r) ? r : 'overview' };
}
function hashFor(route: Route, p: Project | null): string {
  if (route === 'new') return '#/new';
  if (route === 'profile') return '#/profile';
  if (route === 'people') return '#/people';
  if (route === 'projects' || !p) return '#/projects';
  if (route === 'agents' && ui.agent !== null) return `#/${p.id}/agents/${ui.agent}`;
  return route === 'component' && ui.comp ? `#/${p.id}/component/${encodeURIComponent(ui.comp)}` : `#/${p.id}/${route}`;
}
function go(route: Route, p: Project | null = parse().p): void {
  const h = hashFor(route, p);
  if (location.hash !== h) history.pushState(null, '', h);
  render();
  window.scrollTo(0, 0);
}
const resumeRoute = (p: Project): Route => (isUplift(p) ? upliftResume(p.uplift) : isMvp(p) ? resume(p.mvp) : 'overview');

// ---------------------------------------------------------------- shell
/** What the server says about the sign-in (see serve.mjs); null until it answers or when not served. */
let account: Me | null = null;
const served = location.protocol.startsWith('http');
const pui = profileUI();
function sidebar(onProjects: boolean, onProfile = false, onPeople = false): string {
  const myName = account?.name ?? null;
  const items: [string, string, string][] = [
    ['grid', 'Dashboard', 'home'],
    ['users', 'Clients', 'home'],
    ['book', 'Library', 'soon'],
    ['file', 'Reports', 'soon'],
  ];
  return `<nav class="side" aria-label="Main">
    <div class="logo"><i>◆</i>DS Studio</div>
    <button type="button" class="ws" data-action="soon" aria-label="Switch workspace"><b>SN</b><span style="flex:1;text-align:left">Studio Nord</span>${icon('chevron-down', 16)}</button>
    <span class="ov">WORKSPACE</span>
    ${items.map(([ic, l, a], i) => `<button type="button" class="nav ${!onProfile && !onPeople && ((i === 0 && onProjects) || (i === 1 && !onProjects)) ? 'on' : ''}" data-action="${a}">${icon(ic, 18)}<span>${l}</span></button>`).join('')}
    ${roleOf(me().role).people ? `<button type="button" class="nav ${onPeople ? 'on' : ''}" data-route="people" ${onPeople ? 'aria-current="page"' : ''}>${icon('users', 18)}<span>People</span></button>` : ''}
    <div class="grow"></div>
    <button type="button" class="nav ${onProfile ? 'on' : ''}" data-action="profile" ${onProfile ? 'aria-current="page"' : ''}>${icon('sliders', 18)}<span>Settings</span></button>
    ${myName ? `<button type="button" class="user" data-action="profile" aria-label="Your profile: ${esc(myName)}"><span class="av">${esc(initials(myName))}</span><span style="flex:1;min-width:0"><b style="font-weight:500;overflow-wrap:anywhere">${esc(myName)}</b><small>${esc(roleOf(me().role).label)} · Profile &amp; password</small></span>${icon('chevron-right', 16)}</button>` : '<div class="user"><span class="av">AS</span><span><b style="font-weight:500">Ananya Shah</b><small>Design lead · Owner</small></span></div>'}
  </nav>`;
}
function hereLabel(p: Project, route: Route): string {
  if (isUpRoute(route)) return `Uplift · ${UP_STEPS.find((x) => x.id === route)?.label ?? ''}`;
  if (route === 'overview') return 'Overview';
  const st = isMvpRoute(route) ? ROUTE_STEP[route] : null;
  return STEPS.find((s) => s.id === st)?.label ?? '';
}
function topbar(p: Project | null, route: Route): string {
  const sep = `<span class="sep">${icon('chevron-right', 14)}</span>`;
  const crumb = p ? `<button type="button" data-action="home">Clients</button>${sep}<button type="button" data-route="overview">${esc(p.client)}</button>${sep}<b>${esc(hereLabel(p, route))}</b>` : route === 'new' ? `<button type="button" data-action="home">Clients</button>${sep}<b>New client project</b>` : route === 'profile' ? '<b>Profile</b>' : '<b>Clients</b>';
  return `<header class="topbar"><div class="crumb"><span>Studio Nord</span>${sep}${crumb}</div>
    <div class="tright"><span class="search">${icon('search', 16)}Search</span><button type="button" class="btn ghost" style="padding:0 6px" aria-label="Notifications" data-action="soon">${icon('bell', 18)}</button>${account?.name ? `<button type="button" class="av" style="border:0;cursor:pointer" data-action="profile" aria-label="Your profile">${esc(initials(account.name))}</button>` : '<span class="av">AS</span>'}</div></header>`;
}
function mobilenav(p: Project | null, route: Route): string {
  if (!p) return `<nav class="mobilenav" aria-label="Steps"><button type="button" class="btn pri" style="height:32px" data-action="home">Clients</button></nav>`;
  if (isUplift(p)) return `<nav class="mobilenav" aria-label="Steps"><button type="button" class="btn" style="height:32px" data-action="home">Clients</button>${UP_STEPS.map((x) => `<button type="button" class="btn ${x.id === route ? 'pri' : ''}" style="height:32px" data-route="${x.id}" ${upCanOpen(p.uplift, x.id) ? '' : 'disabled'}>${esc(x.label)}</button>`).join('')}</nav>`;
  if (!isMvp(p)) return '';
  const cur = isMvpRoute(route) ? ROUTE_STEP[route] : null;
  return `<nav class="mobilenav" aria-label="Steps"><button type="button" class="btn" style="height:32px" data-action="home">Clients</button>${STEPS.map((s) => `<button type="button" class="btn ${s.id === cur ? 'pri' : ''}" style="height:32px" data-route="${STEP_ROUTE[s.id]}" ${canOpen(p.mvp, s.id) ? '' : 'disabled'}>${esc(s.label)}</button>`).join('')}</nav>`;
}
function upliftHeader(p: Project & { uplift: NonNullable<Project['uplift']> }, route: Route): string {
  const u = p.uplift;
  const steps = UP_STEPS.map((x, i) => {
    const done = upStepDone(u, x.id);
    const cls = x.id === route ? 'cur' : done ? 'done' : '';
    return `${i ? `<span class="sline ${done ? 'done' : ''}"></span>` : ''}<button type="button" class="step ${cls}" data-route="${x.id}" ${upCanOpen(u, x.id) ? '' : 'disabled title="Finish the previous step first"'}><span class="c">${done ? icon('check', 12, 'stroke-width="3"') : i + 1}</span>${x.label}</button>`;
  }).join('');
  return `<section class="ph"><div class="phr"><div class="pht"><span class="cl" style="background:${esc(p.colors.primary)}">${esc(p.client.slice(0, 1))}</span><div><h1>${esc(p.client)} — ${esc(p.project)}</h1><small>${esc(u.file)} · updated ${esc(p.updated)}</small></div>${badge('neutral', 'Phase 2 preview')}</div>
    <div class="btns">${btn('ghost', 'Back to clients', { 'data-action': 'home' })}</div></div>
    <nav class="stepper" aria-label="Uplift steps">${steps}</nav></section>`;
}
/** Your access on this project, when it is less than full: shown above the project. */
function accessNote(p: Project): string {
  if (!account?.accounts) return '';
  const who = me();
  const edit = canEdit(who, p.id);
  const gates = (['gate1', 'gate2', 'gate3', 'deliver'] as Approval[]).filter((a) => canApprove(who, p.id, a));
  if (edit && gates.length === 4) return '';
  const text = !edit ? `You have ${levelLabel(p)} access to this project as ${roleOf(who.role).label}: you can look, but not change it.` : `You can edit this project as ${roleOf(who.role).label}${gates.length ? `, and approve ${gates.map((a) => approvalOf(a).label.split(' · ')[0]?.split(':')[0]).join(', ')}` : ', but not approve its gates'}.`;
  return `<p class="faint" role="note" style="margin:0;padding:8px 24px;border-bottom:1px solid var(--line)">${esc(text)}</p>`;
}
function projectHeader(p: Project, route: Route): string {
  if (isUplift(p)) return upliftHeader(p, route);
  if (!isMvp(p)) return '';
  const m = p.mvp;
  const cur = isMvpRoute(route) ? ROUTE_STEP[route] : null;
  const steps = STEPS.map((s, i) => {
    const done = stepDone(m, s.id);
    const cls = s.id === cur ? 'cur' : done ? 'done' : '';
    return `${i ? `<span class="sline ${done ? 'done' : ''}"></span>` : ''}<button type="button" class="step ${cls}" data-route="${STEP_ROUTE[s.id]}" ${canOpen(m, s.id) ? '' : 'disabled title="Finish the earlier steps first"'}><span class="c">${done ? icon('check', 12, 'stroke-width="3"') : i + 1}</span>${s.label}</button>`;
  }).join('');
  const mat = maturity(m);
  const access = accessNote(p);
  return `${access}<section class="ph"><div class="phr"><div class="pht"><span class="cl" style="background:${esc(p.colors.primary)}">${esc(p.client.slice(0, 1))}</span><div><h1>${esc(p.client)} — ${esc(p.project)}</h1><small>${esc(m.industry)} · ${m.brands.length} brand${m.brands.length === 1 ? "" : "s"} · updated ${esc(p.updated)}</small></div><button type="button" class="badge brand" style="border:0;cursor:pointer" data-route="overview" title="Maturity">${esc(mat.label)}${mat.next && !mat.label.includes('→') ? ` → ${mat.next}` : ''}</button></div>
    <div class="btns">${btn(route === 'agents' ? 'sec' : 'ghost', 'Agents', { 'data-action': 'agent-open', 'data-arg': '', ...(route === 'agents' ? { 'aria-current': 'page' } : {}) }, 'sparkles')}${btn('ghost', 'Activity', { 'data-action': 'activity' }, 'refresh')}${btn('sec', 'Share', { 'data-action': 'soon' }, 'share')}</div></div>
    <nav class="stepper" aria-label="Journey steps">${steps}</nav></section>`;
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
  if (!isMvp(p)) return { main: '' };
  switch (route) {
    case 'agents': return agentsView(p, ui.agent);
    case 'intake': return S.intake(p);
    case 'discover': return S.discover(p, ui);
    case 'consolidate': return S.consolidate(p);
    case 'system': return S.system(p);
    case 'color': return S.color(p);
    case 'type': return S.typography(p);
    case 'space': return S.spacing(p);
    case 'layout': return S.layoutPage(p);
    case 'shape': return S.shapePage(p);
    case 'elevation': return S.elevationPage(p);
    case 'motion': return S.motionPage(p);
    case 'icons': return S.iconsPage(p);
    case 'components': return S.componentsList(p);
    case 'component': return S.componentDetail(p, ui.comp ?? '', ui.docTab);
    case 'brands': return S.brands(p);
    case 'approve': return S.approve(p, ui);
    case 'pilot': return S.pilot(p);
    case 'deliver': return S.deliver(p);
    default: return S.overview(p);
  }
}
function render(): void {
  let { p, route } = parse();
  if (p && isUplift(p)) {
    if (!isUpRoute(route) || !upCanOpen(p.uplift, route)) {
      route = upliftResume(p.uplift);
      history.replaceState(null, '', `#/${p.id}/${route}`);
    }
  } else if (p && isMvp(p)) {
    const st = isMvpRoute(route) ? ROUTE_STEP[route] : null;
    if (isUpRoute(route) || (st && !canOpen(p.mvp, st))) {
      route = resume(p.mvp);
      history.replaceState(null, '', hashFor(route, p));
    }
  }
  state.currentId = p?.id ?? null;
  if (route === 'people' && !ppl.data && !ppl.error && !pplLoading) void loadPeople();
  const v = p ? view(p, route) : route === 'new' ? S.setup(ui) : route === 'profile' ? profileView(account, pui, served) : route === 'people' ? peopleView(ppl, served) : S.dashboard(state, ui.dashFilter);
  const body = `<div class="body ${v.sub ? 'sub' : ''} ${v.panel ? '' : 'wide'}">${v.sub ? `<nav class="subnav" aria-label="Section">${v.sub}</nav>` : ''}<main class="canvas">${v.main}</main>${v.panel ? `<aside class="panel">${v.panel}</aside>` : ''}</div>`;
  root.innerHTML = `<div class="app">${sidebar(!p && route !== 'people', route === 'profile', route === 'people')}<div class="mainc">${topbar(p, route)}${mobilenav(p, route)}${p ? projectHeader(p, route) : ''}${body}</div></div>${ui.drawer && p ? (isUplift(p) ? U.activity(p) : S.activity(p)) : ''}${ui.scopeSite != null && p && isMvp(p) && route === 'intake' ? S.scopeDrawer(p, ui) : ''}`;
  save(state);
  applyRights(p);
  if (p && isMvp(p) && route === 'layout') check320(p.mvp);
  if (p && isMvp(p) && route === 'component' && ui.docTab === 'accessibility' && ui.comp && specById(ui.comp)) checkStress(p.mvp, ui.comp);

  if (route === 'component' && ui.docTab === 'anatomy') placeAnatomy();
}
/** Numbers each part of an anatomy drawing where it actually sits, so the numbers can never drift from the drawing. */
function placeAnatomy(): void {
  requestAnimationFrame(() => {
    for (const fig of document.querySelectorAll<HTMLElement>('[data-anatomy-figure]')) {
      fig.querySelectorAll('.anat-mark').forEach((x) => x.remove());
      fig.style.minHeight = '';
      let ids: string[] = [];
      try { ids = JSON.parse(fig.dataset.anatomyFigure ?? '[]'); } catch { ids = []; }
      // Numbers sit in a row above the drawing, each with a line down to its part, so they never cover it.
      const box = fig.getBoundingClientRect();
      const marks = ids
        .map((id, i) => ({ i, el: fig.querySelector<HTMLElement>(`[data-anatomy="${CSS.escape(id)}"]`) ?? fig.querySelector<HTMLElement>(`[data-part="${CSS.escape(id)}"]`) }))
        .filter((x): x is { i: number; el: HTMLElement } => !!x.el)
        .map((x) => ({ ...x, r: x.el.getBoundingClientRect() }))
        .map((x) => ({ ...x, left: x.r.left - box.left, top: x.r.top - box.top, cx: x.r.left - box.left + Math.min(x.r.width / 2, 24), cy: x.r.top - box.top + Math.min(x.r.height / 2, 12) }));
      // Numbers go in a row above or a column on the left, whichever lets fewer lines cross other parts.
      type Seg = { x1: number; y1: number; x2: number; y2: number };
      const layout = (left: boolean) => {
        const order = [...marks].sort((a, b) => (left ? a.cy - b.cy : a.cx - b.cx) || a.i - b.i);
        let next = 0;
        return order.map((x) => {
          if (left) {
            const by = Math.max(x.cy - 10, next);
            next = by + 24;
            const ly = Math.min(Math.max(by + 10, x.top + 2), x.top + x.r.height - 2);
            const segs: Seg[] = [{ x1: 28, y1: ly, x2: x.left, y2: ly }];
            if (ly !== by + 10) segs.push({ x1: 28, y1: Math.min(ly, by + 10), x2: 28, y2: Math.max(ly, by + 10) });
            return { x, bx: 8, by, segs };
          }
          const bx = Math.max(x.cx - 10, next);
          next = bx + 24;
          return { x, bx, by: 8, segs: [{ x1: bx + 10, y1: 28, x2: bx + 10, y2: x.top }] };
        });
      };
      const crossings = (l: ReturnType<typeof layout>) => l.reduce((n, { x, segs }) => n + marks.filter((o) => o !== x && !o.el.contains(x.el) && segs.some((g) => Math.max(g.x1, g.x2) > o.left + 1 && Math.min(g.x1, g.x2) < o.left + o.r.width - 1 && Math.max(g.y1, g.y2) > o.top + 1 && Math.min(g.y1, g.y2) < o.top + o.r.height - 1)).length, 0);
      const top = layout(false);
      const side = layout(true);
      const chosen = crossings(side) < crossings(top) ? side : top;
      const add = (css: string, text = '') => {
        const el = document.createElement('span');
        el.className = 'anat-mark';
        el.textContent = text;
        el.style.cssText = `position:absolute;pointer-events:none;${css}`;
        fig.append(el);
      };
      // A column of numbers can run past the drawing: the figure grows to hold it.
      fig.style.minHeight = `${Math.ceil(Math.max(0, ...chosen.map((m) => m.by + 28)))}px`;
      for (const { x, bx, by, segs } of chosen) {
        add(`left:${x.left}px;top:${x.top}px;width:${x.r.width}px;height:${x.r.height}px;outline:1px dashed #E5007E;outline-offset:1px;border-radius:2px`);
        for (const g of segs) add(`left:${Math.min(g.x1, g.x2)}px;top:${Math.min(g.y1, g.y2)}px;width:${Math.max(1, Math.abs(g.x2 - g.x1))}px;height:${Math.max(1, Math.abs(g.y2 - g.y1))}px;background:#E5007E`);
        add(`left:${bx}px;top:${by}px;width:20px;height:20px;border-radius:999px;background:#E5007E;color:#fff;font:600 11px/20px system-ui,sans-serif;text-align:center;z-index:2`, String(x.i + 1));
      }
    }
  });
}
/**
 * The Stable checklist's content check: each proof component drawn 320px wide in every brand with its longest content,
 * its optional content left out, and its text at 200%, measured here. A drawing breaks when anything spills sideways,
 * text is cut off, or an empty part still takes up room. The result counts only for the values it was measured on.
 */
function checkStress(m: MvpState, id: string): void {
  requestAnimationFrame(() => {
    const frames = [...document.querySelectorAll<HTMLElement>('[data-stress]')].filter((f) => f.dataset.stress?.startsWith(`${id}|`));
    const s = specById(id);
    if (!frames.length || !s || !m.discovery) return;
    const scrolls = (x: HTMLElement) => ['auto', 'scroll'].includes(getComputedStyle(x).overflowX);
    const broken = (f: HTMLElement) => {
      // Content inside a scroll area (a wide table, a row of tabs) may run past the edge: people scroll to it.
      const inScroller = (x: HTMLElement) => { for (let q = x.parentElement; q && q !== f; q = q.parentElement) if (scrolls(q)) return true; return false; };
      const all = [f, ...f.querySelectorAll<HTMLElement>('*')].filter((x) => !inScroller(x));
      const spills = all.some((x) => x.scrollWidth > x.clientWidth + 1 && !scrolls(x)) || all.some((x) => x.getBoundingClientRect().right > f.getBoundingClientRect().right + 1);
      const cut = all.some((x) => !x.closest('[data-clip-ok]') && getComputedStyle(x).overflowY === 'hidden' && x.scrollHeight > x.clientHeight + 1);
      const empty = [...f.querySelectorAll<HTMLElement>('[data-part]')].some((x) => !x.textContent?.trim() && x.dataset.part !== 'media' && x.getBoundingClientRect().height > 0);
      return spills || cut || empty;
    };
    const failures = frames.filter(broken).map((f) => (f.dataset.stress ?? '').slice(id.length + 1));
    const fp = specFingerprint(m, m.discovery, s);
    const prev = m.checks?.stress?.[id] as { fp?: string; total: number; failures: string[]; at: string } | undefined;
    const same = prev && prev.fp === fp && prev.total === frames.length && prev.failures.join('|') === failures.join('|');
    if (same) return;
    m.checks = { ...m.checks, stress: { ...m.checks?.stress, [id]: { at: new Date().toISOString(), total: frames.length, failures, fp } as { at: string; total: number; failures: string[] } } };
    render();
  });
}
/** Foundation review items among `ids` whose must-pass check fails: they can't be sent or approved. */
function failingFoundations(m: MvpState, ids: string[]): string[] {
  const d = m.discovery;
  const fs = FOUNDATIONS.filter((f) => ids.includes(f.item));
  if (!d || !fs.length) return [];
  const t = tokens(m, d);
  return fs.filter((f) => foundationCheck(m, d, f.id, t).state === 'fail').map((f) => f.item);
}
/**
 * The Layout foundation's must-pass check: every component drawn in a 320px frame, measured in the browser. The
 * result is kept with the project; the page re-renders only when it changes.
 */
function check320(m: MvpState): void {
  requestAnimationFrame(() => {
    const frames = [...document.querySelectorAll<HTMLElement>('[data-w320]')];
    if (!frames.length) return;
    const failures = frames.filter((f) => [f, ...f.querySelectorAll<HTMLElement>('*')].some((x) => x.scrollWidth > x.clientWidth + 1 && getComputedStyle(x).overflowX !== 'auto' && getComputedStyle(x).overflowX !== 'scroll')).map((f) => f.dataset.w320 ?? '');
    const prev = m.checks?.w320;
    const same = prev && prev.total === frames.length && prev.failures.join('|') === failures.join('|');
    m.checks = { ...m.checks, w320: { at: same ? prev.at : new Date().toISOString(), total: frames.length, failures } };
    if (!same) render();
  });
}

// ---------------------------------------------------------------- toast, copy, download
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
    toast('Copy was blocked by the browser');
  }
}
function download(name: string, text: string, type = 'text/plain'): void {
  const url = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const fileSlug = (client: string) => client.toLowerCase().replace(/[^a-z0-9]+/g, '-');
function deliverable(p: MP, id: string): { file: string; text: string; type: string } | null {
  const d = p.mvp.discovery;
  if (d && S.deliverableBlock(p, id)) return null; // nothing goes out that isn't ready, or isn't released
  if (id === 'figma' && d) return { file: `${fileSlug(p.client)}-figma-library.json`, text: JSON.stringify(figmaLibrary(p.id, p.mvp, d, (p.mvp.figma?.version ?? 0) + 1)), type: 'application/json' };
  const x = S.DELIVERABLES.find((y) => y.id === id);
  if (!d || !x) return null;
  const text =
    id === 'discovery' ? discoveryReport(p.client, p.mvp, d)
    : id === 'inventory' ? inventoryCsv(d)
    : id === 'rationalization' ? rationalizationReport(p.client, p.mvp, d)
    : id === 'tokens' ? JSON.stringify(tokens(p.mvp, d), null, 2)
    : id === 'architecture' ? architectureReport(p.client, p.mvp, d)
    : id === 'changelog' ? changelog(p.client, p.mvp)
    : pilotReport(p.client, p.mvp, d);
  return { file: `${p.client.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${x.file}`, text, type: id === 'tokens' ? 'application/json' : id === 'inventory' ? 'text/csv' : 'text/markdown' };
}

// ---------------------------------------------------------------- sample crawl
let crawlTimer = 0;
function tickCrawl(): void {
  clearTimeout(crawlTimer);
  const running = state.projects.filter((q): q is MP => isMvp(q) && !!q.mvp.sample && q.mvp.crawl !== undefined && !q.mvp.discovery);
  if (!running.length) return;
  crawlTimer = window.setTimeout(() => {
    for (const q of running) {
      q.mvp.crawl = Math.min(100, (q.mvp.crawl ?? 0) + 1);
      if (q.mvp.crawl >= 100) {
        q.mvp.discovery = sampleDiscovery(q.mvp.sample ?? '');
        q.updated = 'just now';
        log(q.mvp, `Discovery finished · ${q.mvp.discovery?.pages.length ?? 0} pages`);
        toast(`${q.client}: discovery report ready`);
      }
    }
    const here = parse();
    if (!here.p ? here.route === 'projects' : running.some((q) => q.id === here.p?.id)) render();
    else save(state);
    tickCrawl();
  }, 400);
}

// ---------------------------------------------------------------- capture on the local server
const isServed = () => location.protocol.startsWith('http');
let captureTimer = 0;
async function startCapture(p: MP): Promise<void> {
  const m = p.mvp;
  const gaps = permissionGaps(m);
  if (gaps.length) return toast(gaps[0] ?? 'Record the client’s written permission first');
  const req = captureRequest(m);
  try {
    const res = await fetch('/api/capture/start', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ project: p.id, ...req }) });
    const data = (await res.json()) as { job?: string; error?: string };
    if (!res.ok || !data.job) throw new Error(data.error ?? String(res.status));
    m.capture = { job: data.job, state: 'running', pages: 0, perSite: {}, last: '', startedAt: new Date().toISOString(), max: req.max };
    m.crawl = 0;
    log(m, `Capture started · ${req.sites.length} site${req.sites.length === 1 ? '' : 's'}${req.emails.length ? ` and ${req.emails.length} email source${req.emails.length === 1 ? '' : 's'}` : ''}`);
    p.updated = 'just now';
    render();
    pollCapture(p.id);
  } catch (e) {
    m.capture = { job: '', state: 'failed', pages: 0, perSite: {}, last: '', startedAt: new Date().toISOString(), max: req.max, error: `could not start it (${(e as Error).message}). Is npm run web:serve running?` };
    render();
  }
}
function pollCapture(id: string): void {
  clearTimeout(captureTimer);
  const p = state.projects.find((x): x is MP => x.id === id && isMvp(x));
  const c = p?.mvp.capture;
  if (!p || !c || c.state !== 'running') return;
  captureTimer = window.setTimeout(async () => {
    const here = () => (parse().p?.id === p.id ? render() : save(state));
    try {
      const res = await fetch(`/api/capture/status?job=${encodeURIComponent(c.job)}`);
      if (res.status === 404) {
        c.state = 'failed';
        c.error = 'the DS Studio server restarted while capturing';
        return here();
      }
      const st = (await res.json()) as { state: 'running' | 'done' | 'failed'; pages: number; skipped?: number; last: string; perSite: Record<string, number>; error: string };
      c.pages = st.pages;
      c.last = st.last;
      c.perSite = st.perSite;
      c.skipped = st.skipped;
      if (st.state === 'failed') {
        c.state = 'failed';
        c.error = st.error;
        log(p.mvp, `Capture stopped: ${st.error}`);
        return here();
      }
      if (st.state === 'done') {
        const text = await (await fetch(`/api/capture/result?job=${encodeURIComponent(c.job)}`)).text();
        const r = parseImport(text);
        if (!r.ok) {
          c.state = 'failed';
          c.error = r.error;
          return here();
        }
        const m = p.mvp;
        m.discovery = hasManual(m) ? withManual(m, adoptDiscovery(m, r.discovery)) : adoptDiscovery(m, r.discovery);
        m.crawl = 100;
        delete m.capture;
        p.updated = 'just now';
        log(m, `Capture finished · ${r.discovery.pages.length} pages imported`);
        toast(`${p.client}: discovery report ready · ${r.discovery.pages.length} pages`);
        return here();
      }
      here();
    } catch {
      /* server not reachable right now: try again */
    }
    pollCapture(id);
  }, 1500);
}

// ---------------------------------------------------------------- send to Figma (pairing with the plugin)
async function sendToFigma(p: MP): Promise<void> {
  const m = p.mvp;
  if (!m.discovery) return;
  const prev = m.figma;
  const version = (prev?.version ?? 0) + 1;
  const payload = figmaLibrary(p.id, m, m.discovery, version);
  try {
    // Reusing the code turns this send into an update for the Figma file that is already paired.
    const res = await fetch('/api/figma/push', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ project: `${p.client} — ${p.project}`, payload, code: prev?.code }) });
    if (!res.ok) throw new Error(String(res.status));
    const { code, rev } = (await res.json()) as { code: string; rev: number };
    const sent = Object.fromEntries(payload.components.map((c) => [c.id, c.fp]));
    const update = !!prev && code === prev.code && !!prev.file;
    m.figma = { code, rev, version, ops: payload.summary.total, sentAt: new Date().toISOString(), sent, ...(code === prev?.code && prev.applied ? { applied: prev.applied } : {}), ...(code === prev?.code && prev.file ? { file: prev.file } : {}) };
    log(m, update ? `Sent update ${rev} to Figma (${prev.file})` : `Sent the Figma library (v${version}) · code ${code}`);
    p.updated = 'just now';
    toast(update ? `Update ${rev} sent: the plugin in ${prev.file} will pick it up` : `Library ready for Figma · code ${code}`);
    render();
    pollFigma(p.id);
  } catch {
    toast('Could not reach the DS Studio server. Download the library for the plugin instead.');
  }
}
// While a project is linked to Figma, keep listening: for the plugin's apply report and for edits made in Figma.
const figmaTimers = new Map<string, number>();
function pollFigma(id: string): void {
  clearTimeout(figmaTimers.get(id));
  const p = state.projects.find((x): x is MP => x.id === id && isMvp(x));
  const f = p?.mvp.figma;
  if (!p || !f) return;
  figmaTimers.set(
    id,
    window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/figma/status?code=${encodeURIComponent(f.code)}`);
        if (res.status === 404) return; // the pairing expired: the next send makes a new one
        if (res.ok) {
          const st = (await res.json()) as { pulled: boolean; report: NonNullable<FigmaSend['report']> | null; changes: Incoming[] | null; changesAt: string | null };
          let changed = st.pulled !== !!f.pulled;
          f.pulled = st.pulled;
          // Every new check counts, not just the first: a re-apply or a Verify replaces what the card shows.
          if (st.report && st.report.at !== f.report?.at) {
            f.report = st.report;
            if (st.report.file) f.file = st.report.file;
            const sync = syncState(f);
            // What this send drew is now what Figma has, once the plugin confirms this very update.
            if (sync.id === 'verified' || (sync.id === 'issues' && !st.report.failed)) f.applied = { ...(f.applied ?? {}), ...(f.sent ?? {}) };
            if (sync.id !== 'older') {
              log(p.mvp, `Figma: ${sync.detail}`);
              toast(`${p.client}: ${sync.label.toLowerCase()}`);
            }
            changed = true;
          }
          if (st.changes && st.changesAt && st.changesAt !== f.changesAt && p.mvp.discovery) {
            f.changesAt = st.changesAt;
            const added = mergeIncoming(p.mvp, p.mvp.discovery, st.changes, f.file ?? '', st.changesAt);
            if (added) {
              log(p.mvp, `${added} edit${added === 1 ? '' : 's'} made in Figma to review`);
              toast(`${p.client}: ${added} edit${added === 1 ? '' : 's'} from Figma to review`);
            }
            changed = true;
          }
          if (changed) (parse().p?.id === p.id ? render() : save(state));
        }
      } catch {
        /* server not reachable right now: try again */
      }
      pollFigma(id);
    }, f.report ? 5000 : 2000),
  );
}

// ---------------------------------------------------------------- guest review: decisions made through review links
const guestTimers = new Map<string, number>();
const hasLiveLink = (p: MP) => (p.mvp.guest?.links ?? []).some((l) => linkState(l) === 'live');
/** Takes the server's guest record and applies its decisions, saying who decided what. True when anything changed. */
function takeGuest(p: MP, g: GuestState | null): boolean {
  if (JSON.stringify(g ?? null) === JSON.stringify(p.mvp.guest ?? null)) return false;
  if (g) p.mvp.guest = g;
  else delete p.mvp.guest;
  for (const id of applyGuest(p.mvp)) {
    const d = g?.decisions.find((x) => x.id === id);
    const it = d && items(p.mvp).find((i) => i.id === d.item);
    if (!d || !it) continue;
    log(p.mvp, `${d.by} ${d.ok ? 'approved' : 'requested changes to'} ${guestLabel(it)} (guest link)`);
    toast(`${p.client}: ${d.by} ${d.ok ? 'approved' : 'asked for changes to'} ${guestLabel(it)}`);
  }
  p.updated = 'just now';
  return true;
}
function pollGuest(id: string): void {
  clearTimeout(guestTimers.get(id));
  const p = state.projects.find((x): x is MP => x.id === id && isMvp(x));
  if (!p || !hasLiveLink(p)) return;
  guestTimers.set(
    id,
    window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/guest/state?project=${encodeURIComponent(id)}`);
        if (res.ok && takeGuest(p, ((await res.json()) as { guest: GuestState | null }).guest)) (parse().p?.id === p.id ? render() : save(state));
      } catch {
        /* server not reachable right now: try again */
      }
      pollGuest(id);
    }, 15000),
  );
}
async function guestCall(p: MP, path: string, body: unknown): Promise<{ url?: string; guest?: GuestState; error?: string } | null> {
  // The server makes the link from the saved project: save first, so items just sent for review are included.
  if (!(await flushRemote(state))) {
    toast('Review links need DS Studio running on its server (npm run web:serve)');
    return null;
  }
  try {
    const res = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    const d = (await res.json()) as { url?: string; guest?: GuestState; error?: string };
    if (!res.ok) {
      toast(d.error ?? 'That didn’t work');
      return null;
    }
    return d;
  } catch {
    toast('DS Studio’s server isn’t reachable right now');
    return null;
  }
}

// ---------------------------------------------------------------- new project form
/** Reads the setup form back into the draft so a re-render keeps what was typed. */
function readDraft(): void {
  const d = ui.draft;
  d.client = (document.getElementById('new-client') as HTMLInputElement | null)?.value ?? d.client;
  d.industry = (document.getElementById('new-industry') as HTMLSelectElement | null)?.value ?? d.industry;
  root.querySelectorAll<HTMLElement>('[data-brand-row]').forEach((row) => {
    const b = d.brands[Number(row.dataset.brandRow)];
    if (!b) return;
    const v = (f: string) => row.querySelector<HTMLInputElement>(`[data-bf="${f}"]`)?.value ?? '';
    b.name = v('name');
    b.area = v('area');
    b.hex = normHex(v('hex')) ?? b.hex;
  });
  root.querySelectorAll<HTMLElement>('[data-rev-row]').forEach((row) => {
    const r = d.reviewers[Number(row.dataset.revRow)];
    if (!r) return;
    const v = (f: string) => row.querySelector<HTMLInputElement | HTMLSelectElement>(`[data-rf="${f}"]`)?.value ?? '';
    r.name = v('name');
    r.role = v('role');
    r.scope = [v('scope') || 'all'];
  });
}
const slug = (s: string, taken: string[]) => {
  const base = s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'brand';
  let id = base;
  for (let i = 2; taken.includes(id); i++) id = `${base}-${i}`;
  return id;
};
function create(): void {
  readDraft();
  const d = ui.draft;
  if (!d.client.trim()) {
    toast('Enter the client’s name');
    document.getElementById('new-client')?.focus();
    return;
  }
  const brands = d.brands.filter((b) => b.name.trim());
  if (!brands.length) return toast('Name at least the corporate brand');
  // Brand ids come from names; reviewer scopes pointing at a draft id follow the rename.
  const ids: string[] = [];
  const idMap = new Map<string, string>();
  const finalBrands = brands.map((b) => {
    const id = slug(b.name, ids);
    ids.push(id);
    idMap.set(b.id, id);
    return { ...b, name: b.name.trim(), id };
  });
  const reviewers = d.reviewers.filter((r) => r.name.trim()).map((r, i) => ({ ...r, id: `r${i + 1}`, name: r.name.trim(), scope: r.scope.map((s) => idMap.get(s) ?? s) }));
  const q = newProject(state, d.client, d.industry, finalBrands, reviewers);
  q.mvp.channels = [...d.channels];
  ui.draft = blankDraft();
  toast(`${q.client} created — add their brand books and sites`);
  go('intake', q);
}

// ---------------------------------------------------------------- events
/** `<item id>|<choice>`: ids themselves contain '|' (kind|role), so split at the last one. */
const splitLast = (arg: string): [string, string] => {
  const i = arg.lastIndexOf('|');
  return i < 0 ? [arg, ''] : [arg.slice(0, i), arg.slice(i + 1)];
};
/** Who is adding something by hand: the signed-in account, else a generic name. */
const actor = () => account?.name ?? 'Designer';

// ---------------------------------------------------------------- roles and access (roles.ts)
/** The signed-in person. Without accounts (DS Studio on this machine only) whoever is here owns everything. */
function me(): Person {
  if (!account?.accounts || !account.name) return { name: actor(), role: 'owner' };
  return { name: account.name, role: account.role ?? 'designer', access: account.access ?? {} };
}
const levelLabel = (p: Project) => LEVELS.find((l) => l.id === levelFor(me(), p.id))?.label ?? '';
const viewOnly = (p: Project) => `You have ${levelLabel(p)} access to ${p.client}: you can’t change it.`;
/** Actions that only look, copy or move around: open to anyone who can see the project. */
const READ_ONLY = new Set(['agent-open', 'home', 'open', 'soon', 'profile', 'sign-out-others', 'pw-show', 'activity', 'activity-close', 'open-uplift', 'resume', 'scope-open', 'scope-close', 'discover-tab', 'copy', 'copy-capture', 'download', 'download-all', 'open-comp', 'doc-tab', 'cr-split-open', 'cr-split-cancel', 'people-open', 'people-hide', 'people-copy', 'guest-copy', 'people-add', 'people-reset', 'people-remove']);
const itemApproval = (id: string): Approval => (id.startsWith('c-') ? 'gate3' : 'gate1');
/** The approvals an action records. */
function approvalsOf(action: string, arg: string): Approval[] {
  switch (action) {
    case 'agent-approve': case 'cr-lock': case 'confirm-consolidation': case 'approve-plan': case 'matches-lock': case 'matches-reopen': case 'fill-ok': case 'fill-no': case 'fills-ok-all': return ['review'];
    case 'decide': return [itemApproval(arg)];
    case 'approve-all': return ['gate1', 'gate3'];
    case 'doc-sign': return ['gate3'];
    case 'pilot-sign': case 'deliver': case 'release': case 'up-publish': return ['deliver'];
    default: return [];
  }
}
/** Why the signed-in person may not do this here, or null. */
function blockedReason(action: string, arg: string, p: Project | null): string | null {
  if (READ_ONLY.has(action)) return null;
  const who = me();
  if (!p) return (action === 'create' || action === 'reset-samples') && !roleOf(who.role).create ? `Your role (${roleOf(who.role).label}) can’t start projects.` : null;
  if (!canEdit(who, p.id)) return viewOnly(p);
  const missing = approvalsOf(action, arg).filter((a) => !canApprove(who, p.id, a));
  return missing.length ? `You can’t approve ${approvalOf(missing[0] as Approval).label.split(':')[0]} on ${p.client}. Ask someone who can, or an owner to raise your access.` : null;
}
/** Greys out what the person can't do, with the reason as its tooltip. The server refuses it anyway. */
function applyRights(p: Project | null): void {
  for (const b of root.querySelectorAll<HTMLButtonElement>('button[data-action]')) {
    const why = blockedReason(b.dataset.action ?? '', b.dataset.arg ?? '', p);
    if (why) {
      b.disabled = true;
      b.title = why;
    }
  }
  if (!roleOf(me().role).create)
    for (const b of root.querySelectorAll<HTMLButtonElement>('button[data-route="new"]')) {
      b.disabled = true;
      b.title = `Your role (${roleOf(me().role).label}) can’t start projects.`;
    }
  if (p && !canEdit(me(), p.id)) for (const el of root.querySelectorAll<HTMLInputElement>('.canvas input, .canvas textarea, .canvas select, .panel input, .panel textarea, .panel select')) el.disabled = true;
}

// ---------------------------------------------------------------- people (owners and admins)
const ppl = peopleUI();
let pplLoading = false;
async function loadPeople(): Promise<void> {
  pplLoading = true;
  try {
    const r = await fetch('/api/people', { cache: 'no-store' });
    const d = (await r.json()) as PeopleData & { error?: string };
    if (r.ok) {
      ppl.data = d;
      ppl.error = null;
    } else ppl.error = d.error ?? 'Couldn’t load people.';
  } catch {
    ppl.error = 'Couldn’t reach the DS Studio server.';
  }
  pplLoading = false;
  if (parse().route === 'people') render();
}
async function peopleChange(op: Record<string, unknown>, done: string): Promise<void> {
  try {
    const r = await fetch('/api/people', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(op) });
    const d = (await r.json()) as { ok?: boolean; password?: string; error?: string };
    if (!r.ok || !d.ok) {
      toast(d.error ?? 'That change wasn’t saved.');
    } else {
      if (d.password) ppl.shown = { name: String(op.name), password: d.password, added: op.op === 'add' };
      toast(done);
    }
  } catch {
    toast('Couldn’t reach the DS Studio server.');
  }
  await loadPeople();
  if (op.op !== 'access' && op.name === account?.name) void loadMe();
}
// A save the server refused: say why, and put back the server's copy of those projects.
onSaveRefused((refused) => {
  const first = refused[0];
  const proj = state.projects.find((q) => q.id === first?.id);
  toast(`Not saved${proj ? ` (${proj.client})` : ''}: ${first?.reason ?? ''}`);
  void fetchRemote().then((srv) => {
    if (!srv) return;
    for (const x of refused) {
      const i = state.projects.findIndex((q) => q.id === x.id);
      const theirs = srv.projects.find((q) => q.id === x.id);
      if (i >= 0 && theirs) state.projects[i] = theirs;
      else if (i >= 0 && !theirs) state.projects.splice(i, 1);
    }
    for (const q of srv.projects) if (!state.projects.some((x) => x.id === q.id)) state.projects.push(q);
    render();
  });
});
/**
 * Shrinks a screenshot to at most 960px wide (JPEG) so projects stay small, and reads its main colors: the most
 * common shades, skipping the near-white and near-black of backgrounds and text.
 */
async function readShot(file: File): Promise<{ image: string; colors: string[] }> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 960 / bmp.width, 1600 / bmp.height);
  const cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.round(bmp.width * scale));
  cv.height = Math.max(1, Math.round(bmp.height * scale));
  const cx = cv.getContext('2d') as CanvasRenderingContext2D;
  cx.fillStyle = '#fff';
  cx.fillRect(0, 0, cv.width, cv.height);
  cx.drawImage(bmp, 0, 0, cv.width, cv.height);
  const image = cv.toDataURL('image/jpeg', 0.82);
  const sm = document.createElement('canvas');
  sm.width = 64;
  sm.height = Math.max(1, Math.round((64 * cv.height) / cv.width));
  const sx = sm.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D;
  sx.drawImage(cv, 0, 0, sm.width, sm.height);
  const px = sx.getImageData(0, 0, sm.width, sm.height).data;
  const bins = new Map<number, { n: number; r: number; g: number; b: number }>();
  for (let i = 0; i < px.length; i += 4) {
    const [r, g, b] = [px[i] as number, px[i + 1] as number, px[i + 2] as number];
    const hi = Math.max(r, g, b);
    const lo = Math.min(r, g, b);
    if (hi > 240 && lo > 225) continue; // page background
    if (hi < 28) continue; // black text
    const k = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const x = bins.get(k) ?? { n: 0, r: 0, g: 0, b: 0 };
    x.n++, (x.r += r), (x.g += g), (x.b += b);
    bins.set(k, x);
  }
  const total = (px.length / 4) | 0;
  const hex = (v: number) => Math.round(v).toString(16).padStart(2, '0');
  const colors = [...bins.values()]
    .filter((x) => x.n >= total * 0.01)
    .sort((a, b) => b.n - a.n)
    .map((x) => `#${hex(x.r / x.n)}${hex(x.g / x.n)}${hex(x.b / x.n)}`.toUpperCase())
    .filter((h, i, all) => all.findIndex((o) => close(o, h)) === i)
    .slice(0, 4);
  return { image, colors };
}
/** Two colors a person would call the same. */
function close(a: string, b: string): boolean {
  const v = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  return Math.abs(v(a, 0) - v(b, 0)) + Math.abs(v(a, 1) - v(b, 1)) + Math.abs(v(a, 2) - v(b, 2)) < 48;
}
/** Agent 3's reading of one uploaded brand book. Only what it finds is kept, never the file. */
async function readBookFile(p: MP, id: string, f: File): Promise<void> {
  const pdf = /\.pdf$/i.test(f.name) || f.type === 'application/pdf';
  const text = pdf ? await pdfText(new Uint8Array(await f.arrayBuffer())) : { pages: [], fonts: [], problem: 'Only PDFs are read. Export the brand book as a PDF and upload it again.' };
  const r = readBook(text);
  const m = p.mvp;
  const b = m.books.find((x) => x.id === id);
  if (!b) return;
  b.read = r;
  if (r.pages) b.pages = r.pages;
  const line = bookLine(r);
  log(m, r.problem ? `Couldn’t read ${b.name}: ${r.problem}` : `Read ${b.name}: ${line}`);
  p.updated = 'just now';
  toast(r.problem ? `Couldn’t read ${b.name}` : `Read ${b.name}: ${line}`);
  render();
}

async function addShots(p: MP, files: File[]): Promise<void> {
  const m = p.mvp;
  const spec = (document.getElementById('up-spec') as HTMLSelectElement | null)?.value ?? '';
  const name = (document.getElementById('up-name') as HTMLInputElement | null)?.value.trim() ?? '';
  const note = (document.getElementById('up-note') as HTMLInputElement | null)?.value.trim() ?? '';
  const room = MAX_UPLOADS - manualOf(m).uploads.length;
  const take = files.filter((f) => /^image\/(png|jpeg|webp)$/.test(f.type)).slice(0, Math.max(0, room));
  if (!take.length) return toast(room <= 0 ? `A project holds up to ${MAX_UPLOADS} screenshots` : 'Choose PNG, JPEG or WebP pictures');
  let added = 0;
  for (const [i, f] of take.entries()) {
    try {
      const shot = await readShot(f);
      const label = name ? (take.length > 1 ? `${name} ${i + 1}` : name) : f.name.replace(/\.[a-z0-9]+$/i, '').replace(/[-_]+/g, ' ');
      if (addUpload(m, { spec, name: label, ...(note ? { note } : {}), ...shot, by: actor(), at: new Date().toISOString() })) added++;
    } catch {
      toast(`Couldn’t read ${f.name}`);
    }
  }
  if (!added) return;
  const sname = LIBRARY.find((s) => s.id === spec)?.name ?? 'component';
  log(m, `${actor()} uploaded ${added === 1 ? 'a screenshot' : `${added} screenshots`} of ${sname}`);
  p.updated = 'just now';
  toast(`${added === 1 ? 'Screenshot' : `${added} screenshots`} added as ${sname}${files.length > take.length ? ` (${files.length - take.length} skipped)` : ''}`);
  render();
}

root.addEventListener('change', (e) => {
  const el = e.target as HTMLInputElement;
  const p = parse().p;
  if (el.dataset.peopleRole) return void peopleChange({ op: 'role', name: el.dataset.peopleRole, role: el.value }, `${el.dataset.peopleRole} is now ${roleOf(el.value).label}`);
  if (el.dataset.peopleAccess) {
    const [name, project] = el.dataset.peopleAccess.split('|');
    return void peopleChange({ op: 'access', name, project, level: el.value || null }, 'Access changed');
  }
  if (p && !canEdit(me(), p.id)) return void (toast(viewOnly(p)), render());
  if (p && isMvp(p) && el.dataset.retag) {
    if (retagUpload(p.mvp, el.dataset.retag, el.value)) {
      p.updated = 'just now';
      toast(`Now tagged as ${LIBRARY.find((s) => s.id === el.value)?.name ?? el.value}`);
      render();
    }
    return;
  }
  if (p && isMvp(p) && p.mvp.discovery && (el.dataset.match || el.dataset.matchLook)) {
    const m = p.mvp;
    const d = p.mvp.discovery;
    const why = blockedReason('matches-lock', '', p);
    if (why) return void (toast(why), render());
    const by = actor();
    const [comp, role] = (el.dataset.matchLook ?? '').split('|');
    const err = el.dataset.match
      ? decideMatch(m, d, el.dataset.match, el.value as Call, by)
      : el.value ? decideLook(m, d, comp as string, role as string, el.value as LookChoice, by) : null;
    if (err) toast(err);
    else {
      p.updated = 'just now';
      log(m, el.dataset.match ? `${by} called ${matches(m, d).find((x) => x.comp.id === el.dataset.match)?.comp.name ?? el.dataset.match} ${el.value} at Review B` : `${by} decided “${role}” at Review B`);
    }
    return render();
  }
  if (p && isMvp(p) && el.dataset.upload === 'shot') {
    const files = [...(el.files ?? [])];
    el.value = '';
    void addShots(p, files);
    return;
  }
  if (!p || !isMvp(p) || el.type !== 'file' || !el.dataset.upload) return;
  const files = [...(el.files ?? [])];
  const f = files[0];
  if (!f) return;
  const m = p.mvp;
  if (el.dataset.upload === 'book') {
    const brand = (document.getElementById('book-brand') as HTMLSelectElement | null)?.value ?? m.brands[0]?.id ?? '';
    for (const x of files) {
      const id = `bk${Date.now().toString(36)}${m.books.length}`;
      m.books.push({ id, name: x.name, size: x.size, brand });
      void readBookFile(p, id, x);
    }
    log(m, `Added ${files.length === 1 ? f.name : `${files.length} brand books`}`);
    p.updated = 'just now';
    toast(`${files.length === 1 ? f.name : `${files.length} files`} added as ${m.brands.find((b) => b.id === brand)?.name ?? ''} brand book`);
    render();
    return;
  }
  if (el.dataset.upload === 'book-read' && el.dataset.book) {
    const b = m.books.find((x) => x.id === el.dataset.book);
    if (b && f.name !== b.name) toast(`Reading ${f.name} as ${b.name}`);
    void readBookFile(p, el.dataset.book, f);
    return;
  }
  if (el.dataset.upload === 'capture') {
    void f.text().then((text) => {
      const r = parseImport(text);
      if (!r.ok) {
        ui.importError = r.error;
        return render();
      }
      ui.importError = null;
      m.discovery = hasManual(m) ? withManual(m, adoptDiscovery(m, r.discovery)) : adoptDiscovery(m, r.discovery);
      m.crawl = 100;
      p.updated = 'just now';
      log(m, `Imported capture · ${r.discovery.pages.length} pages`);
      toast(`Imported ${r.discovery.pages.length} pages from ${r.discovery.sites.length} sites`);
      render();
    });
  }
});

function addSite(p: MP): void {
  const raw = (document.getElementById('site-url') as HTMLInputElement | null)?.value.trim() ?? '';
  const type = ((document.getElementById('site-type') as HTMLSelectElement | null)?.value ?? 'corporate') as MP['mvp']['sites'][number]['type'];
  const brand = (document.getElementById('site-brand') as HTMLSelectElement | null)?.value ?? '';
  let url: URL;
  try {
    url = new URL(raw.includes('://') ? raw : `https://${raw}`);
    if (!url.hostname.includes('.')) throw new Error('host');
  } catch {
    return toast('Enter a web address, like hcp.brand.com');
  }
  const clean = `${url.protocol}//${url.host}${url.pathname.replace(/\/+$/, '')}`;
  if (p.mvp.sites.some((s) => s.url === clean)) return toast('That site is already listed');
  p.mvp.sites.push({ url: clean, type, brand });
  p.updated = 'just now';
  render();
  document.getElementById('site-url')?.focus();
}
function addEmail(p: MP): void {
  const src = (document.getElementById('email-src') as HTMLInputElement | null)?.value.trim() ?? '';
  const brand = (document.getElementById('email-brand') as HTMLSelectElement | null)?.value ?? p.mvp.brands[0]?.id ?? '';
  if (!src) return toast('Enter a folder, an .html file or a view-in-browser link');
  if (src.includes(',')) return toast('Paths with commas are not supported by the capture tool');
  const list = emailsOf(p.mvp);
  if (list.some((x) => x.src === src && x.brand === brand)) return toast('Already listed');
  p.mvp.emails = [...list, { id: `em${Date.now().toString(36)}`, src, brand }];
  p.updated = 'just now';
  render();
  document.getElementById('email-src')?.focus();
}
function addOpt(p: MP): void {
  const name = (document.getElementById('opt-name') as HTMLInputElement | null)?.value.trim() ?? '';
  const kind = ((document.getElementById('opt-kind') as HTMLSelectElement | null)?.value ?? 'uikit') as 'uikit' | 'docs' | 'library';
  if (!name) return toast('Name the file or paste its link');
  p.mvp.optional.push({ id: `o${Date.now().toString(36)}`, kind, name });
  render();
}

/** Closes the crawl-scope drawer and puts focus back on the site's Scope button. */
function closeScope(): void {
  const i = ui.scopeSite;
  ui.scopeSite = null;
  ui.scopeError = null;
  ui.scopeDraft = null;
  render();
  if (i != null) document.querySelector<HTMLElement>(`[data-action="scope-open"][data-arg="${i}"]`)?.focus();
}
/** Reads the scope drawer and saves it to the site, or shows what's wrong. */
function saveScope(p: MP): void {
  const m = p.mvp;
  const i = ui.scopeSite ?? -1;
  const val = (id: string) => (document.getElementById(id) as HTMLInputElement | null)?.value ?? '';
  const inc = parsePaths(val('scope-include'));
  const exc = parsePaths(val('scope-exclude'));
  const all = (document.getElementById('scope-all') as HTMLInputElement | null)?.checked ?? false;
  const max = Number(val('scope-max'));
  const bad = [...inc.bad, ...exc.bad];
  ui.scopeError = bad.length
    ? `Paths start with a slash, like /products/*. Check: ${bad.join(', ')}`
    : !Number.isInteger(max) || max < 1 || max > SCOPE_MAX
      ? `The page limit is a whole number from 1 to ${SCOPE_MAX}.`
      : null;
  if (ui.scopeError) {
    const at = bad.length ? (inc.bad.length ? 'scope-include' : 'scope-exclude') : 'scope-max';
    ui.scopeDraft = { include: val('scope-include'), exclude: val('scope-exclude'), all, max: val('scope-max'), bad: at };
    render();
    return document.getElementById(at)?.focus();
  }
  if (!setSiteScope(m, i, { include: inc.paths, exclude: exc.paths, all, max })) {
    ui.scopeError = 'Discovery has started, so this site’s scope is locked.';
    return render();
  }
  log(m, `${actor()} set the crawl scope of ${m.sites[i]?.url ?? 'a site'}`);
  p.updated = 'just now';
  toast('Scope saved');
  closeScope();
}

root.addEventListener('click', (e) => {
  const t = (e.target as HTMLElement).closest<HTMLElement>('[data-route],[data-action],[data-seg]');
  if (!t || (t as HTMLButtonElement).disabled) return;
  const here = parse();
  const p = here.p;
  if (t.dataset.seg) {
    const k = t.dataset.seg;
    const v = t.dataset.v ?? '';
    if (k === 'dashFilter' || k === 'approveFilter' || k === 'planFilter') (ui as unknown as Record<string, string>)[k] = v;
    render();
    return;
  }
  if (t.dataset.route) {
    if (here.route === 'new') readDraft();
    go(t.dataset.route as Route, p);
    return;
  }
  const arg = t.dataset.arg ?? '';
  const why = t.dataset.action ? blockedReason(t.dataset.action, arg, p) : null;
  if (why) return toast(why);
  switch (t.dataset.action) {
    case 'people-open':
      ppl.open = ppl.open === arg ? null : arg;
      return render();
    case 'people-hide':
      ppl.shown = null;
      return render();
    case 'people-copy':
      return void copy(ppl.shown?.password ?? '', 'Password');
    case 'people-add': {
      const name = (document.getElementById('pp-name') as HTMLInputElement | null)?.value.trim().toLowerCase() ?? '';
      const role = (document.getElementById('pp-role') as HTMLSelectElement | null)?.value ?? 'designer';
      if (!name) return toast('Enter a username');
      return void peopleChange({ op: 'add', name, role }, `Added ${name}`);
    }
    case 'people-reset':
      if (!confirm(`Give ${arg} a new password? They’ll be signed out everywhere.`)) return;
      return void peopleChange({ op: 'reset', name: arg }, `New password for ${arg}`);
    case 'people-remove':
      if (!confirm(`Remove ${arg}’s account? They’ll be signed out and can’t sign in again.`)) return;
      return void peopleChange({ op: 'remove', name: arg }, `Removed ${arg}`);
    case 'agent-open':
      ui.agent = arg === '' ? null : (Number(arg) as AgentId);
      return go('agents', p);
    case 'agent-run':
    case 'agent-approve':
    case 'agents-run-ready': {
      if (!p || !isMvp(p)) return;
      const m = p.mvp;
      const by = actor();
      if (t.dataset.action === 'agents-run-ready') {
        const ran = runReady(m, by);
        log(m, `${by} ran ${ran.length === 1 ? 'one agent' : `${ran.length} agents`}`);
      } else if (t.dataset.action === 'agent-run') {
        const r = runAgent(m, Number(arg) as AgentId, by);
        if (!('blocked' in r)) ui.agent = Number(arg) as AgentId;
      } else if (approveAgent(m, Number(arg) as AgentId, by)) log(m, `${by} approved the ${agentOf(Number(arg) as AgentId).name.toLowerCase()}’s output`);
      p.updated = 'just now';
      save(state);
      return render();
    }
    case 'home':
      ui.drawer = false;
      return go('projects', null);
    case 'open': {
      const q = state.projects.find((x) => x.id === arg);
      if (q) go(resumeRoute(q), q);
      return;
    }
    case 'create':
      return create();
    case 'draft-add-brand':
      readDraft();
      ui.draft.brands.push({ id: `b${Date.now().toString(36)}`, name: '', area: '', hex: '#6B2C91' });
      return render();
    case 'draft-remove-brand':
      readDraft();
      if (ui.draft.brands.length > 1) ui.draft.brands.splice(Number(arg), 1);
      return render();
    case 'draft-channel': {
      readDraft();
      const c = arg as Channel;
      if (c === 'web') return render();
      ui.draft.channels = ui.draft.channels.includes(c) ? ui.draft.channels.filter((x) => x !== c) : [...ui.draft.channels, c];
      return render();
    }
    case 'draft-add-rev':
      readDraft();
      ui.draft.reviewers.push({ id: `r${Date.now().toString(36)}`, name: '', role: '', scope: ['all'] });
      return render();
    case 'draft-remove-rev':
      readDraft();
      ui.draft.reviewers.splice(Number(arg), 1);
      return render();
    case 'reset-samples':
      state = reset();
      toast('Sample clients restored');
      tickCrawl();
      return render();
    case 'soon':
      return toast('Not in this prototype yet');
    case 'profile':
      ui.drawer = false;
      pui.msg = null;
      void loadMe();
      return go('profile', null);
    case 'sign-out-others':
      return void signOutOthers();
    case 'pw-show':
      pui.show = (t as HTMLInputElement).checked;
      for (const i of pwInputs()) if (i) i.type = pui.show ? 'text' : 'password';
      return;
    case 'activity':
      ui.drawer = true;
      return render();
    case 'activity-close':
      ui.drawer = false;
      return render();
    case 'open-uplift': {
      const q = state.projects.find((x) => isUplift(x));
      if (q) go(resumeRoute(q), q);
      return;
    }
  }
  if (!p) return;
  if (isUplift(p)) return upliftAction(p, t.dataset.action ?? '', arg);
  if (!isMvp(p)) return;
  const m = p.mvp;
  const touched = () => {
    p.updated = 'just now';
  };
  switch (t.dataset.action) {
    case 'resume':
      return go(resume(m), p);
    case 'book-remove':
      m.books = m.books.filter((b) => b.id !== arg);
      return render();
    case 'site-remove':
      m.sites.splice(Number(arg), 1);
      ui.scopeSite = null;
      return render();
    case 'scope-open':
      ui.scopeSite = Number(arg);
      ui.scopeError = null;
      ui.scopeDraft = null;
      render();
      return document.getElementById('scope-include')?.focus();
    case 'scope-close':
      return closeScope();
    case 'scope-reset': {
      const i = ui.scopeSite ?? -1;
      if (setSiteScope(m, i, undefined)) log(m, `${actor()} set ${m.sites[i]?.url ?? 'a site'} back to the project’s crawl settings`), touched();
      return closeScope();
    }
    case 'scope-save':
      return saveScope(p);
    case 'discover-tab':
      ui.discoverTab = arg as S.DiscoverTab;
      return render();
    case 'gap-decide': {
      if (!m.discovery) return;
      const v = (t.dataset.v || null) as GapDecision | null;
      if (decideGap(m, m.discovery, arg, v)) {
        log(m, v ? `${actor()} marked ${arg} as ${v === 'out' ? 'out of scope' : 'a known gap'}` : `${actor()} reopened ${arg}`);
        touched();
      }
      return render();
    }
    case 'gap-accept-all': {
      if (!m.discovery) return;
      const k = acceptOpenGaps(m, m.discovery);
      log(m, `${actor()} marked ${k} pages as known gaps`);
      touched();
      toast(`${k} pages listed as known gaps`);
      return render();
    }
    case 'add-site':
      return addSite(p);
    case 'add-opt':
      return addOpt(p);
    case 'channel': {
      if (m.crawl !== undefined || m.discovery || arg === 'web') return render();
      const c = arg as Channel;
      const on = m.channels ?? ['web'];
      m.channels = on.includes(c) ? on.filter((x) => x !== c) : [...on, c];
      touched();
      return render();
    }
    case 'add-email':
      return addEmail(p);
    case 'email-remove':
      m.emails = emailsOf(m).filter((x) => x.id !== arg);
      return render();
    case 'figma-send': {
      const why = S.deliverableBlock(p, 'figma');
      if (why) return toast(why);
      return void sendToFigma(p);
    }
    case 'figma-accept':
    case 'figma-reject': {
      if (!m.discovery) return;
      const msg = t.dataset.action === 'figma-accept' ? acceptEdit(m, m.discovery, arg) : rejectEdit(m, m.discovery, arg);
      touched();
      toast(msg);
      return render();
    }
    case 'figma-accept-all': {
      if (!m.discovery) return;
      const ids = openEdits(m).filter((e) => e.item.startsWith(arg) && !e.locked && !e.structure).map((e) => e.id);
      for (const eid of ids) acceptEdit(m, m.discovery, eid);
      touched();
      toast(`Accepted ${ids.length} edits from Figma: back to review`);
      return render();
    }
    case 'opt-remove':
      m.optional = m.optional.filter((o) => o.id !== arg);
      return render();
    case 'insp':
      m.inspiration = m.inspiration.includes(arg) ? m.inspiration.filter((x) => x !== arg) : [...m.inspiration, arg];
      return render();
    case 'crawl-opt': {
      const on = !m.crawlOpts.includes(arg);
      m.crawlOpts = on ? [...m.crawlOpts, arg] : m.crawlOpts.filter((x) => x !== arg);
      // Crawling every page follows links too; not following links means not crawling every page.
      if (on && arg === 'all-pages' && !m.crawlOpts.includes('links')) m.crawlOpts.push('links');
      if (!on && arg === 'links') m.crawlOpts = m.crawlOpts.filter((x) => x !== 'all-pages');
      return render();
    }
    case 'start-discovery':
      if (!intakeReady(m)) return toast('Add a brand book, and a site or “no website to reference”');
      if (m.noWebsite || !m.sites.length) {
        m.crawl = m.crawl ?? 0;
        log(m, 'Discovery started · screenshots and library presets, no website');
      } else if (m.sample) {
        m.crawl = m.crawl ?? 0;
        log(m, `Crawl started · ${m.sites.length} sites`);
        tickCrawl();
      } else if (isServed() && !m.capture) {
        m.crawl = 0;
        go('discover', p);
        return void startCapture(p);
      } else {
        m.crawl = 0;
        log(m, 'Waiting for the capture');
      }
      touched();
      return go('discover', p);
    case 'capture-start':
      return void startCapture(p);
    case 'no-website':
      m.noWebsite = (t as HTMLInputElement).checked && !m.sites.length;
      return render();
    case 'preset': {
      if (!togglePreset(m, arg, actor())) return render();
      const s = LIBRARY.find((x) => x.id === arg);
      log(m, `${actor()} ${manualOf(m).presets.includes(arg) ? 'picked' : 'removed'} the ${s?.name ?? arg} preset`);
      p.updated = 'just now';
      return render();
    }
    case 'preset-bulk': {
      const want = arg === 'none' ? [] : LIBRARY.filter((s) => s.layer === arg).map((s) => s.id);
      const now = manualOf(m).presets;
      for (const id of arg === 'none' ? [...now] : want.filter((x) => !now.includes(x))) togglePreset(m, id, actor());
      log(m, arg === 'none' ? `${actor()} cleared the library presets` : `${actor()} picked every ${arg} preset`);
      p.updated = 'just now';
      return render();
    }
    case 'upload-remove':
      if (removeUpload(m, arg)) {
        p.updated = 'just now';
        toast('Screenshot removed');
      }
      return render();
    case 'manual-build':
      if (m.capture?.state === 'running') return toast('Wait for the capture to finish, or cancel it');
      if (!startManual(m)) return toast('Add a screenshot or pick a preset first');
      log(m, `Discovery built from ${manualOf(m).uploads.length} screenshots and ${manualOf(m).presets.length} presets`);
      p.updated = 'just now';
      toast('Discovery report ready: review it below');
      return go('discover', p);
    case 'capture-cancel':
      if (m.capture?.job) void fetch(`/api/capture/cancel?job=${encodeURIComponent(m.capture.job)}`, { method: 'POST' });
      delete m.capture;
      log(m, 'Capture cancelled');
      clearTimeout(captureTimer);
      touched();
      return render();
    case 'copy-capture':
      return void copy(S.captureCommand(p), 'Capture command');
    case 'use-sample': {
      // Sample sites built from this project's own brands and sites.
      const hexOf = (brand: string) => m.brands.find((b) => b.id === brand)?.hex ?? '#1F5FA8';
      const sites = m.sites.map((s) => ({ ...s, pages: s.type === 'hcp' ? 38 : s.type === 'patient' ? 50 : s.type === 'support' ? 35 : 22, hex: hexOf(s.brand), font: 'Inter', radius: 6, columns: 12 }));
      if (hasEmail(m)) for (const brand of new Set(emailsOf(m).map((x) => x.brand))) sites.push({ url: emailSite(brand), type: 'email', brand, pages: 8, hex: hexOf(brand), font: 'Inter', radius: 4, columns: 2 });
      SAMPLES[p.id] = { client: p.client, industry: m.industry, brands: m.brands, reviewers: m.reviewers, books: m.books, sites };
      m.sample = p.id;
      m.discovery = sampleDiscovery(p.id);
      m.crawl = 100;
      log(m, 'Filled with sample data (demo)');
      touched();
      toast('Sample data generated — labelled as such in every report');
      return render();
    }
    case 'download': {
      const x = deliverable(p, arg);
      if (x) download(x.file, x.text, x.type);
      else toast(S.deliverableBlock(p, arg) ?? 'Nothing to download yet');
      return;
    }
    case 'download-all':
      for (const d of S.DELIVERABLES) {
        const x = deliverable(p, d.id);
        if (x) download(x.file, x.text, x.type);
      }
      return;
    case 'cr-confirm':
    case 'cr-exclude': {
      if (!m.discovery || captureLocked(m)) return;
      const input = document.getElementById(`cr-name-${arg}`) as HTMLInputElement | null;
      // Only a changed name is a rename.
      const name = input && input.value.trim() !== input.defaultValue.trim() ? input.value : undefined;
      reviewGroup(m, arg, t.dataset.action === 'cr-confirm' ? 'confirmed' : 'excluded', name);
      touched();
      return render();
    }
    case 'cr-split-open':
      ui.splitting = arg;
      return render();
    case 'cr-split-cancel':
      ui.splitting = null;
      return render();
    case 'cr-split': {
      if (!m.discovery || captureLocked(m)) return;
      const ids = [...document.querySelectorAll<HTMLInputElement>('input[name="cr-split-v"]:checked')].map((x) => x.value);
      const name = (document.getElementById('cr-split-name') as HTMLInputElement | null)?.value ?? '';
      const total = groupsOf(m, m.discovery).find((g) => g.id === arg)?.variants.length ?? 0;
      if (!ids.length) return toast('Tick the variants to split off.');
      if (ids.length >= total) return toast('Leave at least one variant in the group. To drop the whole group, exclude it.');
      if (!name.trim()) return toast('Name the new component.');
      const sp = splitGroup(m, m.discovery, arg, ids, name);
      if (!sp) return toast('Could not split this group.');
      ui.splitting = null;
      log(m, `Split ${ids.length} variant${ids.length === 1 ? '' : 's'} into ${sp.name} in the capture review`);
      touched();
      return render();
    }
    case 'cr-unsplit':
      if (undoSplit(m, arg)) log(m, 'Undid a split in the capture review');
      touched();
      return render();
    case 'cr-undo':
      if (m.captureReview && !captureLocked(m)) delete m.captureReview.groups[arg];
      touched();
      return render();
    case 'cr-confirm-clear': {
      if (!m.discovery) return;
      const k = confirmClear(m, m.discovery);
      if (k) log(m, `Confirmed ${k} clear groups in the capture review`);
      touched();
      return render();
    }
    case 'cr-add': {
      const kind = (document.getElementById('cr-kind') as HTMLSelectElement | null)?.value as Kind;
      const name = (document.getElementById('cr-add-name') as HTMLInputElement | null)?.value ?? '';
      const page = (document.getElementById('cr-add-page') as HTMLInputElement | null)?.value ?? '';
      if (!KINDS.includes(kind)) return;
      const a = addMissed(m, kind, name, page);
      if (!a) return toast('Give it a name and the full address of the page it is on');
      log(m, `Added ${a.name}, missed by the capture`);
      touched();
      return render();
    }
    case 'cr-remove-added':
      if (m.captureReview && !captureLocked(m)) m.captureReview.added = m.captureReview.added.filter((a) => a.id !== arg);
      touched();
      return render();
    case 'cr-lock': {
      if (!m.discovery) return;
      const by = (document.getElementById('cr-by') as HTMLInputElement | null)?.value ?? '';
      if (!by.trim()) {
        toast('Add your name: the approval is recorded against it');
        document.getElementById('cr-by')?.focus();
        return;
      }
      if (!lockCapture(m, m.discovery, by)) return toast('Decide every group first');
      log(m, `Capture approved and locked by ${by.trim()}`);
      touched();
      toast('Capture approved: consolidate next');
      return render();
    }
    case 'permission-save': {
      const by = (document.getElementById('perm-by') as HTMLInputElement | null)?.value.trim() ?? '';
      const date = (document.getElementById('perm-date') as HTMLInputElement | null)?.value ?? '';
      if (!by || !date) return toast('Say who gave the permission and when');
      const hcpSites = [...document.querySelectorAll<HTMLInputElement>('[data-perm-site]')].filter((x) => x.checked).map((x) => x.dataset.permSite ?? '');
      m.permission = { by, date, hcpSites };
      log(m, `Capture permission recorded: ${by}, ${date}`);
      touched();
      return render();
    }
    case 'ev-precedent': {
      const [id, src] = splitLast(arg);
      if (!id || !src) return;
      const cur = m.evidence?.[id]?.precedent ?? [];
      recordEvidence(m, id, { precedent: cur.includes(src) ? cur.filter((x) => x !== src) : [...cur, src] });
      touched();
      return render();
    }
    case 'ev-save': {
      const val = (k: string) => (document.getElementById(`ev-${k}-${arg}`) as HTMLInputElement | null)?.value;
      recordEvidence(m, arg, { precedentNote: val('note') ?? '', ...(val('reg') !== undefined ? { regulatory: val('reg') } : {}), research: val('research') ?? '' });
      log(m, 'Evidence recorded');
      touched();
      toast('Evidence saved');
      return render();
    }
    case 'decide-group': {
      const [id, v] = splitLast(arg);
      if (!id || (v !== 'keep' && v !== 'merge')) return;
      m.decisions[id] = v;
      touched();
      return render();
    }
    case 'matches-lock': {
      if (!m.discovery) return;
      if (agentState(m, 6).status === 'out-of-date') return toast('Run the reference matcher again first');
      const err = lockMatches(m, m.discovery, actor());
      if (err) return toast(err);
      log(m, `${actor()} confirmed the library matches (Review B)`);
      touched();
      toast('Library matches confirmed');
      return render();
    }
    case 'fill-ok':
    case 'fill-no': {
      if (!m.discovery) return;
      const ok = t.dataset.action === 'fill-ok';
      const note = (document.getElementById(`fn-${arg}`) as HTMLInputElement | null)?.value ?? '';
      const err = decideFill(m, m.discovery, arg, ok, actor(), { note });
      if (err) {
        toast(err);
        if (!ok) document.getElementById(`fn-${arg}`)?.focus();
        return;
      }
      log(m, `${actor()} ${ok ? 'approved' : 'rejected'} the ${PREBUILT} fill ${arg.replace(/^fill\|/, '')}${ok ? '' : `: ${note.trim()}`}`);
      touched();
      return render();
    }
    case 'fills-ok-all': {
      if (!m.discovery) return;
      const open = fills(m, m.discovery).filter((f) => fillStatus(m, f) === 'open' || fillStatus(m, f) === 'changed');
      if (!open.length || !confirm(`Approve all ${open.length} ${PREBUILT} fills still waiting? Each is recorded as approved by you.`)) return;
      for (const f of open) decideFill(m, m.discovery, f.id, true, actor());
      log(m, `${actor()} approved ${open.length} ${PREBUILT} fills`);
      touched();
      return render();
    }
    case 'matches-reopen':
      if (reopenMatches(m)) {
        log(m, `${actor()} reopened Review B`);
        touched();
      }
      return render();
    case 'confirm-consolidation': {
      if (!m.discovery || undecided(m, m.discovery).length) return toast('Decide every rarely used variant first');
      m.consolidated = true;
      log(m, 'Consolidation confirmed');
      touched();
      toast('Consolidated — the proposed system is drafted');
      return go('system', p);
    }
    case 'open-comp':
      ui.comp = arg;
      ui.docTab = 'overview';
      return go('component', p);
    case 'f-fix':
    case 'f-fix-input': {
      const [item, key, last] = arg.split('|') as [string, string, string];
      const value = t.dataset.action === 'f-fix' ? last : ((document.getElementById(last) as HTMLInputElement | null)?.value ?? '');
      const err = applyFix(m, item, key, value);
      if (err) return toast(err);
      log(m, `Changed ${key.replace(/^var:|@Value$/g, '')} to ${value.trim().toUpperCase()} to pass the ${items(m).find((i) => i.id === item)?.name ?? item} check`);
      touched();
      toast('Changed: the check runs again with the new value');
      return render();
    }
    case 'send': {
      const failing = failingFoundations(m, arg.split(','));
      const held = arg.split(',').filter((id) => id && !failing.includes(id) && fillBlock(m, m.discovery, id));
      if (held.length) toast(fillBlock(m, m.discovery, held[0] as string) as string);
      const ids = arg.split(',').filter((id) => id && !failing.includes(id) && !held.includes(id));
      if (failing.length) toast(`${failing.map((id) => items(m).find((i) => i.id === id)?.name ?? id).join(', ')} ${failing.length === 1 ? 'fails its' : 'fail their'} must-pass check: fix it before sending it for approval`);
      const k = sendForReview(m, ids);
      if (k) {
        log(m, `Sent ${k} item${k === 1 ? '' : 's'} for review`);
        touched();
        toast(`${k} item${k === 1 ? '' : 's'} ready for review`);
      }
      return render();
    }
    case 'decide': {
      const [id, v] = splitLast(arg);
      if (!id) return;
      const it = items(m).find((i) => i.id === id);
      const text = (document.getElementById(`cm-${id}`) as HTMLInputElement | null)?.value.trim() ?? '';
      if (v === 'no' && !text) {
        toast('Say what needs to change');
        document.getElementById(`cm-${id}`)?.focus();
        return;
      }
      if (v === 'ok' && fillBlock(m, m.discovery, id)) return toast(fillBlock(m, m.discovery, id) as string);
      if (v === 'ok' && failingFoundations(m, [id]).length) return toast(`${it?.name ?? id} fails its must-pass check: it can’t be approved until it passes`);
      const block = v === 'ok' && m.discovery ? approvalBlock(m, m.discovery, id, it?.reviewer?.name ?? 'Reviewer') : null;
      if (block) return toast(block);
      decide(m, id, v === 'ok', it?.reviewer?.name ?? 'Reviewer', text || undefined);
      log(m, `${it?.reviewer?.name ?? 'Reviewer'} ${v === 'ok' ? 'approved' : 'requested changes to'} ${it?.name ?? id}`);
      touched();
      if (v === 'ok' && items(m).every((i) => statusOf(m, i.id) === 'approved')) toast(`${p.client} reached M3 Defined`);
      return render();
    }
    case 'doc-tab':
      ui.docTab = arg as DocPage;
      return render();
    case 'doc-save': {
      const [id, page] = arg.split('|') as [string, string];
      const s = specById(id);
      if (!s) return;
      const val = (k: string) => (document.getElementById(`doc-${k}-${id}`) as HTMLTextAreaElement | null)?.value ?? '';
      const fields: Record<string, string[]> = { usage: ['when', 'whenNot', 'dos', 'donts'], handoff: ['devNotes'], accessibility: ['srNotes'], evidence: ['why'] };
      recordDocs(m, s.id, Object.fromEntries((fields[page] ?? []).map((k) => [k, val(k)])), `${page[0]?.toUpperCase()}${page.slice(1)} page edited`);
      log(m, `${s.name}: ${page} page written`);
      touched();
      toast('Saved');
      return render();
    }
    case 'doc-built': {
      const s = specById(arg);
      const by = (document.getElementById(`doc-builtBy-${arg}`) as HTMLInputElement | null)?.value.trim() ?? '';
      if (!s || !by) return toast('Enter the designer’s name');
      recordDocs(m, s.id, { builtBy: by }, `Built by ${by}`);
      touched();
      return render();
    }
    case 'doc-sign': {
      const [id, what] = arg.split('|') as [string, 'visual' | 'mlr'];
      const s = specById(id);
      const by = (document.getElementById(`doc-${what}-${id}`) as HTMLInputElement | null)?.value.trim() ?? '';
      if (!s || !by) return toast('Enter a name');
      if (what === 'mlr' && by.toLowerCase() === (m.docs?.[id]?.builtBy ?? '').toLowerCase()) return toast(`${by} built it: the MLR reviewer must be someone else`);
      recordDocs(m, s.id, { [what]: { by, at: new Date().toISOString() } }, what === 'mlr' ? `MLR sign-off by ${by}` : `Visual check by ${by}`);
      log(m, `${s.name}: ${what === 'mlr' ? 'MLR sign-off' : 'visual check'} recorded by ${by}`);
      touched();
      return render();
    }
    case 'doc-request': {
      const s = specById(arg);
      const v = (k: string) => (document.getElementById(`doc-req-${k}-${arg}`) as HTMLInputElement | null)?.value.trim() ?? '';
      if (!s || !v('by') || !v('why')) return toast('Enter who asked for it and why');
      recordDocs(m, s.id, { request: { by: v('by'), why: v('why') } }, `Requested by ${v('by')}`);
      touched();
      return render();
    }
    case 'p3-designer':
    case 'p3-developer': {
      const dev = t.dataset.action === 'p3-developer';
      const v = (k: string) => (document.getElementById(`p3-${k}`) as HTMLInputElement | null)?.value.trim() ?? '';
      const by = v(dev ? 'dev-by' : 'des-by');
      if (!by || (!dev && !v('des-page'))) return toast(dev ? 'Enter the developer’s name' : 'Enter the designer’s name and the page they built');
      if (builders(m).some((x) => x.toLowerCase() === by.toLowerCase())) return toast(`${by} built one of the components: this needs someone who didn’t`);
      const at = new Date().toISOString();
      m.proofReviews = { ...m.proofReviews, ...(dev ? { developer: { by, at, gaps: (document.getElementById('p3-dev-gaps') as HTMLTextAreaElement | null)?.value ?? '' } } : { designer: { by, at, page: v('des-page'), ok: (document.getElementById('p3-des-ok') as HTMLInputElement | null)?.checked ?? false, notes: v('des-notes') } }) };
      log(m, `${dev ? 'Developer handoff review' : 'Outside designer test'} recorded: ${by}`);
      touched();
      return render();
    }
    case 'guest-link': {
      const r = m.reviewers.find((x) => x.id === arg);
      void guestCall(p, '/api/guest/links', { project: p.id, reviewer: arg }).then((d) => {
        if (!d?.url) return;
        takeGuest(p, d.guest ?? null);
        S.guestShow.v = { project: p.id, reviewer: arg, url: d.url };
        log(m, `Sent ${r?.name ?? 'a reviewer'} a review link`);
        toast(`Link for ${r?.name ?? 'the reviewer'} ready: copy it now`);
        pollGuest(p.id);
        render();
      });
      return;
    }
    case 'guest-revoke':
      void guestCall(p, '/api/guest/revoke', { project: p.id, link: arg }).then((d) => {
        if (!d) return;
        takeGuest(p, d.guest ?? null);
        if (S.guestShow.v?.project === p.id) S.guestShow.v = null;
        log(m, 'Ended a review link');
        toast('Link ended: it no longer opens the review');
        render();
      });
      return;
    case 'guest-copy':
      if (S.guestShow.v) void copy(S.guestShow.v.url, 'Link');
      return;
    case 'approve-all':
      if (!m.sample) return toast('Record each reviewer’s decision: bulk approval is only for sample data');
      for (const it of items(m)) if (statusOf(m, it.id) === 'review') decide(m, it.id, true, it.reviewer?.name ?? 'Reviewer');
      log(m, 'Recorded all pending approvals');
      touched();
      return render();
    case 'revise': {
      revise(m, arg);
      sendForReview(m, [arg]);
      log(m, `Revised and resent ${items(m).find((i) => i.id === arg)?.name ?? arg}`);
      touched();
      toast('Revised and sent back for review');
      return render();
    }
    case 'pilot-pick':
      m.pilot = { page: arg, built: true, checks: [], signed: false };
      log(m, `Pilot page chosen · ${arg}`);
      touched();
      return render();
    case 'pilot-reset':
      m.pilot = undefined;
      return render();
    case 'pilot-check':
      if (!m.pilot) return;
      m.pilot.checks = m.pilot.checks.includes(arg) ? m.pilot.checks.filter((x) => x !== arg) : [...m.pilot.checks, arg];
      return render();
    case 'pilot-sign':
      if (!m.pilot) return;
      m.pilot.signed = true;
      log(m, 'Pilot signed off');
      touched();
      toast('Pilot signed off');
      return render();
    case 'deliver': {
      m.delivered = true;
      p.published = true;
      // Delivery is version 1.0.0: what comes after is compared with it.
      const first = m.discovery && !m.releases?.length ? release(m, m.discovery, actor(), 'First release.') : null;
      log(m, first ? `Deliverables handed over · released ${first.version}` : 'Deliverables handed over');
      touched();
      toast(`${p.client} delivered at M3 Defined${first ? `, version ${first.version}` : ''}`);
      return render();
    }
    case 'release-drop': {
      const notes = root.querySelector<HTMLTextAreaElement>('#release-notes')?.value ?? '';
      if (S.ui_drop.has(p.id)) S.ui_drop.delete(p.id);
      else S.ui_drop.add(p.id);
      render();
      const box = root.querySelector<HTMLTextAreaElement>('#release-notes');
      if (box) box.value = notes;
      return;
    }
    case 'release': {
      if (!m.discovery) return;
      const notes = root.querySelector<HTMLTextAreaElement>('#release-notes')?.value ?? '';
      const r = release(m, m.discovery, actor(), notes, { dropDeprecated: S.ui_drop.has(p.id) });
      S.ui_drop.delete(p.id);
      if (!r) return toast('Nothing to release: no changes since the last version');
      log(m, `Released ${r.version} · ${r.changes.length} change${r.changes.length === 1 ? '' : 's'}`);
      touched();
      toast(`Released ${r.version}${r.figma.renames.length + r.figma.removes.length + r.figma.removeSets.length ? '. Send the Figma library to apply its renames and removals' : ''}`);
      return render();
    }
  }
});

// ---------------------------------------------------------------- uplift (Phase 2 preview)
type UP = Project & { uplift: NonNullable<Project['uplift']> };
let scanTimer = 0;
let applyTimer = 0;
function upliftAction(p: UP, action: string, arg: string): void {
  const u = p.uplift;
  switch (action) {
    case 'start-scan': {
      if (ui.scanPct !== null) return;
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
          if (parse().p?.id === p.id) go('report', p);
          return;
        }
        if (parse().p?.id === p.id) render();
      }, 140);
      return;
    }
    case 'map-pick': {
      const [id, to] = arg.split('|');
      if (!id || !to || u.planApproved) return;
      u.decisions = { ...u.decisions, [id]: to };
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
      toast(c.needs ? `Plan approved — ${c.needs} undecided values stay unchanged` : 'Plan approved — applying in batches');
      go('apply', p);
      tickApply();
      return;
    }
    case 'apply-pause':
      u.paused = !u.paused;
      render();
      tickApply();
      return;
    case 'apply-undo':
      if (!u.applied) return;
      u.applied -= 1;
      u.paused = true;
      return render();
    case 'up-publish':
      if (!progress(SAMPLE_SCAN, u.applied).finished) return;
      u.published = true;
      render();
      toast(`${u.duplicate} published`);
      return;
    case 'copy':
      void copy(U.upExport[arg] ?? '', 'Migration log');
      return;
  }
}
function tickApply(): void {
  clearTimeout(applyTimer);
  const running = state.projects.filter((q): q is UP => isUplift(q) && q.uplift.planApproved && !q.uplift.paused && !progress(SAMPLE_SCAN, q.uplift.applied).finished);
  if (!running.length) return;
  applyTimer = window.setTimeout(() => {
    for (const q of running) if (!q.uplift.paused) q.uplift.applied += 1;
    if (running.some((q) => q.id === parse().p?.id)) render();
    else save(state);
    tickApply();
  }, 600);
}

// ---------------------------------------------------------------- profile
async function loadMe(): Promise<void> {
  if (!served) return;
  try {
    const r = await fetch('/api/me', { cache: 'no-store' });
    if (r.status === 401) return void location.assign('/login');
    if (r.ok) account = (await r.json()) as Me;
  } catch {
    /* offline: the profile says so */
  }
  render();
}
const pwInputs = () => ['pw-current', 'pw-next', 'pw-again'].map((id) => document.getElementById(id) as HTMLInputElement | null);
/** Updates the "New password" checks as you type, without re-rendering (so focus and the typed text stay put). */
function refreshChecks(): void {
  const list = document.getElementById('pw-checks');
  const [, next, again] = pwInputs();
  if (!list || !next || !again) return;
  const rows = pwChecks(list.dataset.name ?? '', Number(list.dataset.min) || 12, next.value, again.value);
  list.innerHTML = rows.map(checkRow).join('');
}
async function changePassword(form: HTMLFormElement): Promise<void> {
  const f = new FormData(form);
  const body = { current: String(f.get('current') ?? ''), next: String(f.get('next') ?? ''), again: String(f.get('again') ?? '') };
  const local = !body.current ? { text: 'Enter your current password.', field: 'current' } : pwChecks(account?.name ?? '', account?.minPassword ?? 12, body.next, body.again).find((c) => !c.ok);
  if (local) {
    const field = 'field' in local ? local.field : local.id === 'match' ? 'again' : 'next';
    const said: Record<string, string> = { len: `Use at least ${account?.minPassword ?? 12} characters.`, name: 'Don’t put your username in your password.', match: 'The two new passwords don’t match.' };
    const text = 'text' in local ? local.text : said[local.id] ?? local.label;
    return showPwError(text, field, body);
  }
  pui.busy = true;
  pui.msg = null;
  render();
  try {
    const r = await fetch('/api/account/password', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    const d = (await r.json().catch(() => ({}))) as { ok?: boolean; error?: string; field?: string; changed?: number };
    pui.busy = false;
    if (r.status === 401) return void location.assign('/login');
    if (!r.ok || !d.ok) return showPwError(d.error ?? 'Couldn’t change the password. Try again.', d.field, body);
    pui.msg = { tone: 'ok', text: 'Password changed. Your other devices are signed out; this one stays signed in.' };
    pui.show = false;
    await loadMe();
  } catch {
    pui.busy = false;
    showPwError('Couldn’t reach the DS Studio server. Check it’s running and try again.', undefined, body);
  }
}
/** Shows an error, keeps what was typed (except a wrong current password) and focuses the field to fix. */
function showPwError(text: string, field: string | undefined, kept: { current: string; next: string; again: string }): void {
  pui.msg = { tone: 'bad', text, field };
  render();
  const [cur, next, again] = pwInputs();
  if (cur) cur.value = field === 'current' ? '' : kept.current;
  if (next) next.value = kept.next;
  if (again) again.value = kept.again;
  refreshChecks();
  ({ current: cur, next, again } as Record<string, HTMLInputElement | null>)[field ?? 'current']?.focus();
}
async function signOutOthers(): Promise<void> {
  try {
    const r = await fetch('/api/account/sign-out-others', { method: 'POST' });
    const d = (await r.json().catch(() => ({}))) as { ended?: number };
    if (!r.ok) return toast('Couldn’t sign out your other devices. Try again.');
    toast(d.ended ? `Signed out of ${d.ended} other device${d.ended === 1 ? '' : 's'}` : 'No other devices were signed in');
    await loadMe();
  } catch {
    toast('Couldn’t reach the DS Studio server');
  }
}
root.addEventListener('submit', (e) => {
  const form = e.target as HTMLFormElement;
  if (form.id !== 'pw-form') return;
  e.preventDefault();
  if (!pui.busy) void changePassword(form);
});
root.addEventListener('input', (e) => {
  if ((e.target as HTMLElement).closest('#pw-form')) refreshChecks();
});

root.addEventListener('keydown', (e) => {
  const t = e.target as HTMLElement;
  const p = parse().p;
  if (e.key === 'Enter' && t.dataset.enter) {
    e.preventDefault();
    const why = blockedReason(t.dataset.enter === 'create' ? 'create' : t.dataset.enter, '', t.dataset.enter === 'create' ? null : p);
    if (why) return toast(why);
    if (t.dataset.enter === 'create') return create();
    if (p && isMvp(p) && t.dataset.enter === 'add-site') return addSite(p);
    if (p && isMvp(p) && t.dataset.enter === 'add-opt') return addOpt(p);
    if (p && isMvp(p) && t.dataset.enter === 'add-email') return addEmail(p);
  }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && ui.scopeSite != null) return closeScope();
  if (e.key === 'Escape' && ui.drawer) {
    ui.drawer = false;
    render();
  }
});
window.addEventListener('popstate', render);
window.addEventListener('hashchange', render);
if (!location.hash) history.replaceState(null, '', '#/projects');
render();
tickCrawl();
tickApply();
// Served by the DS Studio server: its saved projects win over this browser's copy.
void connectRemote(state).then((remote) => {
  if (remote) {
    state = remote;
    if (canCreateHere() && !state.projects.some((q) => q.mode === 'uplift')) state.projects.push(...load().projects.filter((q) => q.mode === 'uplift' && !denied.has(q.id)));
  }
  if (denied.size) state.projects = state.projects.filter((q) => !denied.has(q.id));
  for (const q of state.projects) if (isMvp(q)) pollGuest(q.id); // links made from another browser
  render();
});
if (served) void loadMe();
for (const q of state.projects) if (isMvp(q) && q.mvp.figma) pollFigma(q.id);
for (const q of state.projects) if (isMvp(q)) pollGuest(q.id);
for (const q of state.projects) if (isMvp(q) && q.mvp.capture?.state === 'running') pollCapture(q.id);
