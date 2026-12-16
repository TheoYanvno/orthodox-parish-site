// The site picks the same prayers as tools/prayers.py, from the same cases.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const cases = JSON.parse(await readFile(new URL('./prayer_cases.json', import.meta.url), 'utf8'));
const built = await esbuild.build({
  entryPoints: [fileURLToPath(new URL('../src/lib/prayers.ts', import.meta.url))],
  bundle: true, write: false, format: 'esm', platform: 'node',
});
const { pickPrayer } = await import(`data:text/javascript,${encodeURIComponent(built.outputFiles[0].text)}`);

test('requests find the right prayer, the same as the Python tool', () => {
  for (const [request, title] of cases) assert.equal(pickPrayer(request)?.title ?? null, title, request);
});

test('intercessions name the member, the same as the Python tool', async () => {
  const { intercessionFor } = await import(`data:text/javascript,${encodeURIComponent(built.outputFiles[0].text)}`);
  const data = JSON.parse(await readFile(new URL('../src/data/prayers.json', import.meta.url), 'utf8'));
  const named = JSON.parse(await readFile(new URL('./intercession_cases.json', import.meta.url), 'utf8'));
  for (const [title, name, expected] of named) {
    assert.ok(intercessionFor(data.occasions.find((o) => o.title === title), name).includes(expected), title);
  }
});
