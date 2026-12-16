// Leaf, the parish helper: picks the best answer for a question (the same way as tools/build_leaf.py)
// and fills it in from the parish settings and the Church calendar at the moment it is asked.
import leaf from '../data/leaf.json';
import parish from '../data/parish.json';
import { checkMessage } from './moderation.js';
import {
  currentFast, dayName, fastingOn, readingsLink, formatDate, formatTime, fullAddress, liveNow, mapsLink, nextService, nextStream, saintOfTheWeek,
  upcomingFeasts,
} from './church.js';

export function bestTopic(question) {
  const clean = ` ${question.toLowerCase().replace(/'/g, '').replace(/[^a-z]+/g, ' ').trim()} `;
  const words = clean.trim().split(' ');
  let best = null;
  let bestScore = 0;
  for (const t of leaf.topics) {
    let score = 0;
    for (const raw of t.keywords) {
      const k = raw.replace(/'/g, '');
      if (k.includes(' ')) score += clean.includes(` ${k} `) ? 2 : 0;
      else if (words.includes(k) || words.includes(`${k}s`)) score += 1;
    }
    for (const k of t.weak || []) if (words.includes(k)) score += 0.5;
    if (score > bestScore) { best = t.id; bestScore = score; }
  }
  return best;
}

function values(now = new Date()) {
  const next = nextService(now);
  const live = liveNow(now);
  const stream = nextStream(now);
  const fast = currentFast(now);
  const feast = upcomingFeasts(now, 1)[0];
  const year = now.getFullYear();
  const pascha = upcomingFeasts(new Date(year, 0, 1), 40).find((f) => f.name === 'Holy Pascha' && f.day.getFullYear() === year);
  const saint = saintOfTheWeek(now);
  const order = [...parish.schedule].sort((a, b) => ((a.day + 6) % 7) - ((b.day + 6) % 7) || a.time.localeCompare(b.time));
  const rector = parish.clergy[0];
  return {
    nextService: next ? `${next.name}, ${formatDate(next.start)} at ${formatTime(next.time)}` : 'not yet scheduled',
    schedule: order.map((s) => `- ${dayName(s.day)} ${formatTime(s.time)}: ${s.name}`).join('\n'),
    address: fullAddress(),
    mapsLink: mapsLink(),
    phone: parish.phone,
    email: parish.email,
    officeHours: parish.officeHours,
    currentFast: fast
      ? `We are in **${fast.name}**, through ${formatDate(fast.endDate, { month: 'long', day: 'numeric' })}.`
      : 'We are not in one of the four fasting seasons right now.',
    nextFeast: feast ? `${feast.name}, ${formatDate(feast.day)}` : 'in the parish calendar',
    pascha: pascha ? formatDate(pascha.day, { month: 'long', day: 'numeric' }) : 'in the parish calendar',
    saint: saint ? `${saint.name} (${formatDate(saint.next, { month: 'long', day: 'numeric' })}): ${saint.blurb}` : '',
    streamInfo: live
      ? `We're live right now: ${live.name}.`
      : stream ? `The next livestream is ${stream.name}, ${formatDate(stream.start)} at ${formatTime(stream.time)}.` : 'Services are streamed on Sundays.',
    priest: rector ? `${rector.name} is our ${rector.role.toLowerCase()}.` : '',
    announcements: parish.announcements.map((a) => `- ${a}`).join('\n'),
    today: fastingOn(now).text,
    readingsLink: readingsLink(),
    commands: leaf.commands.map((c) => `- **${c.command}**: ${c.about}`).join('\n'),
  };
}

// Returns { text, kind } where kind is 'answer', 'fallback', 'blocked' or 'support'.
export function askLeaf(question, now = new Date()) {
  const verdict = checkMessage(question);
  if (!verdict.allowed) return { text: verdict.message, kind: verdict.action === 'support' ? 'support' : 'blocked' };
  const cmd = question.trim().match(/^(\/[a-z]+)\b\s*(.*)$/i);
  if (cmd) {
    const c = leaf.commands.find((x) => x.command === cmd[1].toLowerCase());
    const v = values(now);
    if (c) return { text: c.answer.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? ''), kind: 'command', command: c.command, rest: cmd[2] };
    return { text: `I don't know ${cmd[1]}. Type /help to see what I can do.`, kind: 'fallback' };
  }
  const id = bestTopic(question);
  const topic = leaf.topics.find((t) => t.id === id);
  const v = values(now);
  const text = (topic ? topic.answer : leaf.fallback).replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');
  return { text, kind: topic ? 'answer' : 'fallback', topic: id };
}

export const suggestions = leaf.suggestions;
export const commands = leaf.commands;
