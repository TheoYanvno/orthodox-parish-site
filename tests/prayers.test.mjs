// The site picks the same prayers as tools/prayers.py, from the same cases.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const cases = JSON.parse(await readFile(new URL('./prayer_cases.json', import.meta.url), 'utf8'));
const built = await esbuild.build({
  entryPoints: [fileURLToPath(new URL('../src/lib/prayers.ts', import.meta.url))],
  bundle: true, write: false, format: 'esm', platform: 'node',
});
const { pickPrayer, reviewed, OCCASIONS } = await import(`data:text/javascript,${encodeURIComponent(built.outputFiles[0].text)}`);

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

test("the clergy's review decides which prayers Leaf uses", async () => {
  const REVIEW = JSON.parse(readFileSync(new URL('./prayer_review_cases.json', import.meta.url), 'utf8'));
  const sup = await esbuild.build({ entryPoints: [fileURLToPath(new URL('../src/lib/support.ts', import.meta.url))], bundle: true, write: false, format: 'esm', platform: 'node' });
  const { reviewedSupport, SUPPORT_PRAYERS } = await import(`data:text/javascript,${encodeURIComponent(sup.outputFiles[0].text)}`);
  const all = reviewed(OCCASIONS, REVIEW.review);
  const numbers = new Set(all.map((o) => o.number));
  for (const n of REVIEW.allNumbersInclude) assert.ok(numbers.has(n), `keeps ${n}`);
  for (const n of REVIEW.allNumbersExclude) assert.ok(!numbers.has(n), `drops ${n}`);
  const e = all.find((o) => o.number === REVIEW.edited.number);
  assert.equal(e.title, REVIEW.edited.title);
  assert.equal(e.intercession, REVIEW.edited.intercession);
  assert.deepEqual(reviewed(OCCASIONS, REVIEW.review, true).map((o) => o.number).sort((a, b) => a - b), REVIEW.onlyApprovedNumbers);
  for (const [request, number] of REVIEW.pick) assert.equal(pickPrayer(request, all).number, number);
  const r = REVIEW.support;
  assert.deepEqual(reviewedSupport(SUPPORT_PRAYERS, r.review, true).map((p) => p.number), r.onlyApprovedNumbers);
  assert.equal(reviewedSupport(SUPPORT_PRAYERS, {}, true).length, r.noneApprovedCount);
  assert.equal(reviewedSupport(SUPPORT_PRAYERS, r.review)[9].text, r.editedText);
});
