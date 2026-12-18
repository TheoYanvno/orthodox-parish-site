// What Leaf sends privately to someone whose message talks about self-harm, the same as tools/support.py:
// crisis resources first, then the Abraham's Tree prayer that fits, and an encouragement to reach out.
import data from '../data/support_prayers.json';
import parish from '../data/parish.json';

export type SupportPrayer = { number: number; title: string; scripture: string; text: string; keywords: string[] };
export const SUPPORT_PRAYERS: SupportPrayer[] = data.prayers;

/**
 * The support prayers after the clergy's review, the same as tools/support.py: edits apply, and with
 * `onlyApproved` only approved ones are used. These can't be removed, and if none is approved all are used,
 * because no one who may be at risk is ever left without a prayer.
 */
export function reviewedSupport(prayers: SupportPrayer[], review: { approved?: number[]; edited?: Record<string, { text?: string }> } = {}, onlyApproved = false): SupportPrayer[] {
  const edited = review.edited || {};
  const all = prayers.map((p) => (edited[String(p.number)]?.text ? { ...p, text: edited[String(p.number)].text } : p));
  const approved = all.filter((p) => (review.approved || []).includes(p.number));
  return onlyApproved && approved.length ? approved : all;
}
const current = () => { const leaf = (parish as any).leaf || {}; return reviewedSupport(SUPPORT_PRAYERS, leaf.support, Boolean(leaf.onlyApproved)); };
const KEEP_LIVING = 10;

const matches = (text: string, phrase: string) =>
  new RegExp(`(?<![a-z])${phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![a-z])`).test(text);

/** A message about wanting to die always gets the prayer for the courage to keep living; otherwise the best match. */
export function pickSupportPrayer(message: string, PRAYERS: SupportPrayer[] = current()): SupportPrayer {
  const text = message.toLowerCase().replace(/’/g, "'");
  const byNumber = (n: number) => PRAYERS.find((p) => p.number === n);
  const keepLiving = byNumber(KEEP_LIVING) || SUPPORT_PRAYERS.find((p) => p.number === KEEP_LIVING);
  if (keepLiving.keywords.some((k) => matches(text, k))) return keepLiving;
  let best = byNumber(data.default) || PRAYERS[0];
  let bestScore = 0;
  for (const p of PRAYERS) {
    const score = p.keywords.filter((k) => matches(text, k)).reduce((s, k) => s + (k.includes(' ') ? 2 : 1), 0);
    if (score > bestScore) {
      best = p;
      bestScore = score;
    }
  }
  return best;
}

/** Leaf's private reply: resources, who has been told, the prayer and a closing word. */
export function supportResponse(message: string, told: string[] = []): string {
  const p = pickSupportPrayer(message);
  const who = told.map((t) => ({ clergy: 'the clergy', parent: 'your parent' }[t])).join(' and ');
  return [
    '💚 **You are not alone, and you did the right thing by saying something.** Your message was not posted to the room, so you can talk about this safely with people who care.',
    '**If you are thinking about hurting yourself, reach out now:**',
    ...data.resources.map((r) => `- ${r.name}: ${r.how}`),
    ...data.safety.map((s) => `- ${s}`),
    ...(who ? [`I've let ${who} know, so someone can reach out to you.`] : []),
    `🙏 **${p.title}** (${p.scripture})\n${p.text}`,
    data.closing,
  ].join('\n\n');
}
