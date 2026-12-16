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
  elements: { kind: string; role: string; fill?: string; border?: string; radius?: number; size?: number }[];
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
  const add = (el: Element, kind: string, role: string, extra: Partial<Extracted['elements'][number]> = {}) => {
    if (seen.has(el) || out.elements.filter((e) => e.kind === kind).length >= 30) return;
    // An element inside one already recorded as the same kind is part of it, not another instance.
    if ((byKind.get(kind) ?? []).some((x) => x.contains(el))) return;
    seen.add(el);
    byKind.set(kind, [...(byKind.get(kind) ?? []), el]);
    const s = getComputedStyle(el);
    const fill = hex(s.backgroundColor);
    const border = parseFloat(s.borderTopWidth) > 0 ? hex(s.borderTopColor) : undefined;
    out.elements.push({ kind, role, ...(fill ? { fill } : {}), ...(border ? { border } : {}), radius: Math.round(parseFloat(s.borderTopLeftRadius) || 0), ...extra });
  };
  const q = (sel: string) => Array.from(document.querySelectorAll(sel)).filter(visible);
  const cls = (el: Element) => `${el.id} ${typeof el.className === 'string' ? el.className : ''}`.toLowerCase();
  const text = (el: Element) => (el.textContent ?? '').replace(/\s+/g, ' ').trim();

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
  for (const el of q('ol,ul,section,div')) {
    const c = cls(el);
    if (/reference|citation|footnote/.test(c) && (el.matches('ol,ul') || el.querySelector('ol,ul'))) add(el, 'references', 'list', { size: Math.round(parseFloat(getComputedStyle(el).fontSize)) });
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
  for (const el of q('header,[role="banner"]')) add(el, 'navigation', /hcp|portal/.test(cls(el)) ? 'portal-header' : 'header');
  for (const el of q('footer,[role="contentinfo"]')) add(el, 'navigation', 'footer');
  for (const el of q('button,[role="button"],input[type="submit"],input[type="button"],a[class*="btn" i],a[class*="button" i],a[class*="cta" i]')) {
    if (el.closest('[role="tablist"]') || seen.has(el)) continue;
    const s = getComputedStyle(el);
    const fill = hex(s.backgroundColor);
    const bordered = parseFloat(s.borderTopWidth) > 0 && !!hex(s.borderTopColor);
    const m = fill ? /#(..)(..)(..)/.exec(fill) : null;
    const red = m ? parseInt(m[1] as string, 16) > 150 && parseInt(m[2] as string, 16) < 90 && parseInt(m[3] as string, 16) < 90 : false;
    const role = red || /adverse event|report (a |an )?side effect/i.test(text(el)) ? 'danger' : fill && fill !== '#FFFFFF' ? 'filled' : bordered ? 'outline' : 'text';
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
