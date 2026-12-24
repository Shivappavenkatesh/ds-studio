/**
 * Runs inside each captured page (serialised with Function.prototype.toString), so it must be
 * self-contained: no imports, no references to module scope. Returns what the page uses —
 * computed colors, fonts, sizes, spacing, a grid guess, and recognised components with the styles
 * that make each a distinct variant — in the RawPage vocabulary of apps/web/src/discovery.ts.
 */
export interface Extracted {
  title: string;
  colors: Record<string, number>;
  fonts: Record<string, number>;
  sizes: Record<string, number>;
  spacing: Record<string, number>;
  columns?: number;
  elements: {
    kind: string;
    role: string;
    fill?: string;
    border?: string;
    radius?: number;
    size?: number;
    name?: string;
    html?: string;
    styles?: Record<string, string>;
    /** Marker: the element carries data-ds-cap="<cap>" so the capture can find it again to photograph it. */
    cap?: number;
  }[];
  links: string[];
}

export function extractPage(): Extracted {
  const hex = (c: string): string | undefined => {
    const m = /rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)(?:[\s,/]+([\d.]+%?))?\s*\)/.exec(c);
    if (!m) return undefined;
    if (m[4] !== undefined && parseFloat(m[4]) === 0) return undefined;
    return `#${[m[1], m[2], m[3]].map((v) => Number(v).toString(16).padStart(2, '0')).join('').toUpperCase()}`;
  };
  const bump = (o: Record<string, number>, k: string | undefined) => {
    if (k) o[k] = (o[k] ?? 0) + 1;
  };
  const visible = (el: Element): boolean => {
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return false;
    const s = getComputedStyle(el);
    return s.visibility !== 'hidden' && s.display !== 'none' && Number(s.opacity) > 0.05;
  };
  const out: Extracted = { title: document.title, colors: {}, fonts: {}, sizes: {}, spacing: {}, elements: [], links: [] };

  // Foundations: every visible element, capped so huge pages stay fast.
  const all = Array.from(document.body?.querySelectorAll('*') ?? []).slice(0, 5000);
  let maxCols = 0;
  for (const el of all) {
    if (!visible(el)) continue;
    const s = getComputedStyle(el);
    const ownText = Array.from(el.childNodes).some((n) => n.nodeType === 3 && (n.textContent ?? '').trim().length > 1);
    if (ownText) {
      bump(out.colors, hex(s.color));
      bump(out.fonts, s.fontFamily.split(',')[0]?.replace(/["']/g, '').trim());
      bump(out.sizes, String(Math.round(parseFloat(s.fontSize))));
    }
    bump(out.colors, hex(s.backgroundColor));
    if (parseFloat(s.borderTopWidth) > 0) bump(out.colors, hex(s.borderTopColor));
    for (const v of [s.paddingTop, s.paddingLeft, s.marginTop, s.marginBottom, s.rowGap, s.columnGap]) {
      const px = Math.round(parseFloat(v));
      if (px > 0 && px <= 160) bump(out.spacing, String(px));
    }
    if (s.display === 'grid' && el.getBoundingClientRect().width > innerWidth * 0.6) {
      const cols = s.gridTemplateColumns.split(' ').filter(Boolean).length;
      if (cols > maxCols && cols <= 16) maxCols = cols;
    }
  }
  if (maxCols >= 2) out.columns = maxCols;

  // Components.
  const seen = new Set<Element>();
  const byKind = new Map<string, Element[]>();
  const q = (sel: string) => Array.from(document.querySelectorAll(sel)).filter(visible);
  const cls = (el: Element) => `${el.id} ${typeof el.className === 'string' ? el.className : ''}`.toLowerCase();
  const text = (el: Element) => (el.textContent ?? '').replace(/\s+/g, ' ').trim();
  /** Accessible name, close to what a screen reader announces: aria-label, aria-labelledby, a label, alt, then text. */
  const accName = (el: Element): string => {
    const aria = el.getAttribute('aria-label');
    if (aria) return aria.trim();
    const by = el.getAttribute('aria-labelledby');
    if (by) return by.split(/\s+/).map((id) => text(document.getElementById(id) ?? document.createElement('i'))).join(' ').trim();
    if (el.id) {
      const lab = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
      if (lab) return text(lab);
    }
    const wrap = el.closest('label');
    if (wrap && wrap !== el) return text(wrap);
    if (el.matches('img,input[type="image"]')) return el.getAttribute('alt') ?? '';
    if (el.matches('input,textarea,select')) return el.getAttribute('title') ?? el.getAttribute('placeholder') ?? '';
    // Controls are named by their text. Containers (cards, ISI, tables) only by a heading or caption: without one a
    // screen reader announces no name, and the capture says so rather than reading out the whole block.
    const words = (n: Element) => ((n as HTMLElement).innerText ?? n.textContent ?? '').replace(/\s+/g, ' ').trim();
    if (el.matches('button,a,summary,label,[role="button"],[role="tab"],[role="link"]')) return words(el).slice(0, 120);
    const head = el.querySelector('h1,h2,h3,h4,h5,h6,legend,caption,summary,b,strong');
    return head ? words(head).slice(0, 120) : '';
  };
  /** HTML structure as a short outline, two levels deep: `div.card > (h3, img, a.btn)`. */
  const outline = (el: Element, depth = 0): string => {
    const tag = el.tagName.toLowerCase();
    const c = typeof el.className === 'string' ? el.className.trim().split(/\s+/).filter(Boolean)[0] : '';
    const role = el.getAttribute('role');
    const kids = depth < 2 ? Array.from(el.children).filter(visible).slice(0, 5).map((k) => outline(k, depth + 1)) : [];
    const more = depth < 2 && el.children.length > 5 ? ', …' : '';
    return `${tag}${c ? `.${c}` : ''}${role ? `[role=${role}]` : ''}${kids.length ? ` > (${kids.join(', ')}${more})` : ''}`;
  };
  const px = (v: string) => `${Math.round(parseFloat(v) || 0)}px`;
  const add = (el: Element, kind: string, role: string, extra: Partial<Extracted['elements'][number]> = {}) => {
    if (seen.has(el) || out.elements.filter((e) => e.kind === kind).length >= 30) return;
    // An element inside one already recorded as the same kind is part of it, not another instance.
    if ((byKind.get(kind) ?? []).some((x) => x.contains(el))) return;
    seen.add(el);
    byKind.set(kind, [...(byKind.get(kind) ?? []), el]);
    const s = getComputedStyle(el);
    const fill = hex(s.backgroundColor);
    const border = parseFloat(s.borderTopWidth) > 0 ? hex(s.borderTopColor) : undefined;
    const r = el.getBoundingClientRect();
    const styles: Record<string, string> = {
      color: hex(s.color) ?? s.color,
      background: fill ?? 'none',
      border: border ? `${px(s.borderTopWidth)} ${s.borderTopStyle} ${border}` : 'none',
      radius: px(s.borderTopLeftRadius),
      font: `${s.fontWeight} ${px(s.fontSize)}/${s.lineHeight === 'normal' ? 'normal' : px(s.lineHeight)} ${s.fontFamily.split(',')[0]?.replace(/["']/g, '').trim() ?? ''}`,
      padding: [s.paddingTop, s.paddingRight, s.paddingBottom, s.paddingLeft].map(px).join(' '),
      size: r.width < 2 ? 'closed on the page' : `${Math.round(r.width)} × ${Math.round(r.height)}`,
    };
    const cap = out.elements.length;
    el.setAttribute('data-ds-cap', String(cap));
    out.elements.push({ kind, role, ...(fill ? { fill } : {}), ...(border ? { border } : {}), radius: Math.round(parseFloat(s.borderTopLeftRadius) || 0), name: accName(el).slice(0, 120), html: outline(el).slice(0, 240), styles, cap, ...extra });
  };

  // Regulated blocks first, so their inner buttons and lists are not double counted.
  // Emails put the ISI in a table cell, so cells are candidates too.
  for (const el of q('[id*="isi" i],[class*="isi" i],[class*="safety-info" i],[class*="important-safety" i],section,aside,div,td')) {
    const c = cls(el);
    const t = text(el).slice(0, 200);
    const isIsi = /(^|[\s_-])isi([\s_-]|$)|safety-info|important-safety/.test(c) || (/^important safety information/i.test(t) && el.getBoundingClientRect().height < innerHeight * 1.5 && el.children.length < 40);
    if (isIsi) {
      const pos = getComputedStyle(el).position;
      add(el, 'isi', pos === 'fixed' || pos === 'sticky' ? 'pinned' : 'inline', { size: Math.round(parseFloat(getComputedStyle(el).fontSize)) });
    }
  }
  for (const el of q('[class*="boxed" i],[class*="black-box" i],[class*="bbw" i],[class*="warning" i],[class*="callout" i]')) {
    const t = text(el);
    if (/^warning\b|boxed warning/i.test(t)) add(el, 'safety', 'boxed-warning');
    else if (/side effect|safety|risk/i.test(t) && /callout|alert/.test(cls(el))) add(el, 'safety', 'callout');
  }
  for (const el of q('[role="dialog"],dialog,[class*="modal" i],[class*="interstitial" i],[class*="gate" i]')) {
    const t = text(el);
    if (/healthcare professional|health care professional|\bhcp\b/i.test(t) && el.querySelector('button,a')) add(el, 'hcp-gate', 'interstitial');
    else if (/leaving|leave this site|external (site|link)|third[- ]party/i.test(t)) add(el, 'modal', 'exit');
    else if (el.matches('[role="dialog"],dialog,[class*="modal" i]')) add(el, 'modal', 'dialog');
  }
  // Closed dialogs: a <dialog> the page can open, or one a visible button names with aria-controls or data-target.
  // Links are never used as triggers: clicking one could leave the page.
  for (const el of Array.from(document.querySelectorAll('dialog:not([open]),[role="dialog"],[role="alertdialog"],[class*="modal" i]:not(.modal-backdrop)'))) {
    if (visible(el) || seen.has(el) || el.parentElement?.closest('[role="dialog"],dialog,[class*="modal" i]')) continue;
    const id = el.id ? CSS.escape(el.id) : '';
    const trigger = id ? Array.from(document.querySelectorAll(`button[aria-controls="${id}"],[role="button"][aria-controls="${id}"],button[data-target="#${id}"],button[data-bs-target="#${id}"],button[data-modal-target="${id}"]`)).find(visible) : undefined;
    if (!(el instanceof HTMLDialogElement) && !trigger) continue;
    const t = text(el);
    if (/healthcare professional|health care professional|\bhcp\b/i.test(t)) continue;
    const before = out.elements.length;
    add(el, 'modal', /leaving|leave this site|external (site|link)|third[- ]party/i.test(t) ? 'exit' : 'dialog');
    if (out.elements.length > before && trigger) trigger.setAttribute('data-ds-trigger', String(before));
  }
  for (const el of q('ol,ul,section,div')) {
    const c = cls(el);
    if (/reference|citation|footnote/.test(c) && (el.matches('ol,ul') || el.querySelector('ol,ul'))) add(el, 'references', 'list', { size: Math.round(parseFloat(getComputedStyle(el).fontSize)) });
  }
  // A footnote: a short note named footnote with no list in it (a list of them is the reference list above).
  for (const el of q('[class*="footnote" i]')) {
    if (seen.has(el) || el.matches('ol,ul') || el.querySelector('ol,ul') || el.closest('ol,ul') || !text(el) || text(el).length > 600) continue;
    add(el, 'references', 'footnote');
  }
  for (const el of q('canvas,svg,[class*="chart" i],[class*="graph" i]')) {
    if (el.matches('svg') && el.getBoundingClientRect().width < 160) continue;
    if (/chart|graph/.test(cls(el)) || el.matches('canvas')) add(el, 'clinical', 'chart');
  }
  for (const el of q('[class*="study-design" i],[class*="trial-design" i]')) add(el, 'clinical', 'study-design');
  for (const el of q('[class*="stat" i],[class*="endpoint" i]')) {
    const fs = parseFloat(getComputedStyle(el).fontSize);
    if (fs >= 32 && /\d/.test(text(el)) && text(el).length < 12) add(el, 'clinical', 'endpoint-stat', { size: Math.round(fs) });
  }

  // Core components.
  // Hero: the opening band of a page. A block named hero, masthead or jumbotron that holds a heading; otherwise the
  // nearest wide, tall block near the top around the page's h1 that is a visual band (a fill, an image or a picture).
  const heroBand = (el: Element) => {
    const r = el.getBoundingClientRect();
    return r.width >= innerWidth * 0.6 && r.height >= 160 && r.height <= innerHeight * 1.2 && r.top + scrollY < 900;
  };
  const named = q('[class*="hero" i],[class*="masthead" i],[class*="jumbotron" i]').find((el) => el.querySelector('h1,h2') && heroBand(el) && !el.closest('header,footer,nav,dialog,[role="dialog"]'));
  let hero: Element | undefined = named;
  const h1 = q('h1')[0];
  for (let el = h1?.parentElement; !hero && el && el !== document.body; el = el.parentElement) {
    if (el.matches('main,header,footer,nav,dialog,[role="dialog"],[role="banner"]') || !heroBand(el)) break;
    const s = getComputedStyle(el);
    if (hex(s.backgroundColor) || s.backgroundImage !== 'none' || el.querySelector('img,picture,video')) hero = el;
  }
  if (hero) add(hero, 'hero', 'hero', { size: Math.round(parseFloat(getComputedStyle(hero.querySelector('h1,h2') ?? hero).fontSize)) });
  // Alerts: a live region or a block named alert, notice or notification. Safety callouts were taken above.
  for (const el of q('[role="alert"],[role="status"],[class*="alert" i],[class*="notice" i],[class*="notification" i]')) {
    if (seen.has(el) || el.closest('header,footer,nav,dialog,[role="dialog"]') || el.parentElement?.closest('[role="alert"],[role="status"],[class*="alert" i],[class*="notice" i],[class*="notification" i]')) continue;
    const t = text(el);
    if (!t || t.length > 400 || el.getBoundingClientRect().width < 120) continue;
    const c = `${cls(el)} ${el.getAttribute('role') ?? ''}`;
    add(el, 'alert', /error|danger|critical/.test(c) ? 'danger' : /warn|caution/.test(c) ? 'warning' : /success|confirm/.test(c) ? 'success' : 'info');
  }
  for (const el of q('header,[role="banner"]')) add(el, 'navigation', /hcp|portal/.test(cls(el)) ? 'portal-header' : 'header');
  for (const el of q('footer,[role="contentinfo"]')) add(el, 'navigation', 'footer');
  for (const el of q('button,[role="button"],input[type="submit"],input[type="button"],a[class*="btn" i],a[class*="button" i],a[class*="cta" i]')) {
    if (el.closest('[role="tablist"]') || seen.has(el)) continue;
    const s = getComputedStyle(el);
    const fill = hex(s.backgroundColor);
    const bordered = parseFloat(s.borderTopWidth) > 0 && !!hex(s.borderTopColor);
    const m = fill ? /#(..)(..)(..)/.exec(fill) : null;
    const red = m ? parseInt(m[1] as string, 16) > 150 && parseInt(m[2] as string, 16) < 90 && parseInt(m[3] as string, 16) < 90 : false;
    // An icon button: no visible words, only an icon (it is named by aria-label or a title).
    const iconOnly = !text(el) && !!el.querySelector('svg,img,i,[class*="icon" i]');
    const role = iconOnly ? 'icon' : red || /adverse event|report (a |an )?side effect/i.test(text(el)) ? 'danger' : fill && fill !== '#FFFFFF' ? 'filled' : bordered ? 'outline' : 'text';
    add(el, 'button', role, { size: Math.round(parseFloat(s.fontSize)) });
  }
  // Email ("bulletproof") buttons: a short link that is the only content of a filled table cell, or a padded link with a fill.
  for (const el of q('a')) {
    if (seen.has(el) || el.closest('nav,header,footer,[role="tablist"]')) continue;
    const t = text(el);
    if (!t || t.length > 40) continue;
    const s = getComputedStyle(el);
    const own = hex(s.backgroundColor);
    const cell = el.closest('td');
    const cellFill = cell && text(cell) === t ? hex(getComputedStyle(cell).backgroundColor) : undefined;
    const fill = own ?? cellFill;
    if (!fill || fill === '#FFFFFF') continue;
    if (!cellFill && parseFloat(s.paddingLeft) < 8) continue;
    add(own ? el : (cell as Element), 'button', 'filled', { size: Math.round(parseFloat(s.fontSize)) });
  }
  for (const el of q('[class*="card" i],[class*="tile" i]')) {
    if (el.parentElement?.closest('[class*="card" i],[class*="tile" i]')) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 120 || r.width > innerWidth * 0.9) continue;
    add(el, 'card', /reference|citation|publication/.test(cls(el)) ? 'reference' : el.querySelector('img,svg,picture') ? 'feature' : 'content');
  }
  for (const el of q('input[type="text"],input[type="email"],input[type="tel"],input[type="search"],input[type="number"],input:not([type]),textarea')) {
    const search = (el as HTMLInputElement).type === 'search' || /search/i.test(`${el.getAttribute('name')} ${el.getAttribute('placeholder')} ${el.getAttribute('aria-label')}`);
    add(el, 'input', search ? 'search' : 'text');
  }
  for (const el of q('select,[role="combobox"],[role="listbox"]')) add(el, 'dropdown', 'select');
  for (const el of Array.from(document.querySelectorAll('input[type="checkbox"],input[type="radio"]'))) {
    const t = el.closest('label') ?? el;
    if (visible(t)) add(t, 'checkbox', (el as HTMLInputElement).type === 'radio' ? 'radio' : 'checkbox');
  }
  for (const el of q('[role="tablist"],[class*="tabs" i]')) {
    const tab = el.querySelector('[role="tab"],button,a');
    const r = tab ? parseFloat(getComputedStyle(tab).borderTopLeftRadius) : 0;
    add(el, 'tabs', r >= 12 ? 'pill' : 'underline');
  }
  for (const el of q('details,[class*="accordion" i]')) {
    if (el.parentElement?.closest('details,[class*="accordion" i]')) continue;
    add(el, 'accordion', 'accordion');
  }
  for (const el of q('table')) add(el, 'table', /compar|formulary|coverage/.test(cls(el)) ? 'comparison' : 'data');

  // Links: in a sentence, or on their own line. Navigation, buttons and links inside other components are theirs.
  for (const el of q('a[href]')) {
    if (seen.has(el) || el.closest('nav,header,footer,[role="tablist"],[role="dialog"],dialog,button,[data-ds-cap]') || !text(el)) continue;
    const block = el.closest('p,li,td,dd,figcaption');
    const inline = !!block && text(block).length > text(el).length + 3;
    add(el, 'link', inline ? 'inline' : 'standalone', { size: Math.round(parseFloat(getComputedStyle(el).fontSize)) });
  }
  // Same-origin links for the crawl.
  const links = new Set<string>();
  for (const a of Array.from(document.querySelectorAll('a[href]'))) {
    try {
      const u = new URL((a as HTMLAnchorElement).href, location.href);
      if (u.origin !== location.origin) continue;
      u.hash = '';
      u.search = '';
      links.add(u.href);
    } catch {
      /* ignore bad hrefs */
    }
  }
  out.links = [...links].slice(0, 300);
  return out;
}

/** Clicks the "I am a healthcare professional" confirmation if the page shows one. True if it clicked. */
export function passHcpGate(): boolean {
  const els = Array.from(document.querySelectorAll('button,a,[role="button"],input[type="submit"]'));
  const yes = els.find((el) => /(i am|i'm|yes,? i am)( a)?( u\.?s\.?)? (healthcare|health care|medical) professional|^yes\b.*\b(hcp|professional)|^i am an? hcp|^confirm\b/i.test((el.textContent ?? (el as HTMLInputElement).value ?? '').replace(/\s+/g, ' ').trim()));
  if (!yes) return false;
  (yes as HTMLElement).click();
  return true;
}

/** Finds a recorded element by its marker. Scrolls it to the middle of the screen, and draws or removes an outline. */
export function locate(a: { cap: number; scroll?: boolean; outline?: boolean; popup?: boolean }): { x: number; y: number; w: number; h: number; vx: number; vy: number } | null {
  const el = document.querySelector(`[data-ds-cap="${a.cap}"]`) as HTMLElement | null;
  if (!el) return null;
  if (a.popup) {
    // The element and the list it opened (aria-controls or aria-owns), as one box.
    const ex = (el.matches('[aria-expanded]') ? el : el.querySelector('[aria-expanded]')) ?? el;
    const ids = `${ex.getAttribute('aria-controls') ?? ''} ${ex.getAttribute('aria-owns') ?? ''} ${el.getAttribute('aria-controls') ?? ''}`.trim().split(/\s+/).filter(Boolean);
    const rs = [el, ...ids.map((id) => document.getElementById(id))].filter((x): x is HTMLElement => !!x).map((x) => x.getBoundingClientRect()).filter((r) => r.width >= 2 && r.height >= 2);
    if (!rs.length) return null;
    const x0 = Math.min(...rs.map((r) => r.left)), y0 = Math.min(...rs.map((r) => r.top));
    const x1 = Math.max(...rs.map((r) => r.right)), y1 = Math.max(...rs.map((r) => r.bottom));
    return { x: x0 + scrollX, y: y0 + scrollY, w: x1 - x0, h: y1 - y0, vx: x0, vy: y0 };
  }
  if (a.scroll) el.scrollIntoView({ block: 'center', inline: 'nearest' });
  if (a.outline === true) {
    el.dataset.dsOutline = el.style.outline;
    el.style.outline = '3px solid #E5007E';
    el.style.outlineOffset = '2px';
  } else if (a.outline === false) {
    el.style.outline = el.dataset.dsOutline ?? '';
    el.style.outlineOffset = '';
    delete el.dataset.dsOutline;
  }
  const r = el.getBoundingClientRect();
  if (r.width < 2 || r.height < 2) return null;
  return { x: r.x + scrollX, y: r.y + scrollY, w: r.width, h: r.height, vx: r.x, vy: r.y };
}

/** Puts a recorded element into a state: where to point for hover, keyboard focus, blur, or open/close. */
export function interact(a: { cap: number; act: 'target' | 'focus' | 'blur' | 'toggle' | 'open' | 'close' }): { vx: number; vy: number } | boolean {
  const el = document.querySelector(`[data-ds-cap="${a.cap}"]`) as HTMLElement | null;
  if (!el) return false;
  const F = 'a[href],button,input,select,textarea,summary,[tabindex]:not([tabindex="-1"]),[role="tab"]';
  const target = (el.matches(F) ? el : el.querySelector(F)) as HTMLElement | null;
  if (a.act === 'target') {
    const r = (target ?? el).getBoundingClientRect();
    return { vx: r.x + Math.min(r.width / 2, 40), vy: r.y + r.height / 2 };
  }
  if (a.act === 'focus') {
    if (!target) return false;
    target.focus();
    return document.activeElement === target;
  }
  if (a.act === 'blur') {
    (document.activeElement as HTMLElement | null)?.blur?.();
    return true;
  }
  // Dialogs and dropdowns. A native select's menu is drawn by the browser outside the page, where a screenshot
  // can't see it: it is shown as a list box instead.
  const expander = (el.matches('[aria-expanded]') ? el : el.querySelector('[aria-expanded]')) as HTMLElement | null;
  if (a.act === 'open') {
    if (el instanceof HTMLDialogElement) {
      if (!el.open) el.showModal();
      return el.open;
    }
    if (el instanceof HTMLSelectElement) {
      el.dataset.dsSize = String(el.size);
      el.size = Math.max(2, Math.min(el.options.length, 8));
      return true;
    }
    const trigger = document.querySelector(`[data-ds-trigger="${a.cap}"]`) as HTMLElement | null;
    if (trigger) {
      trigger.click();
      return true;
    }
    if (expander && expander.getAttribute('aria-expanded') !== 'true') {
      expander.click();
      return true;
    }
    return false;
  }
  if (a.act === 'close') {
    if (el instanceof HTMLDialogElement) {
      el.close();
      return true;
    }
    if (el instanceof HTMLSelectElement) {
      el.size = Number(el.dataset.dsSize ?? 0);
      delete el.dataset.dsSize;
      return true;
    }
    if (expander?.getAttribute('aria-expanded') === 'true') {
      expander.click();
      return true;
    }
    const close = el.querySelector('[aria-label*="close" i],[data-dismiss],[data-bs-dismiss],.close,button[class*="close" i]') as HTMLElement | null;
    close?.click();
    return !!close;
  }
  const details = (el.matches('details') ? el : el.querySelector('details')) as HTMLDetailsElement | null;
  if (details) {
    details.open = !details.open;
    return true;
  }
  const btn = el.querySelector('[aria-expanded]') as HTMLElement | null;
  if (btn) {
    btn.click();
    return true;
  }
  return false;
}

/**
 * Automated accessibility checks on the page as loaded. Runs inside the page, so it is self-contained.
 * Not a full audit: each check is one that can be measured reliably from computed styles and the DOM.
 * The check ids match A11yCheck in apps/web/src/discovery.ts.
 */
export function auditPage(): { counts: Record<string, number>; examples: { check: string; text: string }[] } {
  const counts: Record<string, number> = {};
  const examples: { check: string; text: string }[] = [];
  const hit = (check: string, text: string) => {
    counts[check] = (counts[check] ?? 0) + 1;
    if (examples.filter((e) => e.check === check).length < 3) examples.push({ check, text: text.replace(/\s+/g, ' ').trim().slice(0, 90) });
  };
  const rgb = (c: string): [number, number, number, number] | null => {
    const m = /rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+)(%?))?\s*\)/.exec(c);
    if (!m) return null;
    const a = m[4] === undefined ? 1 : m[5] ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
    return [Number(m[1]), Number(m[2]), Number(m[3]), a];
  };
  const lum = ([r, g, b]: number[]) => {
    const f = (v: number) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * f(r as number) + 0.7152 * f(g as number) + 0.0722 * f(b as number);
  };
  const hexOf = (c: number[]) => `#${c.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase()}`;
  /** The solid colour behind an element, or null when an image or gradient is behind it (contrast can't be measured). */
  const backdrop = (el: Element): number[] | null => {
    for (let n: Element | null = el; n; n = n.parentElement) {
      const s = getComputedStyle(n);
      if (s.backgroundImage && s.backgroundImage !== 'none') return null;
      const c = rgb(s.backgroundColor);
      if (c && c[3] >= 0.95) return c;
      if (c && c[3] > 0.05) return null; // translucent layers: too uncertain to judge
    }
    return [255, 255, 255, 1];
  };
  const shown = (el: Element) => {
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return false;
    const s = getComputedStyle(el);
    return s.visibility !== 'hidden' && s.display !== 'none' && Number(s.opacity) > 0.1;
  };
  const ownText = (el: Element) => Array.from(el.childNodes).filter((n) => n.nodeType === 3).map((n) => n.textContent ?? '').join('').trim();

  // Text: contrast (1.4.3) and very small sizes.
  for (const el of Array.from(document.body?.querySelectorAll('*') ?? []).slice(0, 5000)) {
    const t = ownText(el);
    if (t.length < 2 || !shown(el) || el.closest('[aria-hidden="true"]')) continue;
    const s = getComputedStyle(el);
    const px = parseFloat(s.fontSize);
    if (px < 12) hit('tiny', `“${t.slice(0, 50)}” at ${Math.round(px * 10) / 10} px`);
    const fg = rgb(s.color);
    const bg = backdrop(el);
    if (!fg || !bg || fg[3] < 0.95) continue;
    const [a, b] = [lum(fg), lum(bg)];
    const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    const large = px >= 24 || (px >= 18.66 && Number(s.fontWeight) >= 700);
    if (ratio < (large ? 3 : 4.5)) hit('contrast', `${hexOf(fg)} on ${hexOf(bg)} (${ratio.toFixed(1)}:1): “${t.slice(0, 40)}”`);
  }
  // Click targets (2.5.8): at least 24 × 24, except links inside a sentence.
  for (const el of Array.from(document.querySelectorAll('a[href],button,[role="button"],input[type="checkbox"],input[type="radio"],input[type="submit"],input[type="button"]'))) {
    if (!shown(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.width >= 24 && r.height >= 24) continue;
    const block = el.tagName === 'A' ? el.closest('p,li,td,dd,figcaption,span') : null;
    if (block && (block.textContent ?? '').trim().length > (el.textContent ?? '').trim().length + 3) continue;
    const name = (el.getAttribute('aria-label') || (el.textContent ?? '').trim() || el.tagName.toLowerCase()).slice(0, 40);
    hit('target', `${name}, ${Math.round(r.width)} × ${Math.round(r.height)} px`);
  }
  // Text alternatives (1.1.1): images need alt; alt="" marks a decorative one, which is fine.
  for (const el of Array.from(document.querySelectorAll('img,[role="img"]'))) {
    if (!shown(el) || el.closest('[aria-hidden="true"]')) continue;
    const named = el.tagName === 'IMG' ? el.hasAttribute('alt') || el.hasAttribute('aria-label') || el.hasAttribute('aria-labelledby') : el.hasAttribute('aria-label') || el.hasAttribute('aria-labelledby');
    if (!named) hit('alt', `${el.tagName === 'IMG' ? ((el as HTMLImageElement).currentSrc || (el as HTMLImageElement).src).split('/').pop() || 'image' : 'role="img" element'} has no text alternative`);
  }
  // Form labels (1.3.1, 4.1.2).
  for (const el of Array.from(document.querySelectorAll('input:not([type="hidden"]):not([type="submit"]):not([type="button"]):not([type="image"]),select,textarea'))) {
    if (!shown(el)) continue;
    const id = el.getAttribute('id');
    const labelled = el.hasAttribute('aria-label') || el.hasAttribute('aria-labelledby') || !!el.closest('label') || (!!id && !!document.querySelector(`label[for="${CSS.escape(id)}"]`)) || el.hasAttribute('title');
    if (!labelled) hit('label', `${el.tagName.toLowerCase()}${el.getAttribute('type') ? `[type=${el.getAttribute('type')}]` : ''}${el.getAttribute('name') ? ` “${el.getAttribute('name')}”` : ''} has no label`);
  }
  // Language (3.1.1).
  if (!document.documentElement.getAttribute('lang')?.trim()) hit('lang', 'The html element has no lang attribute');
  return { counts, examples };
}

/** What the server answered for this page, and whether it looks like a sign-in wall. */
export function probePage(): { status: number; login: boolean } {
  const nav = performance.getEntriesByType('navigation')[0] as (PerformanceEntry & { responseStatus?: number }) | undefined;
  const status = nav?.responseStatus ?? 0;
  const path = location.pathname.toLowerCase();
  const pw = !!document.querySelector('input[type="password"]');
  const words = (document.body?.innerText ?? '').length;
  const login = /(^|\/)(log-?in|sign-?in|signin|auth|sso|account\/login)(\/|$|\.)/.test(path) || (pw && words < 1500);
  return { status, login };
}
