// Checks the site's chat moderator against the same cases as tests/test_moderation.py.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const cases = JSON.parse(await readFile(new URL('./moderation_cases.json', import.meta.url), 'utf8'));
const built = await esbuild.build({
  entryPoints: [fileURLToPath(new URL('../src/lib/moderation.js', import.meta.url))],
  bundle: true, write: false, format: 'esm', platform: 'node',
});
const { checkMessage } = await import(`data:text/javascript,${encodeURIComponent(built.outputFiles[0].text)}`);

test('ordinary messages are allowed', () => {
  for (const text of cases.allowed) assert.ok(checkMessage(text).allowed, text);
});

test('bad messages are caught, in the right category', () => {
  for (const [text, category] of cases.blocked) {
    const v = checkMessage(text);
    assert.equal(v.allowed, false, text);
    assert.equal(v.category, category, text);
  }
});
