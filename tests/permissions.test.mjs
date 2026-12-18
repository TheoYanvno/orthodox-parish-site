// The site's permission rules, against the same cases as tests/test_permissions.py.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const built = await esbuild.build({ entryPoints: [fileURLToPath(new URL('../src/lib/permissions.ts', import.meta.url))], bundle: true, write: false, format: 'esm', platform: 'node' });
const { canEdit, canOpen, assignable, isClergy, isHeadClergy, roleOf } = await import(`data:text/javascript,${encodeURIComponent(built.outputFiles[0].text)}`);
const CASES = JSON.parse(readFileSync(new URL('./permission_cases.json', import.meta.url), 'utf8'));
const P = CASES.people;

test('who can change whom follows the parish order', () => {
  for (const [actor, target, want] of CASES.canEdit) assert.equal(canEdit(P[actor], P[target]), want, `${actor} -> ${target}`);
  for (const [who, section, want] of CASES.canOpen) assert.equal(canOpen(P[who], section), want, `${who}: ${section}`);
  for (const [who, count] of CASES.assignable) assert.equal(assignable(P[who]).length, count, who);
  for (const [who, want] of CASES.clergy) assert.equal(isClergy(P[who]), want, who);
  for (const [who, want] of CASES.headClergy) assert.equal(isHeadClergy(P[who], 'dn-head'), want, `head clergy: ${who}`);
});

test('no one below the rector can raise themselves or give a role at or above their own', () => {
  for (const who of CASES.noSelfPromotion.people) {
    const me = P[who];
    assert.equal(canEdit(me, me), false, `${who} can edit themselves`);
    for (const r of assignable(me)) assert.ok(r.rank < roleOf(me).rank, `${who} can give ${r.id}`);
  }
});
