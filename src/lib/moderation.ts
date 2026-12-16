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
  return { name, cat, patterns: terms.map((t) => [t, phrasePattern(t)]) };
});

export function checkMessage(text) {
  const clean = normalize(text);
  for (const { name, cat, patterns } of COMPILED) {
    for (const [term, re] of patterns) {
      if (re.test(clean)) return { allowed: false, category: name, action: cat.action, message: cat.message, match: term };
    }
  }
  return { allowed: true };
}
