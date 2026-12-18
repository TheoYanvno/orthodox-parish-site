// The cover-up protections in the site (src/lib/safeguarding.ts), with the same cases as tools/safeguarding.py.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const C = JSON.parse(await readFile(new URL('./safeguarding_cases.json', import.meta.url), 'utf8'));
const built = await esbuild.build({ entryPoints: [fileURLToPath(new URL('../src/lib/safeguarding.ts', import.meta.url))], bundle: true, write: false, format: 'esm', platform: 'node' });
const sg = await import(`data:text/javascript,${encodeURIComponent(built.outputFiles[0].text)}`);

test('people named in an open concern are frozen', () => assert.deepEqual([...sg.frozenIds(C.items)].sort(), C.frozen));
test('named people cannot open the archive', () => { for (const [id, allowed, want] of C.archive) assert.equal(sg.mayOpenArchive({ id }, allowed, C.items), want, id); });
test('the safeguarding person stays while a concern is open', () => {
  assert.equal(sg.mayReplaceSafeguarding(C.items), C.replaceWithOpen);
  assert.equal(sg.mayReplaceSafeguarding(C.items.map((i) => ({ ...i, closed: true }))), C.replaceWhenClosed);
});
test('youth and clergy concerns go to the outside contact', () => { for (const [c, want] of C.outside) assert.equal(sg.needsOutsideCopy(c, C.people), want, JSON.stringify(c)); });
