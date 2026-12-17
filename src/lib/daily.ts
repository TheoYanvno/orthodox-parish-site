// What Leaf posts in the chat rooms on its own: a prayer and a saint each day, and reminders of
// services and feasts coming up. The prayers come from tools/build_leaf.py (src/data/leaf.json).
import leaf from '../data/leaf.json';
import parish from '../data/parish.json';
import { intercessionFor as prayerFor, pickPrayer } from './prayers';
import { formatDate, formatTime, saintOfTheWeek, upcomingEvents, upcomingFeasts, upcomingServices } from './church';

const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();
const dayOfYear = (d: Date) => Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(d.getFullYear(), 0, 0)) / 86400000);

/** Today's prayer: the list is said in turn, one a day. */
export function prayerOfTheDay(now = new Date()): { name: string; text: string } {
  return leaf.prayers[dayOfYear(now) % leaf.prayers.length];
}

/** Leaf's morning post: a prayer, and the saint of the day (or, if none is listed for today, of the week). */
export function dailyPost(now = new Date()): string {
  const prayer = prayerOfTheDay(now);
  const saint = saintOfTheWeek(now);
  const today = sameDay(saint.next, now);
  return [
    `☀️ **Good morning! ${formatDate(now)}**`,
    `**Prayer for today: ${prayer.name}**\n${prayer.text}`,
    `**${today ? 'Saint of the day' : 'Saint of the week'}: ${saint.name}**${today ? '' : ` (${saint.feasts.split(';')[0]})`}\n${saint.blurb}`,
  ].join('\n\n');
}

/** Reminders for services in the next 24 hours and Great Feasts in the next three days. */
export function reminders(now = new Date()): string[] {
  const soon = new Date(now.getTime() + 24 * 3600000);
  const services = upcomingServices(now)
    .filter((s) => s.start > now && s.start <= soon)
    .map((s) => `🔔 **Reminder:** ${s.name} ${sameDay(s.start, now) ? 'today' : 'tomorrow'} at ${formatTime(s.time)} at ${parish.shortName || parish.name}.${s.streamed ? ' It will also be streamed on [Watch Live](#/live).' : ''}`);
  const inThree = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 3);
  const feasts = upcomingFeasts(now, 4)
    .filter((f) => f.day <= inThree)
    .map((f) => `✨ **${f.name}** is ${sameDay(f.day, now) ? 'today' : formatDate(f.day)}. See the [feast calendar](#/services) for services.`);
  const events = upcomingEvents(now, 10)
    .filter((e) => e.day <= inThree)
    .map((e) => `📅 **${e.title}** ${sameDay(e.day, now) ? 'today' : formatDate(e.day, { weekday: 'long', month: 'long', day: 'numeric' })}${e.time ? ` at ${formatTime(e.time)}` : ''}${e.where ? ` (${e.where})` : ''}.`);
  return [...services, ...feasts, ...events];
}

/** The general prayer Leaf offers when no prayer in the collection fits a request. */
export const prayerForRequest: string = leaf.prayerForRequest;

/**
 * The intercession Leaf offers with a shared prayer request: the one from the collection that fits, prayed
 * for the member by name ("this member" when the request is shared without a name), or the general one.
 */
export function intercessionFor(request: string, name = 'this member'): string {
  const o = pickPrayer(request);
  return o ? `**Let us pray (${o.title.toLowerCase()}):**\n${prayerFor(o, name)}` : `**Let us pray:**\n${prayerForRequest}`;
}
