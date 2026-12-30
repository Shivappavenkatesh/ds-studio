/** Component previews: pure HTML strings, no DOM, so tests can check them too. */
import type { Component } from './mvp.ts';
import type { Look } from './evidence.ts';

/**
 * A component drawn from its spec: the theme's brand values and the role colors in `look.pal`, the same values the
 * tokens export and the proof checks measure (evidence.ts `pairs`). Content is placeholder: never a realistic claim.
 */
export function preview(c: Pick<Component, 'kind' | 'role'>, look: Look): string {
  const { primary, pal: p } = look;
  const r = `${look.radius}px`;
  const f = `'${look.heading.replace(/'/g, '')}', Inter, sans-serif`;
  const box = (inner: string) => `<div style="display:grid;gap:10px;padding:18px;border-radius:10px;background:${p.surface};color:${p.text};border:1px solid ${p.border};font:14px/22px Inter">${inner}</div>`;
  switch (c.kind) {
    case 'button': {
      const st = c.role === 'outline' ? `background:${p.surface};color:${primary};border:1.5px solid ${primary}` : c.role === 'text' ? `background:none;color:${primary};border:0;text-decoration:underline` : c.role === 'danger' ? `background:${p.danger};color:${p.surface};border:0` : `background:${primary};color:${p.surface};border:0`;
      const label = c.role === 'danger' ? 'Report an adverse event' : c.role === 'outline' ? 'Download PI' : c.role === 'text' ? 'Learn more' : 'Request a rep';
      return box(`<span><span style="display:inline-flex;align-items:center;height:40px;padding:0 24px;border-radius:${r};font-weight:600;${st}">${label}</span></span>`);
    }
    case 'hero':
      return `<div style="display:grid;gap:10px;padding:24px;border-radius:10px;background:${p.subtle};color:${p.text};font:16px/26px Inter"><b style="font:600 28px/36px ${f}">[Hero heading]</b><span>[Supporting text]</span><span><span style="display:inline-flex;align-items:center;height:40px;padding:0 24px;border-radius:${r};font-weight:600;background:${primary};color:${p.surface}">[Action]</span></span></div>`;
    case 'link':
      return box(c.role === 'standalone' ? `<span style="color:${primary};font-weight:600;text-decoration:underline">[Link text] →</span>` : `<span>[Sentence with] <span style="color:${primary};text-decoration:underline">[a link]</span> [in it].</span>`);
    case 'alert': {
      const tone = c.role === 'danger' ? p.danger : c.role === 'warning' ? p.warning : c.role === 'success' ? p.success : primary;
      return box(`<div style="border-left:4px solid ${tone};padding:8px 12px;display:grid;gap:2px"><b>[Alert title]</b><span>[What happened and what to do]</span></div>`);
    }
    case 'card':
      return box(`<div style="border:1px solid ${p.border};border-radius:8px;padding:16px;display:grid;gap:6px">${c.role === 'reference' ? `<span style="font:12px/18px Inter;color:${p.muted}">[Reference label]</span>` : ''}<b style="font:600 17px/24px ${f}">[Card title]</b><span style="color:${p.muted}">[Supporting text]</span></div>`);
    case 'input':
      return box(`<label style="display:grid;gap:4px"><span style="font-weight:500">${c.role === 'search' ? 'Search' : 'Email address'}</span><span style="height:40px;border:1px solid ${p.control};border-radius:${c.role === 'search' ? '20px' : r};padding:0 12px;display:flex;align-items:center;color:${p.muted}">${c.role === 'search' ? 'Search resources' : 'name@example.com'}</span></label>`);
    case 'dropdown':
      return box(`<label style="display:grid;gap:4px"><span style="font-weight:500">Specialty</span><span style="height:40px;border:1px solid ${p.control};border-radius:${r};padding:0 12px;display:flex;align-items:center;justify-content:space-between">[Option] <span>▾</span></span></label>`);
    case 'checkbox':
      return box(`<span style="display:flex;gap:8px;align-items:center"><span style="width:20px;height:20px;border-radius:${c.role === 'radio' ? '999px' : '3px'};background:${primary};color:${p.surface};display:grid;place-items:center;font-size:12px">${c.role === 'radio' ? '●' : '✓'}</span>[Option label]</span>`);
    case 'tabs':
      return box(`<span style="display:flex;gap:6px">${['Tab one', 'Tab two', 'Tab three'].map((t, i) => (c.role === 'pill' ? `<span style="padding:6px 14px;border-radius:16px;${i ? `background:${p.subtle};color:${p.text}` : `background:${primary};color:${p.surface}`}">${t}</span>` : `<span style="padding:6px 10px;border-bottom:2px solid ${i ? 'transparent' : primary}">${t}</span>`)).join('')}</span>`);
    case 'accordion':
      return box(['[Question one]', '[Question two]'].map((q, i) => `<div style="border-bottom:1px solid ${p.border};padding:8px 0;display:grid;gap:4px"><span style="display:flex;justify-content:space-between;font-weight:500">${q}<span>${i ? '+' : '−'}</span></span>${i ? '' : `<span style="color:${p.muted}">[Approved answer text]</span>`}</div>`).join(''));
    case 'table':
      return box(`<table style="border-collapse:collapse;font-size:13px"><tr>${['[Column]', '[Column]', '[Column]'].map((h) => `<th style="text-align:left;padding:6px 8px;border-bottom:2px solid ${primary}">${h}</th>`).join('')}</tr><tr>${['[Row label]', '[Value]', '[Value]'].map((x) => `<td style="padding:6px 8px">${x}</td>`).join('')}</tr></table>`);
    case 'navigation':
      return c.role === 'footer' ? `<div style="padding:16px;border-radius:10px;background:${p.text};color:${p.surface};font:13px/20px Inter;display:flex;gap:16px">Privacy · Terms · Contact · Report an adverse event</div>` : box(`<span style="display:flex;justify-content:space-between;align-items:center"><b style="color:${primary}">Brand</b><span style="display:flex;gap:14px;font-size:13px">${c.role === 'portal-header' ? '[Section] · [Section] · [Section]' : 'About · Products · Science · Careers'}</span></span>`);
    case 'modal':
      return `<div style="padding:18px;border-radius:10px;background:rgba(0,0,0,.45)"><div style="background:${p.surface};color:${p.text};border-radius:8px;padding:18px;display:grid;gap:10px;font:14px/22px Inter"><b>${c.role === 'exit' ? 'You are leaving this site' : '[Dialog title]'}</b><span style="color:${p.muted}">${c.role === 'exit' ? '[Approved exit notice text]' : '[Dialog message]'}</span><span style="display:flex;gap:8px;justify-content:flex-end"><span style="padding:6px 12px;border:1px solid ${p.control};border-radius:${r}">Cancel</span><span style="padding:6px 12px;background:${primary};color:${p.surface};border-radius:${r}">Continue</span></span></div></div>`;
    case 'isi':
      return `<div style="border-top:3px solid ${p.text};background:${p.surface};color:${p.text};padding:12px 16px;font:11px/16px Inter;display:grid;gap:4px;box-shadow:0 -4px 12px rgba(0,0,0,.08)"><span style="display:flex;justify-content:space-between"><b style="font-size:12px">IMPORTANT SAFETY INFORMATION</b>${c.role === 'pinned' ? '<span>Expand ▴</span>' : ''}</span><span>[Placeholder: the client’s approved ISI goes here, word for word. DS Studio never writes or shortens it.]</span></div>`;
    case 'safety':
      return c.role === 'boxed-warning' ? `<div style="border:2px solid ${p.text};padding:12px;background:${p.surface};color:${p.text};font:13px/20px Inter"><b>WARNING: [APPROVED HEADING]</b><br>[Placeholder: boxed warning text, verbatim from the approved label.]</div>` : box(`<div style="border-left:4px solid ${p.warning};padding-left:12px">[Placeholder: approved safety callout text.]</div>`);
    case 'references':
      return box(`<ol style="margin:0;padding-left:18px;font:11px/16px Inter;color:${p.muted}"><li>[Reference from the approved list]</li><li>[Reference from the approved list]</li></ol>`);
    case 'hcp-gate':
      return `<div style="padding:18px;border-radius:10px;background:${primary};color:${p.surface};display:grid;gap:10px;font:14px/22px Inter"><b style="font-size:16px">[Approved audience question]</b><span style="display:flex;gap:8px"><span style="padding:6px 14px;background:${p.surface};color:${primary};border-radius:${r};font-weight:600">I am a healthcare professional</span><span style="padding:6px 14px;border:1px solid ${p.surface};border-radius:${r}">I am a patient</span></span></div>`;
    case 'clinical':
      if (c.role === 'endpoint-stat') return box(`<b style="font:600 44px/48px ${f};color:${primary}">XX%</b><span style="color:${p.muted}">[Approved endpoint statement]</span>`);
      if (c.role === 'study-design') return box(`<span style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;font-size:12px">${['[Step]', '[Step]', '[Step]', '[Endpoint]'].map((x) => `<span style="flex:none;white-space:nowrap;padding:6px 8px;border:1px solid ${primary};border-radius:${r}">${x}</span>`).join('<span style="flex:none">→</span>')}</span>`);
      return box(`<span style="display:flex;gap:16px;align-items:flex-end;height:90px">${[80, 42].map((h, i) => `<span style="display:grid;gap:4px;justify-items:center"><i style="width:44px;height:${h}px;background:${i ? p.control : primary};border-radius:3px 3px 0 0"></i><span style="font-size:11px">${i ? '[Comparator]' : '[Treatment]'}</span></span>`).join('')}</span><span class="faint" style="font-size:11px">Illustrative bars, not data</span>`);
  }
}
