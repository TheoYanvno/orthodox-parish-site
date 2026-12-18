// A real parish's site must never carry the demo's sample accounts or their shared password. The site is built
// here as a real parish's would be (parish.json without "demo": true) and checked; then as the demo, to be sure
// the check would notice them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as esbuild from 'esbuild';

const build = async (demo) => (await esbuild.build({
  entryPoints: ['src/main.tsx'], bundle: true, write: false, minify: true, jsx: 'automatic', target: ['es2020'],
  loader: { '.json': 'json' }, define: { 'process.env.NODE_ENV': '"production"', __DEMO__: String(demo) }, logLevel: 'silent',
})).outputFiles[0].text;

const SAMPLE_MARKS = ['frsample', 'frassist', 'Reader Stephen', 'demo-thomas', 'Fr. Sample Assistant'];

test("a real parish's build has no sample accounts or demo password", async () => {
  const real = await build(false);
  for (const mark of SAMPLE_MARKS) assert.ok(!real.includes(mark), `"${mark}" is in a real parish's build`);
  assert.ok(!/SAMPLE_PASSWORD|="demo"[,;]/.test(real), 'the shared demo password is in a real parish build');
  const demo = await build(true);
  for (const mark of SAMPLE_MARKS) assert.ok(demo.includes(mark), `the demo build should have "${mark}"`);
});
