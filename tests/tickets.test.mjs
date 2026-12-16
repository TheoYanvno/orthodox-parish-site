// Checks the site's ticket rules against the same examples as tests/test_tickets.py.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const built = await esbuild.build({
  entryPoints: [fileURLToPath(new URL('../src/lib/tickets.js', import.meta.url))],
  bundle: true, write: false, format: 'esm', platform: 'node',
});
const { check, priority, ticketNumber } = await import(`data:text/javascript,${encodeURIComponent(built.outputFiles[0].text)}`);
const GOOD = { kind: 'content', name: 'Fr. Sample', email: 'office@example.org', details: 'Please add the Lenten schedule.' };

test('tickets', () => {
  assert.equal(ticketNumber(1), 'PS-1001');
  assert.deepEqual(check(GOOD), []);
  assert.equal(check({ kind: 'x', name: '', email: 'nope', details: 'hi' }).length, 4);
  assert.equal(priority({ ...GOOD, kind: 'broken' }), 'urgent');
  assert.equal(priority(GOOD), 'normal');
  assert.equal(priority({ ...GOOD, details: 'The schedule for this Sunday is wrong' }), 'urgent');
});
