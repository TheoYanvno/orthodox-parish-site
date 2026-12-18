// Leaf's briefing for the clergy when they sign in.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const built = await esbuild.build({
  entryPoints: [fileURLToPath(new URL('../src/lib/briefing.ts', import.meta.url))],
  bundle: true, write: false, format: 'esm', platform: 'node',
});
const { clergyBriefing, awayThisWeek } = await import(`data:text/javascript,${encodeURIComponent(built.outputFiles[0].text)}`);
const now = new Date(2026, 11, 17, 9);

test('the briefing lists what came in, most urgent first', () => {
  const items = [
    { kind: 'prayer', at: '', text: 'x' }, { kind: 'private', at: '', text: 'y' },
    { kind: 'alert', at: '', text: 'z' }, { kind: 'report', at: '', text: 'w', done: true },
  ];
  const text = clergyBriefing('Fr. Sample Priest', items, 2, now);
  assert.match(text, /^Bless, Fr\. Sample Priest!/);
  assert.ok(text.indexOf('1 safety alert') < text.indexOf('2 prayer requests'));
  assert.match(text, /2 new members to approve/);
  assert.doesNotMatch(text, /flagged/); // the only report is already done
});

test('nothing new says so, and time away this week is listed', () => {
  assert.match(clergyBriefing('Fr. Sample Priest', [], 0, now), /Nothing new has come in/);
  assert.deepEqual(awayThisWeek(now).map((a) => a.kind), ['Sick day']);
  assert.ok(awayThisWeek(new Date(2026, 11, 28)).some((a) => a.kind === 'Time off'));
});

test("Leaf's update walks through what's new since the last one", async () => {
  const { briefingStops, newSince } = await import(`data:text/javascript,${encodeURIComponent(built.outputFiles[0].text)}`);
  const items = [
    { kind: 'prayer', at: '2026-12-17T08:00:00Z', from: 'Helen', text: 'For my sister' },
    { kind: 'message', at: '2026-12-16T08:00:00Z', from: 'George', text: 'House blessing' },
    { kind: 'concern', at: '2026-12-17T08:30:00Z', text: 'confidential' },
  ];
  assert.equal(newSince(items, '2026-12-17T00:00:00Z').length, 1); // the concern never shows; the message is older
  const stops = briefingStops('Fr. Sample Priest', items, [{ name: 'Thomas' }], now, '2026-12-17T00:00:00Z');
  assert.match(stops[0][2], /^Bless, Fr\. Sample Priest!/);
  assert.match(stops[0][2], /1 new thing/);
  assert.ok(stops.some(([, t, text]) => t[0] === '[data-stat=waiting]' && /Thomas/.test(text)));
  assert.ok(stops.some(([, , text]) => /Helen/.test(text)));
  assert.ok(stops.every(([route]) => route === 'admin'));
  assert.ok(!stops.some(([, , text]) => /confidential/.test(text)));
  const quiet = briefingStops('Fr. Sample Priest', [], [], now, '2026-12-17T00:00:00Z');
  assert.match(quiet[0][2], /Nothing new has come in since your last update/);
});

test("only the rector sees why someone is away", async () => {
  const { awayLine } = await import(`data:text/javascript,${encodeURIComponent(built.outputFiles[0].text)}`);
  const a = { who: 'Dn. Sample Deacon', from: '2026-12-18', to: '2026-12-18', kind: 'Sick day', note: 'flu' };
  assert.match(awayLine(a, true), /Sick day: Dn\. Sample Deacon.*\(flu\)/);
  assert.equal(awayLine(a, false).includes('Sick'), false);
  assert.equal(awayLine(a, false).includes('flu'), false);
  assert.match(awayLine(a, false), /^Away: Dn\. Sample Deacon/);
});
