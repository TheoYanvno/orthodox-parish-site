// Leaf's knowledge base (content/leaf_knowledge.md, built into src/data/leaf.json by tools/build_leaf.py):
// the same matching and the same clergy review as tools/leaf_knowledge.py, tested with tests/leaf_kb_cases.json.

export type KnowledgeEntry = {
  id: string; category: string; subject: string; examples: string[]; answer: string;
  words: string[]; phrases: string[]; keywords: string[]; priority: boolean; defer?: string | null; loose?: boolean; terms?: string[];
};
export type ResponseReview = { added?: KnowledgeEntry[]; approved?: string[]; disabled?: string[]; edited?: Record<string, { answer?: string; by?: string; on?: string }>; approvals?: Record<string, { by: string; on: string }> };

export const STOP = new Set(`a an the and or but of to in on at for with about from by as into is are am be was were been being do does did
doing have has had can could would should will shall may might must i me my mine you your yours we us our it its this that
these those there here what whats when where why who whom whose which how whether if not no yes please help question know
explain need worried tell just really some any get go want wanting like so very also than then too much many more most
let lets im ive dont cant one way wants feel feels feeling feelings felt really`.split(/\s+/));

export const HUMOR = new Set(['kb-0037', 'kb-0981', 'kb-0989', 'kb-0993']);

export const normalize = (text: string) => ` ${text.toLowerCase().replace(/’/g, "'").replace(/'/g, '').replace(/[^a-z]+/g, ' ').trim()} `;

/** A small, predictable stemmer: plural s, then -ing/-ed, then a final e (arrive, arriving -> arriv). */
export function stem(w: string): string {
  if (w.length > 4 && w.endsWith('ies')) w = w.slice(0, -3) + 'y';
  else if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) w = w.slice(0, -1);
  if (w.length > 5 && w.endsWith('ing')) w = w.slice(0, -3);
  else if (w.length > 4 && w.endsWith('ed')) w = w.slice(0, -2);
  if (w.length > 3 && w.endsWith('e')) w = w.slice(0, -1);
  return w;
}

export function contentStems(text: string): string[] {
  const out: string[] = [];
  for (let w of normalize(text).split(' ').filter(Boolean)) {
    if (w === 'yourself' || w === 'myself') w = 'myself';
    else if (STOP.has(w)) continue;
    const s = stem(w);
    if (!out.includes(s)) out.push(s);
  }
  return out;
}

/** Phrases count 2, a title word or an extra word 1; an entry only counts when a phrase or enough of its title matched. */
export function score(question: string, e: KnowledgeEntry): number {
  const clean = normalize(question);
  const words = new Set(contentStems(question));
  const phrase = e.phrases.filter((p) => clean.includes(` ${p} `)).length * 2;
  const title = e.words.filter((w) => words.has(w)).length;
  const hits = e.keywords.filter((k) => words.has(k));
  const extra = hits.filter((k) => !e.words.includes(k)).length;
  const need = e.words.length ? Math.ceil(0.6 * e.words.length) : 99;
  // A word people use for this answer (its own list) is enough with one fewer word of the title.
  if (!phrase && title < need && !(hits.length && (title + extra >= need - 1 || e.priority || e.loose))) return 0;
  return phrase + title + extra;
}

export function bestIntent(question: string, entries: KnowledgeEntry[]): [string | null, number] {
  let best: KnowledgeEntry | null = null;
  let bestScore = 0;
  for (const e of entries) {
    const s = score(question, e);
    if (s > bestScore) { best = e; bestScore = s; }
  }
  return best ? [best.id, bestScore] : [null, 0];
}

const EXPLAIN = /^\s*(what is|whats|what are|what does|why|explain|tell me about|who is|who was|meaning of)\b/i;

/** ['kb', id], ['topic', id] or null: safety answers first, then whichever of Leaf's topics or the knowledge base fits better. */
export function route(question: string, entries: KnowledgeEntry[], topic: [string | null, number]): ['kb' | 'topic', string] | null {
  const [kid, ks] = bestIntent(question, entries);
  const k = entries.find((e) => e.id === kid);
  const [tid, ts] = topic;
  if (k && k.priority) return ['kb', kid];
  if (tid && k?.defer === tid) return ['topic', tid];
  const stems = new Set(contentStems(question));
  const full = Boolean(k && k.words.length && k.words.every((w) => stems.has(w)));
  if (k && (ks > ts || (ks === ts && (full || EXPLAIN.test(question))))) return ['kb', kid];
  if (tid) return ['topic', tid];
  return k ? ['kb', kid] : null;
}

/** The entries after the clergy's review. Safety answers can't be edited or turned off by anyone at the parish. */
export function reviewedKnowledge(entries: KnowledgeEntry[], review: ResponseReview = {}, onlyApproved = false, humor = true): KnowledgeEntry[] {
  const approved = new Set(review.approved || []);
  const disabled = new Set(review.disabled || []);
  const edited = review.edited || {};
  const out: KnowledgeEntry[] = [];
  for (const e of entries) {
    if (e.priority) { out.push(e); continue; }
    if (disabled.has(e.id) || (onlyApproved && !approved.has(e.id)) || (!humor && HUMOR.has(e.id))) continue;
    const text = edited[e.id]?.answer;
    out.push(text ? { ...e, answer: text } : e);
  }
  for (const e of review.added || []) if (!disabled.has(e.id)) out.push({ ...e, priority: false });
  return out;
}

/** Where an entry stands in the review: 'safety' (locked), 'disabled', 'approved' or 'pending'. */
export function responseStatus(e: KnowledgeEntry, review: ResponseReview = {}): 'safety' | 'disabled' | 'approved' | 'pending' {
  if (e.priority) return 'safety';
  if ((review.disabled || []).includes(e.id)) return 'disabled';
  if ((review.approved || []).includes(e.id)) return 'approved';
  return 'pending';
}

/** A parish's own answer, matched by its question and the words they list (each word or phrase counts). */
export function ownEntry(id: string, question: string, answer: string, words: string[]): KnowledgeEntry {
  const list = words.map((w) => normalize(w).trim()).filter(Boolean);
  return {
    id, category: 'Our own', subject: question.trim(), examples: [question.trim()], answer: answer.trim(),
    words: contentStems(question), phrases: list.filter((w) => w.includes(' ')), keywords: list.filter((w) => !w.includes(' ')).map(stem), terms: list, priority: false, loose: true,
  };
}

// ---------- Understanding typos ----------

/** How many single-letter changes (add, remove, swap, change) turn one word into the other. */
export function editDistance(a: string, b: string): number {
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 0; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

/** The words Leaf knows, from his answers and topics: each word's stem and the word itself. */
export function vocabulary(entries: KnowledgeEntry[], extraWords: string[] = []): Map<string, string> {
  const words = new Map<string, string>();
  const add = (text: string) => {
    for (const w of normalize(text).split(' ').filter(Boolean)) if (!STOP.has(w) && w.length > 2 && !words.has(stem(w))) words.set(stem(w), w);
  };
  for (const e of entries) { add(e.subject); (e.terms || []).forEach(add); } // the words as people write them, not their stems
  extraWords.forEach(add);
  return words;
}

/**
 * The question with misspelled words swapped for the nearest word Leaf knows ("vesprs" → "vespers"). Only words
 * Leaf doesn't know are changed, by one letter for short words and two for long ones; the closest wins, then the
 * shortest, then the first alphabetically, so Python (tools/leaf_knowledge.py) does exactly the same.
 */
export function correct(question: string, vocab: Map<string, string>): string {
  const known = new Set(vocab.keys());
  const out: string[] = [];
  for (const w of normalize(question).split(' ').filter(Boolean)) {
    if (STOP.has(w) || w.length < 4 || known.has(stem(w))) { out.push(w); continue; }
    const most = w.length >= 7 ? 2 : 1;
    if ([...STOP].some((x) => Math.abs(x.length - w.length) <= 1 && editDistance(w, x) <= 1)) { out.push(w); continue; } // "ther", "wher"
    let best: string | null = null;
    let bestD = most + 1;
    for (const [key, word] of vocab) {
      if (Math.abs(word.length - w.length) > most + 1) continue;
      const dist = Math.min(editDistance(w, word), editDistance(stem(w), key));
      if (best === null || dist < bestD || (dist === bestD && better(w, word, best))) { best = word; bestD = dist; }
    }
    out.push(best && bestD <= most ? best : w);
  }
  return out.join(' ');
}

/** Between two equally close words: the one starting with the same letter, then the shorter, then A to Z. */
function better(w: string, word: string, best: string): boolean {
  const a = word[0] === w[0];
  const b = best[0] === w[0];
  if (a !== b) return a;
  return word.length < best.length || (word.length === best.length && word < best);
}

const GENERIC = new Set(['parish', 'church', 'orthodox', 'leaf']);

/** Up to three answers a question nearly matched, for "Did you mean…?" buttons when Leaf isn't sure. */
export function nearMisses(question: string, entries: KnowledgeEntry[], most = 3): KnowledgeEntry[] {
  const words = new Set(contentStems(question).filter((w) => !GENERIC.has(w))); // "parish" alone says little
  const clean = normalize(question);
  return entries
    .filter((e) => !e.priority)
    .map((e) => ({ e, s: e.words.filter((w) => words.has(w)).length + e.keywords.filter((k) => words.has(k)).length + e.phrases.filter((p) => clean.includes(` ${p} `)).length * 2 }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s)
    .slice(0, most)
    .map((x) => x.e);
}

/** "What about Saturday?", "and on Sunday?": a short follow-up that leans on the question before it. */
export const isFollowUp = (question: string) => /^\s*(and|what about|how about|what if|also|and on|then)\b/i.test(question) || normalize(question).split(' ').filter(Boolean).length <= 2;
