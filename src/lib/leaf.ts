// Leaf, the parish helper: picks the best answer for a question (the same way as tools/build_leaf.py)
// and fills it in from the parish settings and the Church calendar at the moment it is asked.
import leaf from '../data/leaf.json';
import parish from '../data/parish.json';
import { checkMessage } from './moderation';
import { detectLanguage, findLanguage, languageRequest, type Language } from './language';
import { categoryOf, pickPrayer } from './prayers';
import { supportResponse } from './support';
import { correct, isFollowUp, nearMisses, normalize, reviewedKnowledge, route, vocabulary, type KnowledgeEntry } from './leafKnowledge';
import { noticeShowing } from './notice';
import { SAINTS, dateIn, feastDate, findSaints, saintsOn, type Saint } from './saints';
import {
  currentFast, dayName, fastingOn, readingsLink, formatDate, formatTime, fullAddress, liveNow, mapsLink, nextService, nextStream, saintOfTheWeek,
  upcomingFeasts,
} from './church';

export function bestTopic(question: string): string | null {
  return bestTopicScored(question)[0];
}

/** The best of Leaf's own topics and its score, the same as best_topic_scored in tools/build_leaf.py. */
export function bestTopicScored(question: string): [string | null, number] {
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
  return [best, bestScore];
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
    parishName: parish.name,
    notice: noticeShowing((parish as any).notice, now)
      ? `**Important notice:** ${(parish as any).notice.text}`
      : "There's no urgent notice right now. If a service is cancelled, the parish posts a notice at the top of every page.",
    safeguarding: safeguardingLine(),
    outsideHelp: ((parish as any).safeguarding?.outsideHelp || []).map((h) => `- **${h.name}:** ${h.how}`).join('\n') || '- **Emergency:** call 911',
    reportingDuty: (parish as any).safeguarding?.reportingDuty || '',
  };
}

function safeguardingLine(): string {
  const g = (parish as any).safeguarding || {};
  return [g.person || g.name, g.email, g.phone].filter(Boolean).join(', ');
}

/** Leaf's knowledge base after the clergy's review in the parish office (safety answers always stay). */
export function parishKnowledge(l: any = (parish as any).leaf || {}): KnowledgeEntry[] {
  return reviewedKnowledge((leaf as any).knowledge || [], l.responses, Boolean(l.onlyApproved), l.humor !== false);
}

/** Every knowledge-base entry as it comes from the source, before review. */
export const allKnowledge = (): KnowledgeEntry[] => (leaf as any).knowledge || [];

/** An answer with its {placeholders} filled in from the parish settings. */
export const fillAnswer = (text: string, now = new Date()) => { const v = values(now); return text.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? ''); };

/** What Leaf would answer with these (perhaps unsaved) Leaf settings: for "Test Leaf" in the parish office. */
export function previewAnswer(question: string, settings: any, now = new Date()): { text: string; source: string } {
  const verdict = checkMessage(question);
  if (!verdict.allowed) return { text: verdict.action === 'support' ? supportResponse(question) : verdict.message, source: verdict.action === 'support' ? 'Crisis support (always on)' : 'Blocked by the safety checks' };
  const kb = parishKnowledge(settings);
  const picked = route(question, kb, bestTopicScored(question));
  if (picked?.[0] === 'kb') { const e = kb.find((x) => x.id === picked[1]); return { text: fillAnswer(e.answer, now), source: `${e.category}: ${e.subject}` }; }
  const topic = leaf.topics.find((t) => t.id === picked?.[1]);
  return { text: fillAnswer(topic ? topic.answer : leaf.fallback, now), source: topic ? `Leaf's own answer: ${topic.id}` : "Leaf's fallback answer" };
}

function switchText(l: Language): string {
  if (l.code === 'en') return 'Switched the website back to **English**.';
  const menu = l.ui ? `The menu is now in ${l.name}` : `The menu stays in English for now`;
  return `Switched the website to **${l.native}** (${l.name}). ${menu}, and the **Google Translate** link at the top opens the whole page in ${l.name}. Say "English" to switch back.`;
}

// Returns { text, kind } where kind is 'answer', 'fallback', 'blocked' or 'support'.
/** What Leaf says back. `language` is set when the website should switch to that language. */
export type LeafReply = {
  text: string;
  kind: 'answer' | 'fallback' | 'blocked' | 'support' | 'command' | 'language';
  suggest?: { label: string; ask: string }[];
  command?: string;
  rest?: string;
  topic?: string | null;
  language?: string;
};

// `current` is the website's language now, so Leaf doesn't announce a switch to the language already showing.
export function askLeaf(question: string, now = new Date(), current = 'en', last?: string): LeafReply {
  const verdict = checkMessage(question);
  if (!verdict.allowed) return verdict.action === 'support' ? { text: supportResponse(question), kind: 'support' } : { text: verdict.message, kind: 'blocked' };
  const wanted = languageRequest(question);
  if (wanted) return { text: switchText(wanted), kind: 'language', language: wanted.code };
  // Written in another language? Answer, and switch the page to that language too.
  const detected = question.trim().startsWith('/') ? null : detectLanguage(question);
  if (detected && detected !== 'en' && detected !== current) {
    const reply = prayerAnswer(question) || answer(question, now, last);
    const l = findLanguage(detected);
    return { ...reply, language: detected, text: `I see you wrote in **${l.native}**, so I switched the website to ${l.name}. ${l.ui ? 'The menu is in ' + l.name + ', and the' : 'The'} **Google Translate** link at the top shows the whole page in ${l.name}. I answer in English for now:\n\n${reply.text}` };
  }
  return saintAnswer(question, now) || prayerAnswer(question) || answer(question, now, last);
}

// Saints (content/synaxarion.txt): "Who was St. Spyridon?", "When is my name day? I'm Katie", "Today's saints",
// "Which saints are on December 6?". Only when the question is about saints, so a name alone doesn't trigger it.
function saintAnswer(question: string, now: Date): LeafReply | null {
  const q = question.trim();
  if (q.startsWith('/')) return null;
  const cal = (parish as any).calendar === 'old' ? 'old' : 'new';
  const card = (s: Saint) => `**${s.name}**${s.kind ? ` · ${s.kind}` : ''}${s.lived ? ` · ${s.lived}` : ''}\n${s.about}\nFeast: ${feastDate(s, cal)}.`;
  const list = (title: string, items: Saint[]) => `${title}\n${items.map((s) => `- **${s.name}**: ${s.about}`).join('\n')}`;
  const today = /\b(today|todays|tonight)\b/i.test(q) && /\b(saints?|commemorat\w*|feast)\b/i.test(q) || /\bsaint of the day\b/i.test(q);
  const tomorrow = /\btomorrow\b/i.test(q) && /\b(saints?|feast)\b/i.test(q);
  if (today || tomorrow) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + (tomorrow ? 1 : 0));
    const found = saintsOn(day, cal);
    const when = tomorrow ? 'Tomorrow' : 'Today';
    return { kind: 'answer', topic: 'saints', text: found.length ? list(`${when} the Church remembers:`, found) : `I don't have a saint listed for ${when.toLowerCase()} yet. Every day the Church remembers many saints; the priest or a church calendar has the full list.` };
  }
  const on = /\b(saints?|feast|commemorat\w*)\b/i.test(q) ? dateIn(q, now.getFullYear()) : null;
  if (on) {
    const found = SAINTS.filter((s) => s.month === on.getMonth() + 1 && s.day === on.getDate());
    return { kind: 'answer', topic: 'saints', text: found.length ? list(`On ${feastDate(found[0], 'new')} (on the new calendar) the Church remembers:`, found) : "I don't have a saint listed for that day yet." };
  }
  const nameDay = /\bname ?day\b/i.test(q);
  if (!nameDay && !/\b(st|saint|feast day|who (is|was)|tell me about)\b/i.test(q)) return null;
  const found = findSaints(q);
  if (!found.length) return nameDay ? { kind: 'answer', topic: 'saints', text: "Tell me your name, like \"When is my name day? My name is Helen,\" and I'll look for your saint. The priest can help if your name isn't in my list." } : null;
  if (found.length === 1 || nameDay) {
    const s = found[0];
    return { kind: 'answer', topic: 'saints', text: nameDay ? `Your name day is **${feastDate(s, cal)}**, the feast of ${s.name}.\n${s.about}${found.length > 1 ? `\n\nOthers with your name: ${found.slice(1, 4).map((x) => `${x.name} (${feastDate(x, cal)})`).join(', ')}.` : ''}` : card(s) };
  }
  return { kind: 'answer', topic: 'saints', text: `Several saints share that name. Which one did you mean?`, suggest: found.slice(0, 4).map((s) => ({ label: s.name, ask: `Who was ${s.name.split(';')[0]}?` })) };
}

// "Can you give me a prayer for my exam?", "Pray for my mother's surgery": a personal prayer from the collection.
function prayerAnswer(question: string): LeafReply | null {
  if (question.trim().startsWith('/') || !/\b(pray|prayer|prayers|praying)\b/i.test(question)) return null;
  const o = pickPrayer(question);
  if (!o) return null;
  const c = categoryOf(o);
  return {
    kind: 'answer',
    topic: 'prayer',
    text: `🙏 **A prayer: ${o.title}**\n${o.prayer}\n\n${c?.scripture ? `For reflection: ${c.scripture}. ` : ''}To ask others to pray, use /prayer in the members' chat, or send a private request to the clergy on the [Contact page](#/contact).`,
  };
}

// Leaf's answer to an allowed question or command, in English.
// The words Leaf knows, for fixing typos: from his answers (as the clergy left them) and his own topics.
let vocabCache: { key: string; words: Map<string, string> } | null = null;
function vocab() {
  const kb = parishKnowledge();
  const key = String(kb.length);
  if (!vocabCache || vocabCache.key !== key) vocabCache = { key, words: vocabulary(kb, leaf.topics.flatMap((t) => t.keywords)) };
  return vocabCache.words;
}

function answer(question: string, now: Date, last?: string): LeafReply {
  const cmd = question.trim().match(/^(\/[a-z]+)\b\s*(.*)$/i);
  if (cmd) {
    const c = leaf.commands.find((x) => x.command === cmd[1].toLowerCase());
    const v = values(now);
    if (c) return { text: c.answer.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? ''), kind: 'command', command: c.command, rest: cmd[2] };
    return { text: `I don't know ${cmd[1]}. Type /help to see what I can do.`, kind: 'fallback' };
  }
  const fill = (t: string) => { const v = values(now); return t.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? ''); };
  const kb = parishKnowledge();
  const find = (q: string) => route(q, kb, bestTopicScored(q));
  // As asked; then with typos fixed ("vesprs" → "vespers"); then, for a short follow-up like "what about
  // Saturday?", together with the question before it.
  const fixed = correct(question, vocab());
  let picked = (fixed !== normalize(question).trim() ? find(fixed) : null) || find(question); // only unknown words are changed
  if (!picked && last && isFollowUp(question)) picked = find(`${last} ${question}`) || find(correct(`${last} ${question}`, vocab()));
  if (picked?.[0] === 'kb') {
    const e = kb.find((x) => x.id === picked[1]);
    return { text: fill(e.answer), kind: 'answer', topic: e.id };
  }
  const id = picked?.[1] ?? null;
  const topic = leaf.topics.find((t) => t.id === id);
  if (topic) return { text: fill(topic.answer), kind: 'answer', topic: id };
  // Not sure: offer the answers the question came closest to, as buttons.
  const near = nearMisses(fixed, kb).map((e) => ({ label: e.subject.replace(/^./, (c) => c.toUpperCase()), ask: e.subject }));
  return { text: near.length ? "I'm not sure I understood. Did you mean one of these?" : fill(leaf.fallback), kind: 'fallback', topic: null, suggest: near };
}

export const suggestions = leaf.suggestions;
export const commands = leaf.commands;

/** Leaf's face for an answer, from his character sheet: concerned for safety, peaceful for prayer, and so on. */
export type LeafMood = 'happy' | 'thinking' | 'joyful' | 'concerned' | 'peaceful' | 'excited' | 'curious' | 'supportive' | 'gentle' | 'resting';
const MOOD_BY_CATEGORY: Record<string, LeafMood> = {
  'Crisis support': 'concerned', Safeguarding: 'concerned', 'Emotional support': 'supportive', 'Grief and illness': 'gentle',
  Prayer: 'peaceful', 'Small talk': 'joyful', 'Feasts and fasting': 'excited', 'Faith questions': 'gentle', Seedlings: 'concerned',
};
export function moodOf(r: { kind?: string; topic?: string | null }): LeafMood {
  if (r.kind === 'support' || r.kind === 'blocked') return 'concerned';
  if (r.kind === 'fallback') return 'curious';
  if (r.topic === 'prayer') return 'peaceful';
  if (r.topic === 'greeting') return 'joyful';
  if (r.topic === 'feasts') return 'excited';
  const e = r.topic?.startsWith('kb-') ? allKnowledge().find((x) => x.id === r.topic) : null;
  return (e && MOOD_BY_CATEGORY[e.category]) || 'happy';
}
