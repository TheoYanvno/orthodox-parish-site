// Checks the site's chat moderator against the same cases as tests/test_moderation.py.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const cases = JSON.parse(await readFile(new URL('./moderation_cases.json', import.meta.url), 'utf8'));
const built = await esbuild.build({
  entryPoints: [fileURLToPath(new URL('../src/lib/moderation.ts', import.meta.url))],
  bundle: true, write: false, format: 'esm', platform: 'node',
});
const { checkMessage, alertRecipients } = await import(`data:text/javascript,${encodeURIComponent(built.outputFiles[0].text)}`);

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

test('self-harm goes to the clergy, and to a youth member\'s parent, the same as the Python rules', () => {
  assert.deepEqual(alertRecipients('selfHarm', false, false), ['clergy']);
  assert.deepEqual(alertRecipients('selfHarm', true, true), ['clergy', 'parent']);
  assert.deepEqual(alertRecipients('selfHarm', true, false), ['clergy']);
  assert.deepEqual(alertRecipients('profanity', true, true), []);
});

test('contact details and moving off the site are blocked, the same as the Python rules', () => {
  for (const text of ['text me at 407-555-0199', 'my email is kid123@gmail.com', 'add me on snapchat', 'dm me later', "don't tell your parents", '(904) 294 8013']) {
    assert.equal(checkMessage(text).category, 'contact', text);
  }
  for (const text of ['Vespers is at 6:30 on Saturday', 'Psalm 34:18', 'We raised $1,250 for the food pantry']) assert.ok(checkMessage(text).allowed, text);
  assert.deepEqual(alertRecipients('contact', true, true), ['safeguarding', 'moderators']);
  assert.deepEqual(alertRecipients('contact', false, false), ['moderators']);
});
