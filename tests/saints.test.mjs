// The saints Leaf knows (src/lib/saints.ts), with the same cases as tools/saints.py.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const C = JSON.parse(await readFile(new URL('./saints_cases.json', import.meta.url), 'utf8'));
const built = await esbuild.build({ entryPoints: [fileURLToPath(new URL('../src/lib/saints.ts', import.meta.url))], bundle: true, write: false, format: 'esm', platform: 'node' });
const s = await import(`data:text/javascript,${encodeURIComponent(built.outputFiles[0].text)}`);

test('finding saints', () => { for (const [q, want] of C.find) assert.deepEqual(s.findSaints(q).map((x) => x.name), want, q); });
test('saints of a day, on either calendar', () => {
  for (const [when, cal, want] of C.day) {
    const [y, m, d] = when.split('-').map(Number);
    assert.deepEqual(s.saintsOn(new Date(y, m - 1, d), cal).map((x) => x.name), want, when);
  }
});
test('dates in a question', () => {
  assert.equal(s.dateIn('which saints are on December 6?', 2026).getDate(), 6);
  assert.equal(s.dateIn('saints of 25 march', 2026).getMonth(), 2);
});
