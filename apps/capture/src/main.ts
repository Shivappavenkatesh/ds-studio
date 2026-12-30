/**
 * npm run capture -- --site https://hcp.brand.com,hcp,brand [--site ...] [--email emails/brand/,brand] [--out capture.json] [--max 40]
 *   --site    url,type,brand[,max=N][,all][,include=/a/*|/b/*][,exclude=/c/*]
 *             type: corporate | hcp | patient | support; brand: the project's brand id.
 *             The optional fields are this site's own scope: page limit, every page, and path globs.
 *   --email   src,brand        a folder of .html emails, one .html file, or a view-in-browser link
 *   --out     file to write (default capture.json)
 *   --max     pages per site (default 40)
 *   --sitemap crawl every page: also start from the site's sitemap, not just the links from its home page
 *   --thumbs  page thumbnails kept in total (default 30, 0 for none)
 *   --components  variants photographed, with their states and at mobile width (default 40, 0 for none)
 *   --no-robots   ignore robots.txt      --no-hcp-gate   do not click the HCP confirmation
 * Chrome or Edge is found automatically; set CHROME_PATH to use another browser.
 */

import { writeFile } from 'node:fs/promises';
import { SCOPE_MAX, type SiteInput, type SiteScope, type SiteType } from '../../web/src/discovery.ts';
import { capture, type EmailInput } from './capture.ts';

const TYPES: SiteType[] = ['corporate', 'hcp', 'patient', 'support'];
const args = process.argv.slice(2);
const sites: SiteInput[] = [];
const emails: EmailInput[] = [];
let out = 'capture.json';
let max = 40;
let thumbs = 30;
let components = 40;
let robots = true;
let sitemap = false;
let hcpGate = true;
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  const v = args[i + 1] ?? '';
  if (a === '--site') {
    const [url, type = 'corporate', brand = 'corporate', ...extra] = v.split(',').map((s) => s.trim());
    if (!url || !TYPES.includes(type as SiteType)) {
      console.error(`Bad --site "${v}". Use url,type,brand with type one of ${TYPES.join(', ')}.`);
      process.exit(2);
    }
    const scope: SiteScope = {};
    for (const f of extra) {
      const [k, val = ''] = f.split('=');
      if (k === 'all') scope.all = true;
      else if (k === 'max') scope.max = Math.max(1, Math.min(SCOPE_MAX, Number(val) || 40));
      else if (k === 'include' || k === 'exclude') scope[k] = val.split('|').map((x) => x.trim()).filter((x) => x.startsWith('/'));
      else {
        console.error(`Bad --site field "${f}". Use max=N, all, include=/path/* or exclude=/path/*.`);
        process.exit(2);
      }
    }
    sites.push({ url: url.includes('://') ? url : `https://${url}`, type: type as SiteType, brand, ...(extra.length ? { scope } : {}) });
    i++;
  } else if (a === '--email') {
    const cut = v.lastIndexOf(',');
    const src = (cut > 0 ? v.slice(0, cut) : v).trim();
    const brand = (cut > 0 ? v.slice(cut + 1) : 'corporate').trim() || 'corporate';
    if (!src) {
      console.error(`Bad --email "${v}". Use src,brand: a folder, an .html file or a link.`);
      process.exit(2);
    }
    emails.push({ src, brand });
    i++;
  } else if (a === '--out') (out = v), i++;
  else if (a === '--max') (max = Math.max(1, Number(v) || 40)), i++;
  else if (a === '--thumbs') (thumbs = Math.max(0, Number(v) || 0)), i++;
  else if (a === '--components') (components = Math.max(0, Number(v) || 0)), i++;
  else if (a === '--no-robots') robots = false;
  else if (a === '--sitemap') sitemap = true;
  else if (a === '--no-hcp-gate') hcpGate = false;
  else {
    console.error(`Unknown argument ${a}`);
    process.exit(2);
  }
}
if (!sites.length && !emails.length) {
  console.error('Give at least one --site url,type,brand or --email src,brand');
  process.exit(2);
}

console.log(`Capturing ${sites.length} site(s), up to ${max} pages each${sitemap ? ' (every page in the sitemap and links)' : ''}${emails.length ? `, and ${emails.length} email source(s)` : ''}…`);
try {
  const file = await capture({ sites, emails, max, sitemap, thumbs, components, robots, hcpGate, onPage: (url, n) => console.log(`  ${String(n).padStart(3)}  ${url}`), onSkip: (k) => console.log(`  skip  ${k.reason}  ${k.url}`) });
  await writeFile(out, JSON.stringify(file));
  const els = file.pages.reduce((s, p) => s + p.elements.length, 0);
  console.log(`Wrote ${out}: ${file.pages.length} pages, ${els} components${file.skipped?.length ? `, ${file.skipped.length} pages not captured` : ''}. Import it at the Discover step.`);
} catch (e) {
  console.error((e as Error).message);
  process.exit(1);
}
