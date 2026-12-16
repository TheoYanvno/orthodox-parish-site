// Builds the site into docs/ (what GitHub Pages serves): one bundled, minified script plus the page,
// styles and pictures. `npm start` rebuilds on every change and serves it at http://localhost:8000.
// Uses only Node's own modules and esbuild, so it runs the same on Windows, macOS and Linux.
import * as esbuild from 'esbuild';
import { cp, mkdir, rm } from 'node:fs/promises';

const serve = process.argv.includes('--serve');
await rm('docs', { recursive: true, force: true });
await mkdir('docs', { recursive: true });
await cp('public', 'docs', { recursive: true });

const options = {
  entryPoints: ['src/main.tsx'],
  bundle: true,
  outfile: 'docs/app.js',
  jsx: 'automatic',
  minify: !serve,
  sourcemap: serve,
  target: ['es2020'],
  loader: { '.json': 'json' },
  define: { 'process.env.NODE_ENV': serve ? '"development"' : '"production"' },
  logLevel: 'info',
};

if (serve) {
  const ctx = await esbuild.context(options);
  await ctx.watch();
  const { port } = await ctx.serve({ servedir: 'docs', port: 8000 });
  console.log(`Serving http://localhost:${port}`);
} else {
  await esbuild.build(options);
  await import('./tools/prerender.mjs');
}
