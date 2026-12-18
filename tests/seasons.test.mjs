// The seasonal themes (src/lib/seasons.ts), with the same cases as tools/seasons.py.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const C = JSON.parse(await readFile(new URL('./seasons_cases.json', import.meta.url), 'utf8'));
const built = await esbuild.build({ entryPoints: [fileURLToPath(new URL('../src/lib/seasons.ts', import.meta.url))], bundle: true, write: false, format: 'esm', platform: 'node' });
const s = await import(`data:text/javascript,${encodeURIComponent(built.outputFiles[0].text)}`);

test('the theme for each day', () => {
  for (const c of C) assert.equal(s.season(c.date, c.calendar, c.patron, c.settings), c.theme, c.why);
});
test('Pascha', () => {
  assert.deepEqual([2026, 2027, 2028].map((y) => new Date(s.paschaUTC(y)).toISOString().slice(0, 10)), ['2026-04-12', '2027-05-02', '2028-04-16']);
});
test('the parish day follows the parish time zone', () => {
  assert.equal(s.parishDay(new Date('2026-12-25T03:00:00Z'), 'America/New_York'), '2026-12-24');
});
