// Checks that the site's Leaf picks the same answers as tools/build_leaf.py, using the same cases.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const cases = JSON.parse(await readFile(new URL('./leaf_cases.json', import.meta.url), 'utf8'));
const built = await esbuild.build({
  entryPoints: [fileURLToPath(new URL('../src/lib/leaf.js', import.meta.url))],
  bundle: true, write: false, format: 'esm', platform: 'node',
});
const { bestTopic, askLeaf } = await import(`data:text/javascript,${encodeURIComponent(built.outputFiles[0].text)}`);

test('questions find the right answer', () => {
  for (const [q, topic] of cases) assert.equal(bestTopic(q), topic, q);
});

test('answers are filled in, with no placeholders left', () => {
  for (const [q] of cases) assert.doesNotMatch(askLeaf(q, new Date(2026, 11, 16, 11)).text, /\{\w+\}/, q);
});

test('Leaf answers the next service and the fast', () => {
  const now = new Date(2026, 11, 16, 11);
  assert.match(askLeaf('When is the next service?', now).text, /Vespers and Akathist, Wednesday, December 16 at 6:30 PM/);
  assert.match(askLeaf('Is it a fast day?', now).text, /Nativity Fast/);
});

test('Leaf will not repeat bad language and points to help in a crisis', () => {
  assert.equal(askLeaf('what the hell is this shit').kind, 'blocked');
  assert.match(askLeaf('I want to die').text, /988/);
});

test('commands answer, and /help lists them all', () => {
  const help = askLeaf('/help').text;
  for (const c of ['/resources', '/study', '/rules', '/new', '/report', '/prayer']) assert.match(help, new RegExp(c));
  assert.equal(askLeaf('/prayer for my grandmother').rest, 'for my grandmother');
  assert.match(askLeaf('/nonsense').text, /\/help/);
});
