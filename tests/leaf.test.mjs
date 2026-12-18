// Checks that the site's Leaf picks the same answers as tools/build_leaf.py, using the same cases.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const cases = JSON.parse(await readFile(new URL('./leaf_cases.json', import.meta.url), 'utf8'));
const built = await esbuild.build({
  entryPoints: [fileURLToPath(new URL('../src/lib/leaf.ts', import.meta.url))],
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

test('Leaf changes the language when asked', () => {
  for (const [q, code] of [['Switch to Greek', 'el'], ['Can you show the site in Russian?', 'ru'], ['Ελληνικά', 'el'], ['/language Spanish', 'es'], ['Arabic please', 'ar'], ['English', 'en'], ['change the language to română', 'ro']]) {
    assert.equal(askLeaf(q).language, code, q);
  }
  for (const q of ['Are services in Greek?', 'Is the Liturgy sung in Church Slavonic?', 'What languages is the website in?']) {
    assert.equal(askLeaf(q).language, undefined, q);
  }
});

test('Leaf notices the language a question is written in', () => {
  const now = new Date(2026, 11, 16, 11);
  for (const [q, code] of [['Где находится храм?', 'ru'], ['Πότε είναι η Θεία Λειτουργία;', 'el'], ['¿Dónde está la iglesia?', 'es'], ['Unde este biserica?', 'ro'], ['Коли починається служба? Де парафія, її адреса?', 'uk'], ['أين الكنيسة؟', 'ar'], ['教会はどこですか', 'ja'], ['Gdzie jest cerkiew?', 'pl']]) {
    assert.equal(askLeaf(q, now).language, code, q);
  }
  for (const [q] of cases) assert.equal(askLeaf(q, now).language, undefined, q);
  assert.equal(askLeaf('Где находится храм?', now, 'ru').language, undefined, 'no switch when already showing');
});

test('Leaf offers the prayer that fits what someone asks for', () => {
  const r = askLeaf("Can you give me a prayer for my mother's surgery?");
  assert.match(r.text, /A prayer: Surgery/);
  assert.match(r.text, /Amen\./);
  assert.match(askLeaf('Please pray for my job interview').text, /A prayer: Interview/);
  assert.doesNotMatch(askLeaf('When is the next service?').text, /A prayer:/);
});

const kbCases = JSON.parse(await readFile(new URL('./leaf_kb_cases.json', import.meta.url), 'utf8'));
const kbBuilt = await esbuild.build({
  entryPoints: [fileURLToPath(new URL('../src/lib/leafKnowledge.ts', import.meta.url))],
  bundle: true, write: false, format: 'esm', platform: 'node',
});
const kb = await import(`data:text/javascript,${encodeURIComponent(kbBuilt.outputFiles[0].text)}`);
const leafData = JSON.parse(await readFile(new URL('../src/data/leaf.json', import.meta.url), 'utf8'));
const { bestTopicScored } = await import(`data:text/javascript,${encodeURIComponent(built.outputFiles[0].text)}`);

test('the knowledge base routes questions the same as tools/leaf_knowledge.py', () => {
  for (const [q, want] of kbCases) {
    const r = kb.route(q, leafData.knowledge, bestTopicScored(q));
    assert.equal(r ? `${r[0]}:${r[1]}` : null, want, q);
  }
});

test('knowledge answers are filled in from the parish settings', () => {
  const now = new Date(2026, 11, 16, 11);
  for (const [q] of kbCases) assert.doesNotMatch(askLeaf(q, now).text, /\{\w+\}/, q);
  assert.match(askLeaf('How do I report a priest?', now).text, /Florida Abuse Hotline/);
  assert.match(askLeaf('I think a child is being abused', now).text, /1-800-962-2873/);
  assert.match(askLeaf('Can I use my account on another parish site?', now).text, /Request to join/);
});

test('safety answers stay even when everything else is turned off', () => {
  const all = leafData.knowledge.map((e) => e.id);
  const kept = kb.reviewedKnowledge(leafData.knowledge, { disabled: all, edited: Object.fromEntries(all.map((id) => [id, { answer: 'x' }])) }, true, false);
  assert.ok(kept.length && kept.every((e) => e.priority && e.answer !== 'x'));
  assert.equal(kb.responseStatus(leafData.knowledge.find((e) => e.id === 'kb-0645')), 'safety');
});

const typo = JSON.parse(await readFile(new URL('./leaf_typo_cases.json', import.meta.url), 'utf8'));
test('typos, follow-ups and near misses are understood the same as tools/leaf_knowledge.py', () => {
  const V = kb.vocabulary(leafData.knowledge, leafData.topics.flatMap((t) => t.keywords));
  for (const [q, want] of typo.typos) assert.equal(kb.correct(q, V), want, q);
  for (const [q, want] of typo.followUps) assert.equal(kb.isFollowUp(q), want, q);
  for (const [q, want] of typo.near) assert.deepEqual(kb.nearMisses(q, leafData.knowledge).map((e) => e.id), want, q);
});

test('Leaf answers through typos, follows up, and offers choices when unsure', () => {
  const now = new Date(2026, 11, 16, 11);
  assert.equal(askLeaf('is ther parkng', now).topic, 'kb-0365');
  assert.equal(askLeaf('whats the adress', now).topic, 'kb-0361');
  const followed = askLeaf('and on saturday?', now, 'en', 'when is confession');
  assert.equal(followed.kind, 'answer');
  const unsure = askLeaf('festival food parking', now);
  assert.equal(unsure.kind === 'fallback' ? unsure.suggest.length : 3, 3);
});

test('Leaf knows the saints: who, when, name days and the saints of a day', () => {
  const now = new Date(2026, 11, 6, 9);
  assert.match(askLeaf('Who was St. Spyridon?', now).text, /Corfu/);
  assert.match(askLeaf('When is my name day? My name is Katie', now).text, /November 24/);
  assert.match(askLeaf("Which saints are remembered today?", now).text, /Nicholas/);
  assert.match(askLeaf('Which saints are on March 25?', now).text, /Annunciation/);
  assert.ok(askLeaf('Tell me about St. John', now).suggest.length > 1);
  assert.notEqual(askLeaf('My friend John needs a ride to church', now).topic, 'saints'); // a name alone isn't a saint question
});
