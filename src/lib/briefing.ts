// Leaf's briefing for the clergy when they sign in: what has come in (prayer requests, safety alerts, reports,
// people to approve), what is coming up this week (services, feasts, events) and who is away (time off, sick
// days, holidays from the clergy calendar on the parish office page).
import parish from '../data/parish.json';
import { formatDate, formatTime, upcomingEvents, upcomingFeasts } from './church';
import type { InboxItem } from './inbox';

type Away = { who: string; from: string; to: string; kind: string; note?: string };

const day = (iso: string) => new Date(`${iso}T12:00`);
const short = (d: Date) => formatDate(d, { weekday: 'short', month: 'short', day: 'numeric' });

/** Time off, sick days and holidays that overlap the next `days` days, soonest first. */
export function awayThisWeek(now = new Date(), days = 7): Away[] {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const end = new Date(start.getTime() + days * 86400000);
  return (((parish as any).clergyCalendar || []) as Away[])
    .filter((a) => a.from && day(a.to || a.from) >= start && day(a.from) < end)
    .sort((a, b) => day(a.from).getTime() - day(b.from).getTime());
}

export function clergyBriefing(name: string, items: InboxItem[], waiting: number, now = new Date()): string {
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
  for (const a of awayThisWeek(now)) coming.push(`🗓️ ${a.kind}: ${a.who}, ${a.from === a.to || !a.to ? short(day(a.from)) : `${short(day(a.from))} to ${short(day(a.to))}`}${a.note ? ` (${a.note})` : ''}`);
  if (coming.length) lines.push(`**This week**\n${coming.map((c) => `- ${c}`).join('\n')}`);

  lines.push('Everything is in the [Parish office](#/admin). May God bless your day!');
  return lines.join('\n\n');
}
