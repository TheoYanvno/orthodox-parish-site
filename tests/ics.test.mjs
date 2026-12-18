// "Add to calendar" files: weekly services repeat, events are one-off, and text is escaped.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const built = await esbuild.build({ entryPoints: [fileURLToPath(new URL('../src/lib/ics.ts', import.meta.url))], bundle: true, write: false, format: 'esm', platform: 'node' });
const { icsFor, nextWeekly, googleLink, atParish, zoneOffset } = await import(`data:text/javascript,${encodeURIComponent(built.outputFiles[0].text)}`);

test('calendar files open in Google, Apple and Outlook', () => {
  const now = new Date(2026, 11, 17, 10, 0);
  const liturgy = nextWeekly(0, '10:00', now);
  assert.equal(liturgy.getDay(), 0);
  assert.equal(liturgy.getDate(), 20); // Thursday the 17th: the next Sunday is the 20th
  const ics = icsFor([
    { title: 'Divine Liturgy', start: liturgy, minutes: 90, weekly: true, where: '123 Sample Street, Orlando' },
    { title: 'Parish meal; bring a dish', start: new Date(2026, 11, 27, 12, 0) },
    { title: 'Nativity', start: new Date(2026, 11, 25), allDay: true },
  ], now);
  assert.match(ics, /^BEGIN:VCALENDAR\r\n/);
  assert.match(ics, /DTSTART;TZID=America\/New_York:20261220T100000\r\nDTEND;TZID=America\/New_York:20261220T113000/);
  assert.match(ics, /X-WR-TIMEZONE:America\/New_York/);
  assert.match(ics, /RRULE:FREQ=WEEKLY;BYDAY=SU/);
  assert.match(ics, /LOCATION:123 Sample Street\\, Orlando/);
  assert.match(ics, /SUMMARY:Parish meal\\; bring a dish/);
  assert.match(ics, /DTSTART;VALUE=DATE:20261225\r\nDTEND;VALUE=DATE:20261226/);
  assert.equal((ics.match(/BEGIN:VEVENT/g) || []).length, 3);
  assert.equal(nextWeekly(4, '09:00', now).getDate(), 24); // Thursday 9 AM has passed: next week
});

test('the Google Calendar link carries the service, its time and that it repeats', () => {
  const url = new URL(googleLink({ title: 'Divine Liturgy', start: new Date(2026, 11, 20, 10, 0), minutes: 90, weekly: true, where: '123 Sample Street' }));
  assert.equal(url.hostname, 'calendar.google.com');
  assert.equal(url.searchParams.get('text'), 'Divine Liturgy');
  assert.equal(url.searchParams.get('dates'), '20261220T100000/20261220T113000');
  assert.equal(url.searchParams.get('recur'), 'RRULE:FREQ=WEEKLY;BYDAY=SU');
  assert.equal(url.searchParams.get('ctz'), 'America/New_York'); // Google reads the times on the parish's clock
});

test("the parish's clock is right in winter, in summer and for visitors elsewhere", () => {
  assert.equal(zoneOffset('America/New_York', new Date(Date.UTC(2026, 11, 20, 15))), -300); // EST
  assert.equal(zoneOffset('America/New_York', new Date(Date.UTC(2026, 6, 19, 14))), -240); // EDT
  // 10 AM Liturgy at the parish is 15:00 UTC in December and 14:00 UTC in July, whatever this computer's zone is
  assert.equal(atParish(new Date(2026, 11, 20, 10, 0)).toISOString(), '2026-12-20T15:00:00.000Z');
  assert.equal(atParish(new Date(2026, 6, 19, 10, 0)).toISOString(), '2026-07-19T14:00:00.000Z');
  // The Sunday clocks change: 10 AM on March 8, 2026 is already daylight time
  assert.equal(atParish(new Date(2026, 2, 8, 10, 0)).toISOString(), '2026-03-08T14:00:00.000Z');
});
