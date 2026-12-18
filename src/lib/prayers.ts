// Picks the prayer from the Abraham's Tree collection that fits a request, the same way as tools/prayers.py:
// a phrase that matches counts 2, a word 1, and a weak word ("~mom") 0.5.
import data from '../data/prayers.json';
import parish from '../data/parish.json';

export type Occasion = { number: number; title: string; category: number; prayer: string; intercession: string; keywords: string[]; own?: boolean };
export const OCCASIONS: Occasion[] = data.occasions;

/** What the clergy decided in the parish office: prayers approved, removed or edited, and their own added. */
export type Review = {
  approved?: number[]; removed?: number[]; edited?: Record<string, { title?: string; prayer?: string; by?: string }>;
  added?: { number: number; title: string; category: number; prayer: string; keywords: string[]; by?: string; on?: string }[];
  approvals?: Record<string, { by: string; on: string }>; // who approved each prayer, and when
};

/**
 * The prayers Leaf may use, the same as tools/prayers.py: removed ones go, edits apply, the clergy's own are added
 * (their words are the intercession), and with `onlyApproved` only approved prayers and the clergy's own are left.
 */
export function reviewed(occasions: Occasion[], review: Review = {}, onlyApproved = false): Occasion[] {
  const removed = new Set(review.removed || []);
  const approved = new Set(review.approved || []);
  const edited = review.edited || {};
  const kept = occasions
    .filter((o) => !removed.has(o.number) && (!onlyApproved || approved.has(o.number)))
    .map((o) => {
      const e = edited[String(o.number)];
      if (!e) return o;
      // An edited prayer is prayed as the clergy wrote it.
      return { ...o, title: e.title || o.title, prayer: e.prayer || o.prayer, intercession: e.prayer || o.intercession };
    });
  const own = (review.added || []).filter((a) => !removed.has(a.number))
    .map((a) => ({ ...a, intercession: a.prayer, own: true }));
  return [...kept, ...own];
}

/** This parish's prayers, after the clergy's review in the parish office. */
export const parishPrayers = () => {
  const leaf = (parish as any).leaf || {};
  return reviewed(OCCASIONS, leaf.prayers, Boolean(leaf.onlyApproved));
};

const normalize = (text: string) => ` ${text.toLowerCase().replace(/’/g, "'").replace(/'s\b/g, '').replace(/[^a-z0-9.\- ]+/g, ' ')} `;
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function score(request: string, keywords: string[]): number {
  const text = normalize(request);
  let total = 0;
  for (const k of keywords) {
    const weak = k.startsWith('~');
    const word = normalize(k.replace(/^~/, '')).trim();
    if (word && new RegExp(`(?<![a-z0-9])${escape(word)}(?![a-z0-9])`).test(text)) total += weak ? 0.5 : word.includes(' ') ? 2 : 1;
  }
  return total;
}

/** The occasion that best fits the request, or null when nothing fits. */
export function pickPrayer(request: string, occasions: Occasion[] = parishPrayers()): Occasion | null {
  let best: Occasion | null = null;
  let bestScore = 0;
  for (const o of occasions) {
    const s = score(request, o.keywords);
    if (s > bestScore) {
      best = o;
      bestScore = s;
    }
  }
  return best;
}

const INTENTION = /(Receive this intention before You: )(.*?)(\. Grant)/;

/**
 * Rewords a first-person intention for someone else, the same as tools/prayers.py: the first mention
 * becomes their name ("sustain me" -> "sustain Maria", "my tongue" -> "Maria's tongue"), later ones
 * "they", "them" and "their".
 */
export function forPerson(intention: string, name: string): string {
  const words = intention.split(/(\W+)/);
  const out: string[] = [];
  let named = false;
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (!['me', 'my', 'I', 'myself'].includes(w)) {
      out.push(w);
    } else if (w === 'myself') {
      out.push('themselves');
    } else if (!named) {
      named = true;
      out.push(w === 'my' ? `${name}'s` : name);
      if (w === 'I' && i + 2 < words.length && /^[a-z]+$/.test(words[i + 2])) {
        const verb = words[i + 2];
        out.push(words[i + 1], verb + (/(s|sh|ch|x)$/.test(verb) ? 'es' : 's'));
        i += 2;
      }
    } else {
      out.push({ me: 'them', my: 'their', I: 'they' }[w]);
    }
  }
  return out.join('');
}

/** The occasion's intercession, prayed for a member by name, with the whole room asking to serve ("Show us"). */
export const intercessionFor = (o: Occasion, name: string) =>
  o.intercession.replace(INTENTION, (_, a, b, c) => a + forPerson(b, name) + c).replace('Show me how', 'Show us how');

export const categoryOf = (o: Occasion) => data.categories.find((c) => c.id === o.category);
