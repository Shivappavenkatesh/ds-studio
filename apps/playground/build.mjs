// Bundles the playground into one self-contained HTML file: apps/playground/dist/index.html
// Usage: npm run playground:build
import { build } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const here = new URL('.', import.meta.url);
const result = await build({
  entryPoints: [fileURLToPath(new URL('src/main.ts', here))],
  bundle: true,
  format: 'iife',
  platform: 'browser',
  target: 'es2020',
  minify: true,
  write: false,
  legalComments: 'none',
});
const js = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const template = await readFile(new URL('index.html', here), 'utf8');
const html = template.replace('<!--APP-->', () => `<script>${js}</script>`); // a function, so $& and $' in the code are not replacement patterns
await mkdir(new URL('dist/', here), { recursive: true });
await writeFile(new URL('dist/index.html', here), html);
console.log(`playground: dist/index.html (${(html.length / 1024).toFixed(1)} KB)`);
