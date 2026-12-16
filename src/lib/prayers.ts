// Picks the prayer from the Abraham's Tree collection that fits a request, the same way as tools/prayers.py:
// a phrase that matches counts 2, a word 1, and a weak word ("~mom") 0.5.
import data from '../data/prayers.json';

export type Occasion = { number: number; title: string; category: number; prayer: string; intercession: string; keywords: string[] };
const OCCASIONS: Occasion[] = data.occasions;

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
export function pickPrayer(request: string): Occasion | null {
  let best: Occasion | null = null;
  let bestScore = 0;
  for (const o of OCCASIONS) {
    const s = score(request, o.keywords);
    if (s > bestScore) {
      best = o;
      bestScore = s;
    }
  }
  return best;
}

export const categoryOf = (o: Occasion) => data.categories.find((c) => c.id === o.category);
