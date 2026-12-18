// Moving to another parish in the site (src/lib/transfer.ts), with the same cases as tools/transfer.py,
// and the chat closing to anyone whose parish is another one.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const C = JSON.parse(await readFile(new URL('./transfer_cases.json', import.meta.url), 'utf8'));
const load = async (f) => { const b = await esbuild.build({ entryPoints: [fileURLToPath(new URL(f, import.meta.url))], bundle: true, write: false, format: 'esm', platform: 'node' }); return import(`data:text/javascript,${encodeURIComponent(b.outputFiles[0].text)}`); };
const t = await load('../src/lib/transfer.ts');
const a = await load('../src/lib/access.ts');

test('who may ask to join', () => { for (const [p, want] of C.checks) assert.equal(t.joinCheck(p, C.site, C.items), want, JSON.stringify(p)); });
test('moving takes the children and leaves the role', () => {
  const m = C.move;
  assert.deepEqual(t.transferChanges(m.person, C.site, m.children, m.on), m.want);
  assert.equal(t.transferChanges(C.bishop, C.site, [], m.on).b.role, 'bishop');
});
test("another parish's member gets none of this parish's chat", () => {
  const adult = { approved: true, birthdate: new Date(1990, 1, 1) };
  assert.equal(a.access('network', { ...adult, home: 'St. Example' }, new Date(2026, 11, 17), undefined, 'St. Example'), 'post');
  assert.equal(a.access('network', { ...adult, home: 'Holy Trinity' }, new Date(2026, 11, 17), undefined, 'St. Example'), 'none');
});
