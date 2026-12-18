// Pre-builds every page as plain HTML (docs/index.html, docs/visit/index.html, ...), so the site can be read
// by search engines, link previews and readers that don't run JavaScript. The app then takes over in the browser.
// Run by `npm run build` after build.mjs. Works the same on Windows, macOS and Linux.
import * as esbuild from 'esbuild';
import { readFileSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const out = path.resolve('docs', '.prerender.mjs');
await esbuild.build({
  entryPoints: ['src/prerender.tsx'], bundle: true, platform: 'node', format: 'esm', outfile: out, packages: 'external',
  jsx: 'automatic', loader: { '.json': 'json' }, logLevel: 'warning',
  define: { 'process.env.NODE_ENV': '"production"', __DEMO__: String(JSON.parse(readFileSync('src/data/parish.json', 'utf8')).demo === true) },
});
const { render, ROUTES, TABS, parish } = await import(pathToFileURL(out).href);
const { rm } = await import('node:fs/promises');
await rm(out);

const shell = await readFile('docs/index.html', 'utf8');
const labels = Object.fromEntries(TABS.map(([id, label]) => [id, label]));
Object.assign(labels, { give: 'Give', nearby: 'Nearby Parishes', account: 'Account', credits: 'Image credits', admin: 'Parish office', resources: 'Resources' });
const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

for (const route of ROUTES) {
  const title = route === 'home' ? parish.name : `${labels[route]} · ${parish.name}`;
  let html = shell
    .replace(/<title>.*?<\/title>/, `<title>${esc(title)}</title>`)
    .replace('<div id="root"></div>', `<div id="root">${render(route)}</div>`);
  if (route !== 'home') {
    // Pages live one folder down, so relative links to pictures, styles and the script start one level up.
    html = html.replace('<head>', '<head>\n  <base href="../" />');
    await mkdir(path.join('docs', route), { recursive: true });
  }
  await writeFile(path.join('docs', route === 'home' ? '' : route, 'index.html'), html);
}
console.log(`Pre-built ${ROUTES.length} pages as plain HTML`);
