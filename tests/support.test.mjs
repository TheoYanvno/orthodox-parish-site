// The site picks the same self-harm support prayer as tools/support.py, with resources first.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const cases = JSON.parse(await readFile(new URL('./support_cases.json', import.meta.url), 'utf8'));
const built = await esbuild.build({
  entryPoints: [fileURLToPath(new URL('../src/lib/support.ts', import.meta.url))],
  bundle: true, write: false, format: 'esm', platform: 'node',
});
const { pickSupportPrayer, supportResponse } = await import(`data:text/javascript,${encodeURIComponent(built.outputFiles[0].text)}`);

test('the prayer fits the message, the same as the Python tool', () => {
  for (const [message, title] of cases) assert.equal(pickSupportPrayer(message).title, title, message);
});

test('crisis resources come before the prayer', () => {
  const text = supportResponse('I want to die', ['clergy', 'parent']);
  assert.ok(text.indexOf('988') < text.indexOf('🙏'));
  assert.match(text, /741741/);
  assert.match(text, /the clergy and your parent/);
});
