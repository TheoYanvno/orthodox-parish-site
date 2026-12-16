// Leaf's own posts in the chat rooms: the daily prayer and saint, and reminders.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const built = await esbuild.build({
  entryPoints: [fileURLToPath(new URL('../src/lib/daily.ts', import.meta.url))],
  bundle: true, write: false, format: 'esm', platform: 'node',
});
const { dailyPost, prayerOfTheDay, reminders, prayerForRequest } = await import(`data:text/javascript,${encodeURIComponent(built.outputFiles[0].text)}`);

test('a different prayer each day, in turn', () => {
  const names = new Set();
  for (let d = 1; d <= 7; d++) names.add(prayerOfTheDay(new Date(2026, 11, d)).name);
  assert.equal(names.size, 7);
});

test('the morning post has the prayer and the saint', () => {
  const post = dailyPost(new Date(2026, 11, 6, 8));
  assert.match(post, /Prayer for today/);
  assert.match(post, /Saint of the day: St\. Nicholas of Myra/);
  assert.match(dailyPost(new Date(2026, 11, 7, 8)), /Saint of the week/);
});

test('reminders for services in the next day and feasts in the next three days', () => {
  const r = reminders(new Date(2026, 11, 16, 11)).join('\n');
  assert.match(r, /Vespers and Akathist today at 6:30 PM/);
  assert.match(reminders(new Date(2026, 0, 4, 9)).join('\n'), /Theophany/);
  assert.ok(prayerForRequest.endsWith('Amen.'));
});
