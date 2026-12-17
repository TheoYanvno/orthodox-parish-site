// The site understands Scripture questions the same way as tools/scripture.py.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const cases = JSON.parse(await readFile(new URL('./scripture_cases.json', import.meta.url), 'utf8'));
const bible = JSON.parse(await readFile(new URL('../public/scripture/bible.json', import.meta.url), 'utf8'));
const built = await esbuild.build({
  entryPoints: [fileURLToPath(new URL('../src/lib/scripture.ts', import.meta.url))],
  bundle: true, write: false, format: 'esm', platform: 'node',
});
const { classify, scriptureAnswer } = await import(`data:text/javascript,${encodeURIComponent(built.outputFiles[0].text)}`);

test('questions are understood, the same as the Python tool', () => {
  for (const [q, kind, key] of cases) assert.deepEqual(classify(q) ?? [null, null], [kind, key], q);
});

test('answers quote Scripture and AbrahamsTree', async () => {
  const load = async () => bible;
  assert.match(await scriptureAnswer('What does John 3:16 say?', load), /For God so loved the world/);
  assert.match(await scriptureAnswer('Who was Moses?', load), /Exodus 3/);
  assert.match(await scriptureAnswer('What does the Bible say about fear?', load), /Isaiah 41:10/);
  assert.equal(await scriptureAnswer('When is the next service?', load), null);
});
