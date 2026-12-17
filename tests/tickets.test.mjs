// Checks the site's ticket rules against the same examples as tests/test_tickets.py.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';
import { readFileSync } from 'node:fs';
const CASES = JSON.parse(readFileSync(new URL('./ticket_intent_cases.json', import.meta.url), 'utf8'));

const built = await esbuild.build({
  entryPoints: [fileURLToPath(new URL('../src/lib/tickets.ts', import.meta.url))],
  bundle: true, write: false, format: 'esm', platform: 'node',
});
const { check, priority, ticketNumber, ticketIntent, ticketRoute, ticketKind } = await import(`data:text/javascript,${encodeURIComponent(built.outputFiles[0].text)}`);
const GOOD = { kind: 'content', name: 'Fr. Sample', email: 'office@example.org', details: 'Please add the Lenten schedule.' };

test('tickets', () => {
  assert.equal(ticketNumber(1), 'PS-1001');
  assert.deepEqual(check(GOOD), []);
  assert.equal(check({ kind: 'x', name: '', email: 'nope', details: 'hi' }).length, 4);
  assert.equal(priority({ ...GOOD, kind: 'broken' }), 'urgent');
  assert.equal(priority(GOOD), 'normal');
  assert.equal(priority({ ...GOOD, details: 'The schedule for this Sunday is wrong' }), 'urgent');
});

test('Leaf files tickets', () => {
  for (const [text, want] of CASES.intent) assert.equal(ticketIntent(text), want, text);
  for (const [kind, role, want] of CASES.route) assert.equal(ticketRoute(kind, role), want, `${kind} ${role}`);
  for (const [kind, details, want] of CASES.kind) assert.equal(ticketKind(kind, details), want, details);
});
