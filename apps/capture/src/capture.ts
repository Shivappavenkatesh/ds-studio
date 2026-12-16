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
import { emailSite, type CaptureFile, type RawPage, type SiteInput } from '../../web/src/discovery.ts';
import { extractPage, passHcpGate, type Extracted } from './extract.ts';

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
  /** Small page thumbnails kept in total. */
  thumbs?: number;
  robots?: boolean;
  hcpGate?: boolean;
  chrome?: string;
  timeoutMs?: number;
  onPage?: (url: string, n: number) => void;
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

// ---------------------------------------------------------------- capture
export async function capture(opts: CaptureOptions): Promise<CaptureFile> {
  const chrome = findChrome(opts.chrome);
  if (!chrome) throw new Error('Chrome or Edge not found. Set CHROME_PATH to the browser executable.');
  const max = opts.max ?? 40;
  const timeout = opts.timeoutMs ?? 20000;
  let thumbsLeft = opts.thumbs ?? 30;
  const perSiteThumbs = Math.max(1, Math.ceil(thumbsLeft / Math.max(1, opts.sites.length)));
  const { proc, port, dir } = await launch(chrome);
  const pages: RawPage[] = [];
  try {
    const target = (await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json()) as { webSocketDebuggerUrl: string };
    const cdp = await Cdp.open(target.webSocketDebuggerUrl);
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
    for (const site of opts.sites) {
      const start = new URL(site.url.includes('://') ? site.url : `https://${site.url}`);
      const prefix = start.pathname.replace(/\/+$/, '');
      const blocked = opts.robots === false ? [] : await disallowed(start.origin);
      const queue = [start.href];
      const visited = new Set<string>();
      let gate = site.type !== 'hcp' || opts.hcpGate === false;
      let kept = 0;
      let thumbs = 0;
      while (queue.length && kept < max) {
        const url = queue.shift() as string;
        if (visited.has(url)) continue;
        visited.add(url);
        const u = new URL(url);
        if (SKIP.test(u.pathname) || blocked.some((b) => u.pathname.startsWith(b))) continue;
        const loaded = cdp.once('Page.loadEventFired', timeout);
        const nav = await cdp.send<{ errorText?: string }>('Page.navigate', { url }).catch((e: Error) => ({ errorText: e.message }));
        if (nav.errorText) continue;
        await loaded;
        await wait(700);
        if (!gate && (await cdp.eval(passHcpGate))) {
          gate = true;
          await cdp.once('Page.loadEventFired', 4000);
          await wait(700);
        }
        let x: Extracted;
        try {
          x = await cdp.eval(extractPage);
        } catch {
          continue;
        }
        const finalUrl = await cdp.eval(() => location.href);
        const fu = new URL(finalUrl);
        if (fu.origin !== start.origin) continue; // redirected off-site
        fu.hash = '';
        fu.search = '';
        let thumb: string | undefined;
        if (thumbsLeft > 0 && thumbs < perSiteThumbs) {
          const shot = await cdp.send<{ data: string }>('Page.captureScreenshot', { format: 'jpeg', quality: 55, clip: { x: 0, y: 0, width: 1280, height: 800, scale: 0.25 } }).catch(() => null);
          if (shot) {
            thumb = `data:image/jpeg;base64,${shot.data}`;
            thumbs++;
            thumbsLeft--;
          }
        }
        const { links, title, ...rest } = x;
        // The extractor only emits kinds from the discovery vocabulary.
        pages.push({ url: fu.href, title, ...rest, elements: rest.elements as RawPage['elements'], ...(thumb ? { thumb } : {}) });
        kept++;
        opts.onPage?.(fu.href, pages.length);
        for (const l of links) {
          const lu = new URL(l);
          if (lu.origin === start.origin && (!prefix || lu.pathname.startsWith(prefix)) && !visited.has(lu.href) && !queue.includes(lu.href)) queue.push(lu.href);
        }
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
        if (nav.errorText) continue;
        await loaded;
        await wait(400);
        let x: Extracted;
        try {
          x = await cdp.eval(extractPage);
        } catch {
          continue;
        }
        let thumb: string | undefined;
        if (thumbsLeft > 0 && thumbs < perEmailThumbs) {
          const shot = await cdp.send<{ data: string }>('Page.captureScreenshot', { format: 'jpeg', quality: 55, clip: { x: 0, y: 0, width: 700, height: 1000, scale: 0.25 } }).catch(() => null);
          if (shot) {
            thumb = `data:image/jpeg;base64,${shot.data}`;
            thumbs++;
            thumbsLeft--;
          }
        }
        const { links: _links, title, ...rest } = x;
        pages.push({ url: `${site}/${name}`, title, ...rest, elements: rest.elements as RawPage['elements'], ...(thumb ? { thumb } : {}) });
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
  return { format: 'ds-studio-capture@1', capturedAt: new Date().toISOString(), sites: [...opts.sites, ...emailSites], pages };
}
