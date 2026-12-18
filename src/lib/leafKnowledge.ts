// Leaf's knowledge base (content/leaf_knowledge.md, built into src/data/leaf.json by tools/build_leaf.py):
// the same matching and the same clergy review as tools/leaf_knowledge.py, tested with tests/leaf_kb_cases.json.

export type KnowledgeEntry = {
  id: string; category: string; subject: string; examples: string[]; answer: string;
  words: string[]; phrases: string[]; keywords: string[]; priority: boolean; defer?: string | null; loose?: boolean;
};
export type ResponseReview = { added?: KnowledgeEntry[]; approved?: string[]; disabled?: string[]; edited?: Record<string, { answer?: string; by?: string; on?: string }>; approvals?: Record<string, { by: string; on: string }> };

const STOP = new Set(`a an the and or but of to in on at for with about from by as into is are am be was were been being do does did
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
  const extra = e.keywords.filter((k) => words.has(k) && !e.words.includes(k)).length;
  const need = e.words.length ? Math.ceil(0.6 * e.words.length) : 99;
  if (!phrase && title < need && !(extra && (title >= need - 1 || e.priority || e.loose))) return 0;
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
    words: contentStems(question), phrases: list.filter((w) => w.includes(' ')), keywords: list.filter((w) => !w.includes(' ')).map(stem), priority: false, loose: true,
  };
}
