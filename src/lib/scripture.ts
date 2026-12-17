// Leaf's answers to questions about Scripture, the same way as tools/scripture.py: book introductions,
// people of the Bible and Orthodox beliefs from AbrahamsTree (src/data/scripture.json), and passages from the
// World English Bible (public/scripture/bible.json, loaded only when someone asks for a passage).
import data from '../data/scripture.json';

const MAX_VERSES = 8;
const NUMBER_WORDS = { first: '1', '1st': '1', i: '1', second: '2', '2nd': '2', ii: '2', third: '3', '3rd': '3', iii: '3' };
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

type Ref = { book: string; chapter: number; from: number | null; to: number | null };
type Bible = Record<string, Record<string, [number, string][]>>;

const BOOK_NAMES: [string, string][] = (() => {
  const names: [string, string][] = [];
  const short: Record<string, string[]> = {};
  for (const b of data.books) {
    for (const n of [b.name, ...b.aliases]) names.push([n.toLowerCase(), b.name]);
    const m = b.name.match(/^(\d )?([A-Za-z]{3})/); // "1 Cor", "Gen": the first three letters, if no other book shares them
    if (m) (short[(m[1] || '') + m[2].toLowerCase()] ||= []).push(b.name);
  }
  for (const [s, books] of Object.entries(short)) if (books.length === 1) names.push([s, books[0]]);
  return names.sort((a, b) => b[0].length - a[0].length);
})();

function clean(text: string): string {
  const t = ` ${text.toLowerCase().replace(/’/g, "'").replace(/[–—]/g, '-')} `;
  return t.replace(/\b(first|1st|second|2nd|third|3rd|iii|ii|i)\s+(?=(samuel|kings|chronicles|esdras|maccabees|corinthians|thessalonians|timothy|peter|john)\b)/g,
    (_, w) => `${NUMBER_WORDS[w]} `);
}

/** A Bible reference in the question: "John 3:16", "Psalm 23", "1 Cor 13:4-7", "first John 4:8". */
export function reference(text: string): Ref | null {
  const t = clean(text);
  for (const [name, book] of BOOK_NAMES) {
    const m = t.match(new RegExp(`(?<![a-z0-9])${esc(name)}\\.?\\s+(\\d{1,3})(?::(\\d{1,3})(?:\\s*-\\s*(\\d{1,3}))?)?(?![\\d:])`));
    if (m) {
      const from = m[2] ? Number(m[2]) : null;
      return { book, chapter: Number(m[1]), from, to: m[3] ? Number(m[3]) : from };
    }
  }
  return null;
}

function mentionsBook(text: string): string | null {
  const t = clean(text);
  for (const [name, book] of BOOK_NAMES) if (name.length > 3 && new RegExp(`(?<![a-z0-9])${esc(name)}(?![a-z])`).test(t)) return book;
  return null;
}

function personNames(name: string): Set<string> {
  const n = name.toLowerCase();
  const out = new Set([n]);
  for (const part of n.split(/ \(|\)/).map((p) => p.trim()).filter(Boolean)) {
    out.add(part);
    out.add(part.replace(/^(the|king|st\.|saint) /, ''));
  }
  return out;
}

/** What kind of Scripture question this is, and what it is about, or null. */
export function classify(question: string): [string, string] | null {
  const t = clean(question);
  const ref = reference(question);
  if (ref) {
    const verses = ref.from ? `:${ref.from}${ref.to !== ref.from ? `-${ref.to}` : ''}` : '';
    return ['reference', `${ref.book} ${ref.chapter}${verses}`];
  }
  if (/\b(book of|what is .+ about|summary of|summarize)\b/.test(t)) {
    const book = mentionsBook(question);
    if (book) return ['book', book];
  }
  const who = `${t.trim()} `.match(/\bwho (was|were|is) ([a-z' ]+?)(?: in the bible)?\s*\??\s*$/);
  if (who) {
    const name = who[2].trim().replace(/^the /, '').replace(/^st\. /, '').replace(/^saint /, '');
    const p = data.people.find((x) => personNames(x.name).has(name));
    if (p) return ['person', p.name];
  }
  if (/\b(orthodox|church)\b.*\b(believe|belief|teach|teaching)|\bwhat do we believe\b/.test(t)) {
    let best: string | null = null;
    let score = 0;
    for (const b of data.beliefs) {
      const words = (b.title.toLowerCase().match(/[a-z]+/g) || []).filter((w) => w.length > 3 && !['holy', 'with', 'come'].includes(w));
      const s = words.filter((w) => new RegExp(`\\b${w}s?\\b`).test(t)).length;
      if (s > score) { best = b.title; score = s; }
    }
    if (best) return ['belief', best];
  }
  if (/\b(bible|scripture|scriptures|verse|verses|passage|god's word)\b/.test(t)) {
    for (const topic of data.topics) {
      if (topic.words.some((w) => new RegExp(`(?<![a-z])${esc(w)}(?![a-z])`).test(t))) return ['topic', topic.words[0]];
    }
  }
  return null;
}

let bible: Promise<Bible> | null = null;
const loadBible = () => (bible ||= fetch('scripture/bible.json').then((r) => r.json()));

/** The reference as written and its text, at most MAX_VERSES verses, the same as tools/scripture.py. */
export function passage(ref: Ref, b: Bible): [string, string] {
  const verses = b[ref.book][String(ref.chapter)];
  if (!verses) return [`${ref.book} ${ref.chapter}`, ''];
  const start = ref.from || 1;
  const end = ref.to || (!ref.from ? start + MAX_VERSES - 1 : start);
  const chosen = verses.filter(([n]) => n >= start && n <= Math.min(end, start + MAX_VERSES - 1));
  if (!chosen.length) return [`${ref.book} ${ref.chapter}`, ''];
  const last = chosen[chosen.length - 1][0];
  const label = `${ref.book} ${ref.chapter}${ref.from || verses.length > MAX_VERSES ? `:${start}${last !== start ? `-${last}` : ''}` : ''}`;
  const more = verses.filter(([n]) => n >= start && n <= end).length > chosen.length || (!ref.from && verses.length > MAX_VERSES);
  return [label, chosen.map(([n, v]) => `[${n}] ${v}`).join(' ') + (more ? ' …' : '')];
}

const FROM_AT = "*From Abraham's Tree.*";

/** Leaf's answer to a Scripture question, or null if it isn't one. */
export async function scriptureAnswer(question: string, load: () => Promise<Bible> = loadBible): Promise<string | null> {
  const found = classify(question);
  if (!found) return null;
  const [kind, key] = found;
  if (kind === 'book') {
    const b = data.books.find((x) => x.name === key);
    return `📖 **The book of ${b.name}**\n${b.intro || 'One of the books of the Bible.'}\n\nIt has ${b.chapters} ${b.chapters === 1 ? 'chapter' : 'chapters'}. Ask me for a passage, like "${b.name} 1".\n\n${FROM_AT}`;
  }
  if (kind === 'person') {
    const p = data.people.find((x) => x.name === key);
    return `📖 **${p.name}**\n${p.note || 'A person of the Bible.'}\n\nRead about ${p.name.replace(/^(The|King|St\.) /, '').split(' (')[0]} in ${p.book} ${p.chapter}. Ask me "${p.book} ${p.chapter}" to read it.\n\n${FROM_AT}`;
  }
  if (kind === 'belief') {
    const b = data.beliefs.find((x) => x.title === key);
    return `☦️ **${b.title}**\n${b.text}\n\n**Scripture:** ${b.scripture}\n**The Fathers and councils:** ${b.fathers}\n\nFor questions about your own spiritual life, please talk with the priest. ${FROM_AT}`;
  }
  const b = await load();
  if (kind === 'reference') {
    const [label, text] = passage(reference(question), b);
    return text ? `📖 **${label}** (World English Bible)\n${text}` : `I couldn't find ${key}. Check the chapter and verse, for example "John 3:16".`;
  }
  const topic = data.topics.find((x) => x.words[0] === key);
  const parts = topic.refs.map((r) => {
    const m = r.match(/^(.+?) (\d+):(\d+)(?:-(\d+))?$/);
    const [label, text] = passage({ book: m[1], chapter: Number(m[2]), from: Number(m[3]), to: Number(m[4] || m[3]) }, b);
    return `**${label}:** ${text}`;
  });
  return `📖 **What the Bible says about ${key}**\n\n${parts.join('\n\n')}\n\n*World English Bible.*`;
}
