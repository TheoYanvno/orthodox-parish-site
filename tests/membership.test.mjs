// Checks the site's membership rules against the same examples as tests/test_membership.py.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const built = await esbuild.build({
  entryPoints: [fileURLToPath(new URL('../src/lib/membership.js', import.meta.url))],
  bundle: true, write: false, format: 'esm', platform: 'node',
});
const { memberFor, membershipYear, badgesEarned, badge } = await import(`data:text/javascript,${encodeURIComponent(built.outputFiles[0].text)}`);
const d = (y, m, dd) => new Date(y, m - 1, dd);
const TODAY = d(2026, 12, 16);

test('member for', () => {
  assert.equal(memberFor(d(2026, 12, 1), TODAY), 'New member');
  assert.equal(memberFor(d(2026, 7, 16), TODAY), 'Member for 5 months');
  assert.equal(memberFor(d(2025, 12, 16), TODAY), 'Member for 1 year');
  assert.equal(memberFor(d(2023, 10, 1), TODAY), 'Member for 3 years, 2 months');
});

test('a badge for each year with a message', () => {
  assert.equal(membershipYear(d(2024, 3, 10), d(2025, 3, 10)), 2);
  const earned = badgesEarned(d(2023, 3, 1), [d(2023, 5, 2), d(2023, 9, 9), d(2024, 7, 19), d(2026, 12, 1)], TODAY).map((b) => b.year);
  assert.deepEqual(earned, [1, 2, 4]);
  assert.equal(badge(12).name, 'Year 12 Tree');
});
