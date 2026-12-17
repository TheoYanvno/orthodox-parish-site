// Leaf answers in the visitor's own language using the translator built into the browser (Chrome on a computer
// has one that runs on the device: free, and nothing is sent anywhere). Where the browser has none, Leaf
// answers in English and points to the Google Translate link. Leaf's answers are short Markdown, so only the
// words are translated: link addresses, ** and list dashes stay as they are.

const api = () => (globalThis as any).Translator;
const code = (c: string) => (c === 'zh-CN' ? 'zh' : c); // the translator's names for languages
const made = new Map<string, Promise<any>>();
const known = new Map<string, boolean>(); // what the browser said about each pair, so Leaf asks once

// A browser's translator can be slow to answer (or never answer, while it waits on a download), so Leaf waits
// only so long and then answers in English. A download it started keeps going for next time.
const TIMEOUT = Symbol('timeout');
const within = <T,>(p: Promise<T>, ms: number): Promise<T | typeof TIMEOUT> =>
  Promise.race([p, new Promise<typeof TIMEOUT>((r) => setTimeout(() => r(TIMEOUT), ms))]);

/** Whether this browser can translate between the two languages now (or after a quick download). */
export async function canTranslate(from: string, to: string): Promise<boolean> {
  const T = api();
  if (!T?.availability || from === to) return false;
  const key = `${from}>${to}`;
  if (known.has(key)) return known.get(key);
  let ok = false;
  try {
    const a = await within(T.availability({ sourceLanguage: code(from), targetLanguage: code(to) }), 2000);
    ok = a === 'available' || a === 'downloadable' || a === 'downloading';
  } catch { ok = false; }
  known.set(key, ok);
  return ok;
}

const translator = (from: string, to: string) => {
  const key = `${from}>${to}`;
  if (!made.has(key)) made.set(key, api().create({ sourceLanguage: code(from), targetLanguage: code(to) }));
  return made.get(key);
};

/** Plain text in one language to another, or null if the browser can't. */
export async function translateText(text: string, from: string, to: string): Promise<string | null> {
  if (!text.trim() || !(await canTranslate(from, to))) return null;
  try {
    const t = await within(translator(from, to), 8000);
    if (t === TIMEOUT) return null;
    const out = await within(t.translate(text), 8000);
    return out === TIMEOUT ? null : (out as string);
  } catch { made.delete(`${from}>${to}`); known.set(`${from}>${to}`, false); return null; }
}

// Bold, italic and links in Leaf's answers; the words inside them are translated, the rest is kept.
const MARKUP = /(\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\([^)]+\))/g;

/** One of Leaf's Markdown answers in another language, or null if the browser can't translate it. */
export async function translateAnswer(text: string, from: string, to: string): Promise<string | null> {
  if (!(await canTranslate(from, to))) return null;
  const words = async (s: string) => {
    const lead = s.match(/^\s*/)[0];
    const tail = s.match(/\s*$/)[0];
    const core = s.trim();
    if (!/\p{L}/u.test(core)) return s; // emoji, numbers and punctuation stay
    return lead + ((await translateText(core, from, to)) ?? core) + tail;
  };
  const line = async (l: string) => {
    const bullet = l.match(/^(\s*[-•]\s+)/)?.[1] || '';
    const parts = l.slice(bullet.length).split(MARKUP);
    const out = await Promise.all(parts.map(async (p) => {
      const link = p.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      if (link) return `[${(await words(link[1])).trim()}](${link[2]})`;
      const bold = p.match(/^\*\*([^*]+)\*\*$/);
      if (bold) return `**${(await words(bold[1])).trim()}**`;
      const italic = p.match(/^\*([^*]+)\*$/);
      if (italic) return `*${(await words(italic[1])).trim()}*`;
      return words(p);
    }));
    return bullet + out.join('');
  };
  try { return (await Promise.all(text.split('\n').map(line))).join('\n'); } catch { return null; }
}
