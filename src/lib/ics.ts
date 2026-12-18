// "Add to calendar": a small .ics file that Google Calendar, Apple Calendar and Outlook all open. A weekly
// service repeats every week; an event or feast is a single day. Times are the parish's own clock times, marked
// with the parish's time zone, so they come out right for someone in another time zone and across daylight-saving
// changes (a 10 AM Liturgy stays at 10 AM in November and in March).
import parish from '../data/parish.json';

export const parishZone = (): string => (parish as any).timeZone || 'America/New_York';

export type CalendarItem = { title: string; start: Date; minutes?: number; weekly?: boolean; where?: string; note?: string; allDay?: boolean };

const pad = (n: number) => String(n).padStart(2, '0');
const stamp = (d: Date) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
const day = (d: Date) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
// Commas, semicolons and backslashes are escaped, new lines written as \n, as the calendar format asks.
const text = (s: string) => s.replace(/\\/g, '\\\\').replace(/([,;])/g, '\\$1').replace(/\r?\n/g, '\\n');
const DAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];

/** The calendar file for these items. */
export function icsFor(items: CalendarItem[], now = new Date(), zone = parishZone()): string {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Orthodox parish site//EN', 'CALSCALE:GREGORIAN', `X-WR-TIMEZONE:${zone}`];
  items.forEach((it, i) => {
    const end = new Date(it.start.getTime() + (it.minutes || 60) * 60000);
    const next = new Date(it.start.getFullYear(), it.start.getMonth(), it.start.getDate() + 1);
    lines.push('BEGIN:VEVENT', `UID:${day(it.start)}-${i}-${it.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}@parish`, `DTSTAMP:${stamp(now)}`,
      ...(it.allDay ? [`DTSTART;VALUE=DATE:${day(it.start)}`, `DTEND;VALUE=DATE:${day(next)}`] : [`DTSTART;TZID=${zone}:${stamp(it.start)}`, `DTEND;TZID=${zone}:${stamp(end)}`]),
      `SUMMARY:${text(it.title)}`,
      ...(it.where ? [`LOCATION:${text(it.where)}`] : []),
      ...(it.note ? [`DESCRIPTION:${text(it.note)}`] : []),
      ...(it.weekly ? [`RRULE:FREQ=WEEKLY;BYDAY=${DAYS[it.start.getDay()]}`] : []),
      'END:VEVENT');
  });
  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}

/** Saves the file; the phone or computer offers to add it to the calendar. */
export function downloadIcs(name: string, items: CalendarItem[]) {
  const url = URL.createObjectURL(new Blob([icsFor(items)], { type: 'text/calendar;charset=utf-8' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: `${name.replace(/[^\w -]+/g, '').trim() || 'parish'}.ics` });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** The next time a weekly service on this weekday and time ("09:30") happens. */
export function nextWeekly(dayOfWeek: number, time: string, now = new Date()): Date {
  const [h, m] = time.split(':').map(Number);
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m);
  d.setDate(d.getDate() + ((dayOfWeek - d.getDay() + 7) % 7));
  if (d < now) d.setDate(d.getDate() + 7);
  return d;
}

/** A Google Calendar link with the item filled in (Google adds it to the person's calendar when they save). */
export function googleLink(it: CalendarItem, zone = parishZone()): string {
  const end = new Date(it.start.getTime() + (it.minutes || 60) * 60000);
  const next = new Date(it.start.getFullYear(), it.start.getMonth(), it.start.getDate() + 1);
  const q = new URLSearchParams({
    action: 'TEMPLATE', text: it.title, ctz: zone,
    dates: it.allDay ? `${day(it.start)}/${day(next)}` : `${stamp(it.start)}/${stamp(end)}`,
    ...(it.where ? { location: it.where } : {}), ...(it.note ? { details: it.note } : {}),
    ...(it.weekly ? { recur: `RRULE:FREQ=WEEKLY;BYDAY=${DAYS[it.start.getDay()]}` } : {}),
  });
  return `https://calendar.google.com/calendar/render?${q}`;
}

/** The parish's clock offset from UTC at that moment, in minutes (New York: -300 in winter, -240 in summer). */
export function zoneOffset(zone: string, at: Date): number {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
    .formatToParts(at).filter((p) => p.type !== 'literal').map((p) => [p.type, Number(p.value)]));
  return Math.round((Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second) - at.getTime()) / 60000);
}

/**
 * The real moment of a parish clock time. The site works out service times as clock times on this computer's
 * clock ("Sunday 10:00"); for a visitor in another time zone, that is shifted to the moment it happens at the parish.
 */
export function atParish(wall: Date, zone = parishZone()): Date {
  const asUtc = Date.UTC(wall.getFullYear(), wall.getMonth(), wall.getDate(), wall.getHours(), wall.getMinutes(), wall.getSeconds());
  let t = asUtc - zoneOffset(zone, new Date(asUtc)) * 60000;
  t = asUtc - zoneOffset(zone, new Date(t)) * 60000; // once more, for the hour a daylight-saving change moves
  return new Date(t);
}
