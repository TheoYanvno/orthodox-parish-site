// Urgent notices come down by themselves after their last day, at the parish, wherever the visitor is.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const built = await esbuild.build({ entryPoints: [fileURLToPath(new URL('../src/lib/notice.ts', import.meta.url))], bundle: true, write: false, format: 'esm', platform: 'node' });
const { noticeShowing, parishToday } = await import(`data:text/javascript,${encodeURIComponent(built.outputFiles[0].text)}`);

test('an urgent notice shows through its last day and then comes down', () => {
  const n = { text: 'Vespers is cancelled tonight.', until: '2026-12-19' };
  assert.equal(noticeShowing(n, new Date('2026-12-19T12:00:00Z')), true);
  assert.equal(noticeShowing(n, new Date('2026-12-20T12:00:00Z')), false);
  // 11 PM on the 19th in Orlando is already the 20th in UTC: still showing at the parish
  assert.equal(noticeShowing(n, new Date('2026-12-20T04:00:00Z')), true);
  assert.equal(noticeShowing(n, new Date('2026-12-20T05:30:00Z')), false); // 12:30 AM on the 20th in Orlando
  assert.equal(noticeShowing({ text: '  ', until: '2027-01-01' }, new Date('2026-12-19T12:00:00Z')), false);
  assert.equal(noticeShowing({ text: 'No date', until: '' }, new Date('2026-12-19T12:00:00Z')), true);
  assert.equal(noticeShowing(null), false);
  assert.equal(parishToday(new Date('2026-12-20T04:00:00Z')), '2026-12-19');
});
