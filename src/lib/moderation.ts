// The chat moderator in the browser: the same rules as tools/moderation.py, read from the same word lists,
// so people see straight away why a message can't be posted. On a live chat the server checks again.
import rules from '../data/moderation.json';

export function normalize(text) {
  let t = text.toLowerCase().replace(/’/g, "'");
  t = [...t].map((ch) => rules.lookalikes[ch] ?? ch).join('');
  t = t.replace(/'/g, '').replace(/[^a-z]+/g, ' ');
  // Join letters typed with spaces between them ("f u c k") back into one word.
  t = t.replace(/\b(?:[a-z] ){2,}[a-z]\b/g, (m) => m.replace(/ /g, ''));
  return ` ${t.split(' ').filter(Boolean).join(' ')} `;
}

function phrasePattern(phrase) {
  const words = phrase.toLowerCase().replace(/'/g, '').replace(/[^a-z ]/g, '').split(' ').filter(Boolean);
  const body = words.map((w) => [...w].map((c) => `${c}+`).join('')).join(' +');
  return new RegExp(`(?<![a-z])${body}(?![a-z])`);
}

const COMPILED = rules.order.map((name) => {
  const cat = rules.categories[name];
  const terms = [...(cat.phrases || []), ...(cat.words || [])];
  // Patterns (phone numbers, email addresses) are checked on the message as typed.
  return { name, cat, patterns: terms.map((t) => [t, phrasePattern(t)]), raw: (cat.patterns || []).map((p) => [p, new RegExp(p)]) };
});

/**
 * Who Leaf tells about a message, the same as tools/moderation.py. Self-harm goes to the clergy, and for a
 * Seedlings (youth) member also to the parent whose Branches account set theirs up. Sharing contact details
 * goes to the moderators, and in Seedlings also to the safeguarding team.
 */
export function alertRecipients(category: string | null | undefined, youth: boolean, hasParent: boolean): string[] {
  if (!category) return [];
  const alerts = rules.alerts as Record<string, string[] | string>;
  const list = (youth && alerts[`${category}Youth`]) || alerts[category] || [];
  return (list as string[]).filter((r) => r !== 'parent' || hasParent);
}

// allow: categories this room permits (the clergy's Trunk allows 'contact': phone numbers and emails).
export function checkMessage(text, allow: string[] = []) {
  const clean = normalize(text);
  for (const { name, cat, patterns, raw } of COMPILED) {
    if (allow.includes(name)) continue;
    for (const [term, re] of patterns) {
      if (re.test(clean)) return { allowed: false, category: name, action: cat.action, message: cat.message, match: term };
    }
    for (const [term, re] of raw) {
      if (re.test(text)) return { allowed: false, category: name, action: cat.action, message: cat.message, match: term };
    }
  }
  return { allowed: true };
}
