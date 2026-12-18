// Leaf's briefing for the clergy when they sign in: what has come in (prayer requests, safety alerts, reports,
// people to approve), what is coming up this week (services, feasts, events) and who is away (time off, sick
// days, holidays from the clergy calendar on the parish office page).
import parish from '../data/parish.json';
import { formatDate, formatTime, upcomingEvents, upcomingFeasts } from './church';
import type { InboxItem } from './inbox';

type Away = { who: string; from: string; to: string; kind: string; note?: string };

const day = (iso: string) => new Date(`${iso}T12:00`);
const short = (d: Date) => formatDate(d, { weekday: 'short', month: 'short', day: 'numeric' });

/**
 * One line about someone away. Only the top of the parish (the rector, the bishop) sees why and the note; everyone
 * else sees just "Away", so a sick day or a private reason stays private.
 */
export function awayLine(a: Away, full: boolean): string {
  const when = a.from === a.to || !a.to ? short(day(a.from)) : `${short(day(a.from))} to ${short(day(a.to))}`;
  return full ? `${a.kind}: ${a.who}, ${when}${a.note ? ` (${a.note})` : ''}` : `Away: ${a.who}, ${when}`;
}

/** Time off, sick days and holidays that overlap the next `days` days, soonest first. */
export function awayThisWeek(now = new Date(), days = 7): Away[] {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const end = new Date(start.getTime() + days * 86400000);
  return (((parish as any).clergyCalendar || []) as Away[])
    .filter((a) => a.from && day(a.to || a.from) >= start && day(a.from) < end)
    .sort((a, b) => day(a.from).getTime() - day(b.from).getTime());
}

export function clergyBriefing(name: string, items: InboxItem[], waiting: number, now = new Date(), full = true): string {
  const open = items.filter((i) => !i.done);
  const count = (kinds: string[]) => open.filter((i) => kinds.includes(i.kind)).length;
  const alerts = count(['alert']);
  const prayers = count(['prayer', 'private']);
  const reports = count(['report', 'contact']);
  const newcomers = count(['newcomer']);
  const messages = count(['message']);
  const updates = count(['update']);
  // Leaf greets them by the name on their account: "Bless, Fr. Sample Priest!" (a deacon: "Good day, Dn. …!").
  const greeting = /^Dn\.|Deacon/.test(name) ? `Good day, ${name}!` : `Bless, ${name || 'Father'}!`;
  const lines: string[] = [`${greeting} Here is your update for ${formatDate(now, { weekday: 'long', month: 'long', day: 'numeric' })}.`];

  const news: string[] = [];
  if (alerts) news.push(`⚠️ **${alerts} safety ${alerts === 1 ? 'alert' : 'alerts'}**: someone wrote about hurting themselves. Please reach out first.`);
  if (prayers) news.push(`🙏 **${prayers} prayer ${prayers === 1 ? 'request' : 'requests'}**`);
  if (reports) news.push(`🚩 **${reports} ${reports === 1 ? 'message' : 'messages'} Leaf flagged** (unkind words, threats or someone sharing contact details)`);
  if (waiting) news.push(`👤 **${waiting} new ${waiting === 1 ? 'member' : 'members'} to approve**`);
  if (updates) news.push(`🛠️ **${updates} website update ${updates === 1 ? 'request' : 'requests'}** to approve`);
  if (newcomers) news.push(`👋 **${newcomers} ${newcomers === 1 ? 'newcomer' : 'newcomers'}** said hello from Plan a Visit`);
  if (messages) news.push(`✉️ **${messages} ${messages === 1 ? 'message' : 'messages'}** from the Contact page`);
  lines.push(news.length ? news.map((n) => `- ${n}`).join('\n') : 'Nothing new has come in: no prayer requests, alerts or flagged messages.');

  const coming: string[] = [];
  const week = new Date(now.getTime() + 7 * 86400000);
  for (const f of upcomingFeasts(now, 3).filter((f) => f.day <= week)) coming.push(`✨ ${f.name}, ${short(f.day)}`);
  for (const e of upcomingEvents(now, 10).filter((e) => e.day <= week)) coming.push(`📅 ${e.title}, ${short(e.day)}${e.time ? ` at ${formatTime(e.time)}` : ''}`);
  for (const a of awayThisWeek(now)) coming.push(`🗓️ ${awayLine(a, full)}`);
  if (coming.length) lines.push(`**This week**\n${coming.map((c) => `- ${c}`).join('\n')}`);

  lines.push('Everything is in the [Parish office](#/admin). May God bless your day!');
  return lines.join('\n\n');
}

// ---- Leaf's update, walked through on the parish office dashboard ----

const LABEL: Record<string, string> = {
  alert: '⚠️ Safety alert', private: '🙏 Private prayer request', prayer: '🙏 Prayer request', report: '🚩 Flagged message',
  contact: '🚩 Contact details blocked', update: '🛠️ Website update request', newcomer: '👋 Newcomer', message: '✉️ Message', bulletin: '📰 Bulletin sign-up',
};
const ORDER = ['alert', 'private', 'prayer', 'report', 'contact', 'update', 'newcomer', 'message', 'bulletin'];
const clip = (t: string, n = 80) => (t.length > n ? `${t.slice(0, n - 1)}…` : t);
const at = (iso: string) => new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

/** What has come in since the last update (everything still open, the first time), most urgent first. */
export function newSince(items: InboxItem[], since?: string | null): InboxItem[] {
  return items
    .filter((i) => !i.done && i.kind !== 'concern' && (!since || i.at > since))
    .sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind) || (a.at < b.at ? 1 : -1));
}

/** One line about one new item: what it is, from whom, and the words (a safety alert keeps them for the inbox). */
export function describeItem(i: InboxItem): string {
  const from = i.from || i.who ? ` from **${i.from || i.who}**` : '';
  const words = i.kind === 'alert' ? ' Please reach out first.' : i.text ? `: "${clip(i.text)}"` : '';
  return `${LABEL[i.kind] || 'New item'}${from}${words}`;
}

export type BriefStop = [route: string, targets: string[], text: string];

/**
 * Leaf's update as stops on the parish office dashboard: hello and what's new, then each part with news
 * (members to approve, prayer requests, safety, website updates, this week, coming up), then where it all is.
 * `waiting` is the people waiting for approval; `since` is when Leaf last gave this priest an update.
 */
export function briefingStops(name: string, items: InboxItem[], waiting: { name: string }[], now = new Date(), since?: string | null, full = true): BriefStop[] {
  const greeting = /^Dn\.|Deacon/.test(name) ? `Good day, ${name}!` : `Bless, ${name || 'Father'}!`;
  const fresh = newSince(items, since);
  const open = items.filter((i) => !i.done && i.kind !== 'concern');
  const count = (kinds: string[]) => open.filter((i) => kinds.includes(i.kind));
  const stops: BriefStop[] = [];
  const when = since ? `since your last update at ${at(since)}` : 'waiting for you';
  stops.push(['admin', ['.shell-head', 'main'], `${greeting} Here is your update for ${formatDate(now, { weekday: 'long', month: 'long', day: 'numeric' })}. ${
    fresh.length ? `**${fresh.length} new ${fresh.length === 1 ? 'thing' : 'things'}** ${when}. Let me show you.` : `Nothing new has come in ${since ? `since your last update at ${at(since)}` : 'yet'}. Here is what is still open, and the week ahead.`}`]);

  if (waiting.length) {
    stops.push(['admin', ['[data-stat=waiting]', '.stats'], `👤 **${waiting.length} ${waiting.length === 1 ? 'person is' : 'people are'} waiting for you to approve** ${waiting.length === 1 ? 'an account' : 'their accounts'}: ${waiting.map((w) => w.name).join(', ')}. Open the **Inbox** to approve or decline.`]);
  }
  const showNew = (kinds: string[], target: string[], intro: string) => {
    const list = fresh.filter((i) => kinds.includes(i.kind));
    const stillOpen = count(kinds).length;
    if (!list.length && !stillOpen) return;
    const lines = list.slice(0, 4).map((i) => `- ${describeItem(i)}`);
    const more = list.length > 4 ? `\n- …and ${list.length - 4} more in the inbox` : '';
    const older = stillOpen - list.length;
    stops.push(['admin', target, `${intro}${lines.length ? `\n${lines.join('\n')}${more}` : ''}${older > 0 ? `\n\n${older} earlier ${older === 1 ? 'one is' : 'ones are'} still open.` : ''}`]);
  };
  showNew(['alert', 'report', 'contact'], ['[data-stat=safety]', '.stats'], count(['alert']).length ? '**Safety first.** Someone may need you to reach out:' : '**Leaf flagged these in the chat:**');
  showNew(['prayer', 'private'], ['[data-stat=prayers]', '.stats'], '**Prayer requests:**');
  showNew(['update'], ['.dash-todo', '.dash-grid'], '**Website update requests** for you to approve or decline:');
  showNew(['newcomer', 'message', 'bulletin'], ['.dash-activity', '.dash-grid'], '**Newcomers and messages:**');

  const week = awayThisWeek(now).map((a) => `- 🗓️ ${awayLine(a, full)}`);
  stops.push(['admin', ['.dash-week', '.dash-grid'], `**This week** in services${week.length ? ', and who is away:' : '. No one is away.'}${week.length ? `\n${week.join('\n')}` : ''}`]);
  const end = new Date(now.getTime() + 14 * 86400000);
  const coming = [
    ...upcomingFeasts(now, 3).filter((f) => f.day <= end).map((f) => ({ day: f.day, text: `- ✨ ${f.name}, ${short(f.day)}` })),
    ...upcomingEvents(now, 5).filter((e) => e.day <= end).map((e) => ({ day: e.day, text: `- 📅 ${e.title}, ${short(e.day)}${e.time ? ` at ${formatTime(e.time)}` : ''}` })),
  ].sort((a, b) => a.day.getTime() - b.day.getTime()).map((c) => c.text);
  if (coming.length) stops.push(['admin', ['.dash-coming', '.dash-grid'], `**Coming up** in the next two weeks:\n${coming.join('\n')}`]);
  stops.push(['admin', ['.shell-side', '.shell'], 'Everything is here in the **Parish office**: the inbox, announcements and events, services, people and settings. Ask me for an update any time, and I\'ll tell you what\'s new. May God bless your day!']);
  return stops;
}
