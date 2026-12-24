/**
 * Site capture: opens each client site in headless Chrome (DevTools protocol, no dependencies),
 * follows same-site links breadth-first, and records what every page uses. Output is a
 * CaptureFile ('ds-studio-capture@1') that the web app imports at the Discover step.
 */

import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, readdir, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { elementKey, emailSite, inScope, SCOPE_MAX, type A11yCheck, type CaptureFile, type Kind, type PageAudit, type RawElement, type RawPage, type Shots, type ShotState, type SiteInput, type Skipped } from '../../web/src/discovery.ts';
import { auditPage, extractPage, interact, locate, passHcpGate, probePage, type Extracted } from './extract.ts';

/** HTML email templates for one brand: a folder of .html files, one file, or a view-in-browser link. */
export interface EmailInput {
  src: string;
  brand: string;
}
export interface CaptureOptions {
  sites: SiteInput[];
  emails?: EmailInput[];
  /** Pages per site. */
  max?: number;
  /** Crawl every page: start from the site's sitemap (robots.txt Sitemap lines, /sitemap.xml) as well as its links. */
  sitemap?: boolean;
  /** Small page thumbnails kept in total. */
  thumbs?: number;
  /** Variants photographed in total: the first instance of each, with its states and at mobile width. 0 turns pictures off. */
  components?: number;
  robots?: boolean;
  hcpGate?: boolean;
  chrome?: string;
  timeoutMs?: number;
  onPage?: (url: string, n: number) => void;
  /** Called for each page the crawl could not capture. */
  onSkip?: (k: Skipped) => void;
}

const CHROME_PATHS = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
];
export const findChrome = (given?: string): string | undefined => [given, ...CHROME_PATHS].find((p): p is string => !!p && existsSync(p));

const SKIP = /\.(pdf|zip|docx?|xlsx?|pptx?|jpe?g|png|gif|svg|webp|mp4|mov|mp3|ics|xml|json)$/i;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

// ---------------------------------------------------------------- CDP
class Cdp {
  private id = 0;
  private pending = new Map<number, { ok: (v: unknown) => void; no: (e: Error) => void }>();
  private listeners = new Map<string, ((p: unknown) => void)[]>();
  private ws: WebSocket;
  private constructor(ws: WebSocket) {
    this.ws = ws;
    ws.addEventListener('message', (e) => {
      const msg = JSON.parse(String(e.data)) as { id?: number; result?: unknown; error?: { message: string }; method?: string; params?: unknown };
      if (msg.id !== undefined) {
        const p = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) p?.no(new Error(msg.error.message));
        else p?.ok(msg.result);
      } else if (msg.method) for (const f of this.listeners.get(msg.method) ?? []) f(msg.params);
    });
  }
  static open(url: string): Promise<Cdp> {
    return new Promise((ok, no) => {
      const ws = new WebSocket(url);
      ws.addEventListener('open', () => ok(new Cdp(ws)));
      ws.addEventListener('error', () => no(new Error(`Could not connect to Chrome at ${url}`)));
    });
  }
  send<T = unknown>(method: string, params: Record<string, unknown> = {}): Promise<T> {
    const id = ++this.id;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise<T>((ok, no) => this.pending.set(id, { ok: ok as (v: unknown) => void, no }));
  }
  once(method: string, timeoutMs: number): Promise<boolean> {
    return new Promise((ok) => {
      const t = setTimeout(() => done(false), timeoutMs);
      const f = () => done(true);
      const done = (v: boolean) => {
        clearTimeout(t);
        this.listeners.set(method, (this.listeners.get(method) ?? []).filter((x) => x !== f));
        ok(v);
      };
      this.listeners.set(method, [...(this.listeners.get(method) ?? []), f]);
    });
  }
  /** Runs a self-contained function in the page with one JSON argument. */
  async call<A, T>(fn: (a: A) => T, arg: A): Promise<T> {
    const r = await this.send<{ result: { value: T }; exceptionDetails?: { text: string } }>('Runtime.evaluate', { expression: `(${fn.toString()})(${JSON.stringify(arg)})`, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.text);
    return r.result.value;
  }
  async eval<T>(fn: () => T): Promise<T> {
    const r = await this.send<{ result: { value: T }; exceptionDetails?: { text: string } }>('Runtime.evaluate', { expression: `(${fn.toString()})()`, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.text);
    return r.result.value;
  }
  close(): void {
    this.ws.close();
  }
}

async function launch(chrome: string): Promise<{ proc: ChildProcess; port: number; dir: string }> {
  const dir = await mkdtemp(join(tmpdir(), 'ds-capture-'));
  const proc = spawn(chrome, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${dir}`, '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--hide-scrollbars', '--mute-audio', 'about:blank'], { stdio: 'ignore' });
  for (let i = 0; i < 100; i++) {
    try {
      const port = Number((await readFile(join(dir, 'DevToolsActivePort'), 'utf8')).split('\n')[0]);
      if (port) return { proc, port, dir };
    } catch {
      /* not written yet */
    }
    await wait(100);
  }
  proc.kill();
  throw new Error('Chrome did not start. Set CHROME_PATH to your Chrome or Edge executable.');
}

// ---------------------------------------------------------------- component pictures
/** States worth a picture, by kind. Every web component is also photographed at mobile width. */
const STATES: Partial<Record<Kind, Exclude<ShotState, 'mobile'>[]>> = {
  button: ['hover', 'focus'],
  link: ['hover', 'focus'],
  input: ['hover', 'focus'],
  dropdown: ['hover', 'focus', 'open'],
  checkbox: ['hover', 'focus'],
  tabs: ['hover', 'focus'],
  accordion: ['hover', 'focus', 'open'],
  card: ['hover'],
  navigation: ['focus'],
};
type Box = { x: number; y: number; w: number; h: number; vx: number; vy: number };
const jpeg = (data: string) => `data:image/jpeg;base64,${data}`;
/** The component, cropped with a little room for its focus ring, at most `maxW` wide and 640 tall. */
async function crop(cdp: Cdp, b: Box, vw: number, maxW: number): Promise<string | undefined> {
  const pad = 8;
  const x = Math.max(0, b.x - pad);
  const w = Math.min(b.w + pad * 2, vw - Math.max(0, b.vx - pad));
  const h = Math.min(b.h + pad * 2, 640);
  if (w < 4 || h < 4) return undefined;
  const r = await cdp.send<{ data: string }>('Page.captureScreenshot', { format: 'jpeg', quality: 70, clip: { x, y: Math.max(0, b.y - pad), width: w, height: h, scale: Math.min(1, maxW / w) } }).catch(() => null);
  return r ? jpeg(r.data) : undefined;
}
/** Where it sits on the page: the screen around it, the component outlined. */
async function context(cdp: Cdp, cap: number, b: Box, vw: number, vh: number): Promise<string | undefined> {
  await cdp.call(locate, { cap, outline: true });
  const top = Math.max(0, b.y - b.vy); // the top of the screen, as scrolled
  const r = await cdp.send<{ data: string }>('Page.captureScreenshot', { format: 'jpeg', quality: 60, clip: { x: 0, y: top, width: vw, height: vh, scale: 0.3 } }).catch(() => null);
  await cdp.call(locate, { cap, outline: false });
  return r ? jpeg(r.data) : undefined;
}
async function at(cdp: Cdp, cap: number, scroll = false): Promise<Box | null> {
  const b = await cdp.call(locate, { cap, scroll });
  if (b && scroll) await wait(150);
  return b && scroll ? await cdp.call(locate, { cap }) : b;
}
/** Opens a closed dialog so it can be photographed. */
async function openDialog(cdp: Cdp, cap: number): Promise<Box | null> {
  if (!(await cdp.call(interact, { cap, act: 'open' }))) return null;
  // Opening moves focus into the dialog; the picture shows it at rest.
  await cdp.call(interact, { cap, act: 'blur' });
  await wait(400);
  return at(cdp, cap, true);
}
/** Closes it again: its own close control, then Escape if it is still showing. */
async function closeDialog(cdp: Cdp, cap: number): Promise<void> {
  await cdp.call(interact, { cap, act: 'close' }).catch(() => false);
  await wait(250);
  if (await cdp.call(locate, { cap }).catch(() => null)) {
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    await wait(250);
  }
}
/** Photographs one recorded element: as it is, on the page, and in each state that applies. */
async function photograph(cdp: Cdp, cap: number, kind: Kind, vw: number, vh: number, web: boolean): Promise<{ shots: Shots; states: ShotState[]; opened?: boolean } | null> {
  let b = await at(cdp, cap, true);
  // A closed dialog is photographed open, then closed again.
  if (!b && kind === 'modal') {
    b = await openDialog(cdp, cap);
    if (!b) return null;
    const shots: Shots = { default: await crop(cdp, b, vw, 480), context: await context(cdp, cap, b, vw, vh) };
    await closeDialog(cdp, cap);
    return { shots, states: web ? ['mobile'] : [], opened: true };
  }
  if (!b) return null;
  const shots: Shots = { default: await crop(cdp, b, vw, 360), context: await context(cdp, cap, b, vw, vh) };
  const states = web ? (STATES[kind] ?? []) : [];
  for (const st of states) {
    if (st === 'hover') {
      const t = await cdp.call(interact, { cap, act: 'target' });
      if (typeof t !== 'object') continue;
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: t.vx, y: t.vy });
      await wait(250);
      const nb = await at(cdp, cap);
      if (nb) shots.hover = await crop(cdp, nb, vw, 360);
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 1, y: 1 });
      await wait(100);
    } else if (st === 'focus') {
      // A key press first, so the browser treats the focus as keyboard focus and shows its focus ring.
      await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Shift', code: 'ShiftLeft', windowsVirtualKeyCode: 16 });
      await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Shift', code: 'ShiftLeft', windowsVirtualKeyCode: 16 });
      if (await cdp.call(interact, { cap, act: 'focus' })) {
        await wait(150);
        const nb = await at(cdp, cap);
        if (nb) shots.focus = await crop(cdp, nb, vw, 360);
      }
      await cdp.call(interact, { cap, act: 'blur' });
    } else if (st === 'open') {
      // An accordion opens in place; a dropdown's list may sit outside it, so the crop takes in both.
      const inPlace = kind === 'accordion';
      if (!(await cdp.call(interact, { cap, act: inPlace ? 'toggle' : 'open' }))) continue;
      await wait(350);
      const nb = inPlace ? await at(cdp, cap) : await cdp.call(locate, { cap, popup: true });
      if (nb) shots.open = await crop(cdp, nb, vw, 360);
      await cdp.call(interact, { cap, act: inPlace ? 'toggle' : 'close' });
      await wait(200);
    }
  }
  return { shots, states: web ? [...states, 'mobile'] : [] };
}
const DESKTOP = { width: 1280, height: 800 };
const MOBILE = { width: 375, height: 812 };
/**
 * Pictures for the page's elements whose variant has none yet, while the budget lasts: the first instance of each
 * variant. Web pages are then shown at mobile width and the same elements photographed again.
 */
async function photographPage(cdp: Cdp, elements: (Extracted['elements'][number] & RawElement)[], pictured: Set<string>, budget: { left: number }, vw: number, vh: number, web: boolean): Promise<void> {
  const chosen: typeof elements = [];
  for (const e of elements) {
    const k = elementKey(e);
    if (budget.left <= 0 || pictured.has(k) || e.cap === undefined) continue;
    const got = await photograph(cdp, e.cap, e.kind, vw, vh, web).catch(() => null);
    if (!got?.shots.default) continue;
    e.shots = got.shots;
    e.states = got.states;
    if (got.opened) e.opened = true;
    pictured.add(k);
    budget.left--;
    chosen.push(e);
  }
  if (web && chosen.length) {
    await cdp.send('Emulation.setDeviceMetricsOverride', { ...MOBILE, deviceScaleFactor: 1, mobile: true });
    await wait(500);
    // A page without a viewport tag lays out wider than the phone (980px), and one whose content overflows is zoomed
    // out to fit, as a real phone would show them: pictures are cropped against the width the page really has.
    const lw = Math.max(MOBILE.width, await cdp.eval(() => Math.max(document.documentElement.clientWidth, innerWidth, document.documentElement.scrollWidth)).catch(() => MOBILE.width));
    for (const e of chosen) {
      const b = e.opened ? await openDialog(cdp, e.cap as number).catch(() => null) : await at(cdp, e.cap as number, true).catch(() => null);
      if (b && e.shots) e.shots.mobile = await crop(cdp, b, lw, MOBILE.width);
      if (e.opened) await closeDialog(cdp, e.cap as number);
    }
    await cdp.send('Emulation.setDeviceMetricsOverride', { ...DESKTOP, deviceScaleFactor: 1, mobile: false });
    await wait(300);
  }
}
/** The marker is only for this capture: it never reaches the file. */
const clean = (elements: Extracted['elements']): RawPage['elements'] => elements.map(({ cap: _cap, ...e }) => e) as RawPage['elements'];

// ---------------------------------------------------------------- robots.txt
async function disallowed(origin: string): Promise<string[]> {
  try {
    const res = await fetch(`${origin}/robots.txt`, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) return [];
    const out: string[] = [];
    let applies = false;
    for (const line of (await res.text()).split(/\r?\n/)) {
      const [k, ...rest] = line.split(':');
      const key = (k ?? '').trim().toLowerCase();
      const v = rest.join(':').split('#')[0]?.trim() ?? '';
      if (key === 'user-agent') applies = v === '*';
      else if (key === 'disallow' && applies && v) out.push(v);
    }
    return out;
  } catch {
    return [];
  }
}

/**
 * Every page address a site's sitemaps list: the Sitemap lines in robots.txt, or /sitemap.xml and
 * /sitemap_index.xml. Sitemap indexes are followed, up to 25 files and 5000 addresses. Off-site addresses are dropped.
 */
export async function sitemapUrls(origin: string, get: (url: string) => Promise<string | null> = fetchText): Promise<string[]> {
  const robots = (await get(`${origin}/robots.txt`)) ?? '';
  const listed = robots.split(/\r?\n/).map((l) => /^\s*sitemap\s*:\s*(\S+)/i.exec(l)?.[1]).filter((x): x is string => !!x);
  const todo = listed.length ? listed : [`${origin}/sitemap.xml`, `${origin}/sitemap_index.xml`];
  const seen = new Set<string>();
  const pages = new Set<string>();
  for (let files = 0; todo.length && files < 25 && pages.size < 5000; files++) {
    const file = todo.shift() as string;
    if (seen.has(file)) continue;
    seen.add(file);
    const xml = await get(file);
    if (!xml) continue;
    const index = /<sitemapindex[\s>]/i.test(xml);
    for (const m of xml.matchAll(/<loc>\s*(?:<!\[CDATA\[)?\s*([^<\]\s]+)/gi)) {
      const raw = (m[1] ?? '').replace(/&amp;/g, '&');
      let u: URL;
      try {
        u = new URL(raw, origin);
      } catch {
        continue;
      }
      if (u.origin !== origin) continue;
      u.hash = '';
      if (index || /\.xml(\.gz)?$/i.test(u.pathname)) todo.push(u.href);
      else if (pages.size < 5000) pages.add(u.href);
    }
  }
  return [...pages];
}
async function fetchText(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    return res.ok ? await res.text() : null;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------- emails
const slugOf = (s: string) => s.toLowerCase().replace(/\.html?$/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'email';
/** The templates an email source points at, as URLs Chrome can open. */
export async function emailFiles(src: string): Promise<{ url: string; name: string }[]> {
  if (/^https?:\/\//i.test(src)) return [{ url: src, name: slugOf(basename(new URL(src).pathname) || new URL(src).hostname) }];
  const abs = resolve(src);
  const st = await stat(abs).catch(() => null);
  if (!st) throw new Error(`Email source not found: ${src}`);
  if (!st.isDirectory()) return [{ url: pathToFileURL(abs).href, name: slugOf(basename(abs)) }];
  return (await readdir(abs))
    .filter((f) => /\.html?$/i.test(f))
    .sort()
    .map((f) => ({ url: pathToFileURL(join(abs, f)).href, name: slugOf(f) }));
}

/** Runs the accessibility checks in the page. A failure only loses the audit, never the page. */
async function auditOf(cdp: Cdp): Promise<PageAudit | undefined> {
  const r = await cdp.eval(auditPage).catch(() => null);
  if (!r) return undefined;
  return { counts: r.counts as PageAudit['counts'], examples: r.examples.map((e) => ({ check: e.check as A11yCheck, text: e.text })) };
}

// ---------------------------------------------------------------- capture
export async function capture(opts: CaptureOptions): Promise<CaptureFile> {
  const chrome = findChrome(opts.chrome);
  if (!chrome) throw new Error('Chrome or Edge not found. Set CHROME_PATH to the browser executable.');
  const max = opts.max ?? 40;
  const timeout = opts.timeoutMs ?? 20000;
  let thumbsLeft = opts.thumbs ?? 30;
  const budget = { left: opts.components ?? 40 };
  const pictured = new Set<string>();
  const perSiteThumbs = Math.max(1, Math.ceil(thumbsLeft / Math.max(1, opts.sites.length)));
  const { proc, port, dir } = await launch(chrome);
  const pages: RawPage[] = [];
  const skipped: Skipped[] = [];
  /** Records a page the crawl could not capture. The list is capped so a broken site can't flood the file. */
  const skip = (k: Skipped) => {
    if (skipped.length < 300 && !skipped.some((x) => x.url === k.url)) skipped.push(k);
    opts.onSkip?.(k);
  };
  try {
    const target = (await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json()) as { webSocketDebuggerUrl: string };
    const cdp = await Cdp.open(target.webSocketDebuggerUrl);
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', { ...DESKTOP, deviceScaleFactor: 1, mobile: false });
    for (const site of opts.sites) {
      const start = new URL(site.url.includes('://') ? site.url : `https://${site.url}`);
      const prefix = start.pathname.replace(/\/+$/, '');
      const blocked = opts.robots === false ? [] : await disallowed(start.origin);
      // The site's own scope wins over the project's settings.
      const scope = site.scope;
      const siteMax = Math.max(1, Math.min(SCOPE_MAX, scope?.max ?? (scope?.all ? SCOPE_MAX : max)));
      const wanted = (path: string) => (!prefix || path.startsWith(prefix)) && inScope(scope, path);
      const queue = [start.href];
      const visited = new Set<string>();
      if (scope?.all ?? opts.sitemap) for (const u of await sitemapUrls(start.origin)) if (wanted(new URL(u).pathname) && !queue.includes(u)) queue.push(u);
      let gate = site.type !== 'hcp' || opts.hcpGate === false;
      let kept = 0;
      let thumbs = 0;
      while (queue.length && kept < siteMax) {
        const url = queue.shift() as string;
        if (visited.has(url)) continue;
        visited.add(url);
        const u = new URL(url);
        if (SKIP.test(u.pathname)) continue;
        if (blocked.some((b) => u.pathname.startsWith(b))) {
          skip({ url, reason: 'robots' });
          continue;
        }
        // The home page is always opened, for its links, but kept only when it is in scope.
        const keep = url === start.href ? wanted(u.pathname) : true;
        const loaded = cdp.once('Page.loadEventFired', timeout);
        const nav = await cdp.send<{ errorText?: string }>('Page.navigate', { url }).catch((e: Error) => ({ errorText: e.message }));
        if (nav.errorText) {
          skip({ url, reason: /TIMED_OUT/.test(nav.errorText) ? 'timeout' : 'error', detail: nav.errorText });
          continue;
        }
        const ok = await loaded;
        await wait(700);
        if (!gate && (await cdp.eval(passHcpGate).catch(() => false))) {
          gate = true;
          await cdp.once('Page.loadEventFired', 4000);
          await wait(700);
        }
        const probe = await cdp.eval(probePage).catch(() => ({ status: 0, login: false }));
        if (probe.status >= 400) {
          skip({ url, reason: probe.status === 401 ? 'login' : probe.status === 404 || probe.status === 410 ? 'missing' : probe.status >= 500 ? 'error' : 'blocked', status: probe.status });
          continue;
        }
        const finalUrl = await cdp.eval(() => location.href).catch(() => url);
        const fu = new URL(finalUrl);
        if (fu.origin !== start.origin) {
          skip({ url, reason: 'offsite', detail: fu.host });
          continue;
        }
        if (probe.login && url !== start.href) {
          skip({ url, reason: 'login' }); // Served as 200: the status says nothing here.
          continue;
        }
        let x: Extracted;
        try {
          x = await cdp.eval(extractPage);
        } catch (e) {
          skip({ url, reason: ok ? 'unreadable' : 'timeout', detail: ok ? (e as Error).message.slice(0, 120) : `No load event within ${Math.round(timeout / 1000)} seconds` });
          continue;
        }
        fu.hash = '';
        fu.search = '';
        const queueLinks = () => {
          for (const l of x.links) {
            const lu = new URL(l);
            lu.hash = '';
            if (lu.origin === start.origin && wanted(lu.pathname) && !visited.has(lu.href) && !queue.includes(lu.href)) queue.push(lu.href);
          }
        };
        if (!keep || !wanted(fu.pathname)) {
          queueLinks();
          continue;
        }
        const a11y = await auditOf(cdp);
        let thumb: string | undefined;
        if (thumbsLeft > 0 && thumbs < perSiteThumbs) {
          const shot = await cdp.send<{ data: string }>('Page.captureScreenshot', { format: 'jpeg', quality: 55, clip: { x: 0, y: 0, width: 1280, height: 800, scale: 0.25 } }).catch(() => null);
          if (shot) {
            thumb = `data:image/jpeg;base64,${shot.data}`;
            thumbs++;
            thumbsLeft--;
          }
        }
        // The extractor only emits kinds from the discovery vocabulary.
        await photographPage(cdp, x.elements as (Extracted['elements'][number] & RawElement)[], pictured, budget, DESKTOP.width, DESKTOP.height, true);
        const { links: _links, title, ...rest } = x;
        pages.push({ url: fu.href, title, ...rest, elements: clean(rest.elements), ...(thumb ? { thumb } : {}), ...(a11y ? { a11y } : {}) });
        kept++;
        opts.onPage?.(fu.href, pages.length);
        queueLinks();
      }
    }
    // Email templates: each file is one page of the brand's email set; nothing to crawl.
    const emails = opts.emails ?? [];
    if (emails.length) await cdp.send('Emulation.setDeviceMetricsOverride', { width: 700, height: 1000, deviceScaleFactor: 1, mobile: false });
    const perEmailThumbs = Math.max(1, Math.ceil(thumbsLeft / Math.max(1, emails.length)));
    for (const e of emails) {
      const files = await emailFiles(e.src);
      const site = emailSite(e.brand);
      let thumbs = 0;
      for (const file of files.slice(0, max)) {
        let name = file.name;
        for (let i = 2; pages.some((x) => x.url === `${site}/${name}`); i++) name = `${file.name}-${i}`;
        const loaded = cdp.once('Page.loadEventFired', timeout);
        const nav = await cdp.send<{ errorText?: string }>('Page.navigate', { url: file.url }).catch((err: Error) => ({ errorText: err.message }));
        if (nav.errorText) {
          skip({ url: `${site}/${name}`, reason: 'error', detail: nav.errorText });
          continue;
        }
        await loaded;
        await wait(400);
        let x: Extracted;
        try {
          x = await cdp.eval(extractPage);
        } catch (err) {
          skip({ url: `${site}/${name}`, reason: 'unreadable', detail: (err as Error).message.slice(0, 120) });
          continue;
        }
        const a11y = await auditOf(cdp);
        let thumb: string | undefined;
        if (thumbsLeft > 0 && thumbs < perEmailThumbs) {
          const shot = await cdp.send<{ data: string }>('Page.captureScreenshot', { format: 'jpeg', quality: 55, clip: { x: 0, y: 0, width: 700, height: 1000, scale: 0.25 } }).catch(() => null);
          if (shot) {
            thumb = `data:image/jpeg;base64,${shot.data}`;
            thumbs++;
            thumbsLeft--;
          }
        }
        await photographPage(cdp, x.elements as (Extracted['elements'][number] & RawElement)[], pictured, budget, 700, 1000, false);
        const { links: _links, title, ...rest } = x;
        pages.push({ url: `${site}/${name}`, title, ...rest, elements: clean(rest.elements), ...(thumb ? { thumb } : {}), ...(a11y ? { a11y } : {}) });
        opts.onPage?.(`${site}/${name}`, pages.length);
      }
    }
    cdp.close();
  } finally {
    proc.kill();
    await wait(300);
    await rm(dir, { recursive: true, force: true }).catch(() => undefined);
  }
  const emailSites: SiteInput[] = [...new Set((opts.emails ?? []).map((e) => e.brand))].map((brand) => ({ url: emailSite(brand), type: 'email', brand }));
  return { format: 'ds-studio-capture@1', capturedAt: new Date().toISOString(), sites: [...opts.sites, ...emailSites], pages, ...(skipped.length ? { skipped } : {}) };
}
