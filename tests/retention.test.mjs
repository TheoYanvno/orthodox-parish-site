// Checks the site's chat clean-up against the same cases as tests/test_retention.py.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const built = await esbuild.build({
  entryPoints: [fileURLToPath(new URL('../src/lib/retention.ts', import.meta.url))],
  bundle: true, write: false, format: 'esm', platform: 'node',
});
const { keepRecent, keepDays, keepEvidence, reportKeepDays, toArchive, keepArchive, archiveDays } = await import(`data:text/javascript,${encodeURIComponent(built.outputFiles[0].text)}`);
const CASES = JSON.parse(readFileSync(new URL('./retention_cases.json', import.meta.url), 'utf8'));

test('chat messages over a month old are deleted', () => {
  assert.deepEqual(keepRecent(CASES.messages, new Date(CASES.now), CASES.days).map((m) => m.id), CASES.kept);
  assert.equal(keepDays(), 30);
});

test('a reported message outlives the chat: its report is kept a year', () => {
  const e = CASES.evidence;
  const now = new Date(CASES.now);
  assert.deepEqual(keepRecent(e.chat, now).map((m) => m.id), e.chatKept);
  assert.deepEqual(keepEvidence(e.inbox, now).map((i) => i.id), e.inboxKept);
  assert.equal(reportKeepDays(), 365);
});

test('messages leaving the chat go to the private archive, which keeps a year', () => {
  const a = CASES.archive;
  const { keep, archive } = toArchive(CASES.messages, new Date(CASES.now), CASES.days);
  assert.deepEqual(keep.map((m) => m.id), a.chatKept);
  assert.deepEqual(archive.map((m) => m.id), a.archived);
  assert.deepEqual(keepArchive(archive, new Date(CASES.now)).map((m) => m.id), a.archiveKept);
  assert.equal(archiveDays(), a.archiveDays);
});
