// The website's language: the menu is translated by hand (src/data/languages.json), and the rest of
// the page can be opened through Google Translate in the same language.
import data from '../data/languages.json';

export type Language = { code: string; name: string; native: string; dir?: string; ui?: string[] };
export const LANGUAGES: Language[] = data.languages;
const KEY = 'parish-demo-language';

/** The language the visitor picked before, or null if they never picked one. */
export function savedLanguage(): string | null {
  try {
    return (typeof localStorage !== 'undefined' && localStorage.getItem(KEY)) || null;
  } catch {
    return null;
  }
}

/** On a first visit: the first of the browser's preferred languages that the site offers, or English. */
export function browserLanguage(preferred: readonly string[] = typeof navigator !== 'undefined' ? navigator.languages || [] : []): string {
  for (const tag of preferred) {
    const t = tag.toLowerCase();
    const hit = LANGUAGES.find((l) => l.code.toLowerCase() === t) || LANGUAGES.find((l) => l.code.split('-')[0] === t.split('-')[0]);
    if (hit) return hit.code;
  }
  return 'en';
}

export function saveLanguage(code: string): void {
  try {
    localStorage.setItem(KEY, code);
  } catch {
    /* storage can be off; the choice then lasts until the page is closed */
  }
}

export const findLanguage = (code: string): Language => LANGUAGES.find((l) => l.code === code) || LANGUAGES[0];

/** A menu label in the chosen language, or the English one when there is no hand translation. */
export function label(code: string, key: string, english: string): string {
  const i = data.keys.indexOf(key);
  const ui = findLanguage(code).ui;
  return (ui && i >= 0 && ui[i]) || english;
}

/** A link that opens the current page translated by Google into the chosen language. */
export function translateLink(code: string, url: string): string {
  return `https://translate.google.com/translate?sl=en&tl=${encodeURIComponent(code)}&u=${encodeURIComponent(url)}`;
}

// Other names people use for a language, all lower case.
const ALIASES: Record<string, string[]> = {
  el: ['greek', 'ellinika', 'elliniká'], ru: ['russian', 'russki', 'russkiy', 'по-русски'], uk: ['ukrainian', 'по-українськи'],
  sr: ['serbian', 'srpski'], ro: ['romanian', 'moldovan', 'romana'], ka: ['georgian', 'kartuli'], ar: ['arabic', 'arabi'],
  'zh-CN': ['chinese', 'mandarin', '汉语', '中文'], es: ['spanish', 'espanol'], pt: ['portuguese', 'portugues'],
  fr: ['french', 'francais'], de: ['german'], ja: ['japanese', 'nihongo'], ko: ['korean'], en: ['english'],
};

const lower = (s: string) => s.toLocaleLowerCase();

/** Every way a language can be named: its English name, its own name and common aliases. */
function namesOf(l: Language): string[] {
  return [l.name, l.native, ...(ALIASES[l.code] || [])].map(lower);
}

/**
 * The language someone asked Leaf to switch to, or null. "Switch to Greek", "Can you show the site in
 * Russian?", "Ελληνικά", "/language Spanish" and "Arabic please" count; "Are services in Greek?" does not.
 */
export function languageRequest(text: string): Language | null {
  const raw = lower(text.trim()).replace(/[.!?¿¡]+$/g, '').trim();
  const command = raw.match(/^\/language\s+(.+)$/);
  const asked = command ? command[1] : raw;
  const named = LANGUAGES
    .map((l) => ({ l, name: namesOf(l).find((n) => new RegExp(`(^|[^\\p{L}])${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^\\p{L}])`, 'u').test(asked)) }))
    .filter((x) => x.name)
    .sort((a, b) => b.name.length - a.name.length)[0];
  if (!named) return null;
  const alone = asked.replace(named.name, '').replace(/\b(please|in|the|to|leaf|@leaf|thanks?)\b|[,:]/g, '').trim() === '';
  const wants = /\b(language|speak|switch|change|translate|set|use|show|read|view|display|put|make|turn|open)\b/.test(asked)
    && !/\b(services?|liturgy|liturgies|sung|chanted|vespers|matins|sermon|homily|confession)\b/.test(asked);
  return command || alone || wants ? named.l : null;
}

// Words that are common in one language and rare in others, for telling apart languages that share a script.
const COMMON: Record<string, string[]> = {
  en: ['the', 'is', 'are', 'what', 'when', 'where', 'how', 'and', 'you', 'can', 'do', 'does', 'church', 'service', 'i', 'if', 'not', 'my', 'there', 'this', 'your', 'have', 'with', 'for'],
  es: ['el', 'la', 'los', 'las', 'que', 'es', 'dónde', 'donde', 'cuándo', 'cuando', 'hay', 'iglesia', 'por', 'una', 'qué', 'misa'],
  pt: ['os', 'que', 'é', 'onde', 'quando', 'tem', 'igreja', 'não', 'uma', 'você', 'missa', 'há'],
  fr: ['le', 'la', 'les', 'est', 'où', 'quand', 'une', 'église', 'je', 'vous', 'quelle', 'messe'],
  de: ['der', 'die', 'das', 'ist', 'wo', 'wann', 'und', 'kirche', 'ich', 'sie', 'gibt', 'es', 'gottesdienst'],
  ro: ['este', 'unde', 'când', 'cand', 'biserica', 'biserică', 'și', 'si', 'sunt', 'slujba', 'slujbă', 'la', 'ce'],
  pl: ['jest', 'gdzie', 'kiedy', 'cerkiew', 'czy', 'nie', 'się', 'jak', 'nabożeństwo'],
  cs: ['je', 'kde', 'kdy', 'kostel', 'chrám', 'jak', 'se', 'bohoslužba', 'není'],
  sk: ['je', 'kde', 'kedy', 'chrám', 'ako', 'sa', 'bohoslužba', 'nie'],
  fi: ['on', 'missä', 'milloin', 'kirkko', 'ja', 'onko', 'mitä', 'jumalanpalvelus'],
  et: ['on', 'kus', 'millal', 'kirik', 'ja', 'kas', 'mis', 'jumalateenistus'],
  lv: ['ir', 'kur', 'kad', 'baznīca', 'un', 'vai', 'kas', 'dievkalpojums'],
  lt: ['yra', 'kur', 'kada', 'bažnyčia', 'ir', 'ar', 'kas', 'pamaldos'],
  sq: ['është', 'ku', 'kur', 'kisha', 'dhe', 'çfarë', 'meshë', 'shërbesa'],
  sw: ['ni', 'wapi', 'lini', 'kanisa', 'na', 'je', 'nini', 'ibada', 'saa'],
  id: ['adalah', 'di', 'mana', 'kapan', 'gereja', 'dan', 'apa', 'ada', 'ibadah', 'yang'],
  lg: ['kkanisa', 'wa', 'ddi', 'nnyo', 'ki', 'gye', 'era', 'okusaba'],
};

// Letters that belong to one language only (within its script).
const LETTERS: [RegExp, string][] = [
  [/[ђћџ]/, 'sr'], [/[ѓќѕ]/, 'mk'], [/[ў]/, 'be'], [/[їєґі]/, 'uk'],
  [/[ăâîșşțţ]/, 'ro'], [/[łżźśćń]/, 'pl'], [/[řů]/, 'cs'], [/[ľĺŕô]/, 'sk'], [/[ąęėįųū]/, 'lt'], [/[āēīķļņģ]/, 'lv'],
  [/[õ]/, 'et'], [/[ñ¿¡]/, 'es'], [/[ãõ]/, 'pt'], [/[ß]/, 'de'], [/[ë]/, 'sq'],
];

/**
 * The language a message is written in, or null when Leaf can't tell (short or mixed messages).
 * Scripts settle most languages at once; common words and special letters tell apart the rest.
 */
export function detectLanguage(text: string): string | null {
  const t = lower(text);
  const letters = t.replace(/[^\p{L}]/gu, '');
  if (letters.length < 4) return null;
  const share = (re: RegExp) => (letters.match(re) || []).length / letters.length;
  if (share(/\p{Script=Greek}/gu) > 0.5) return 'el';
  if (share(/\p{Script=Georgian}/gu) > 0.5) return 'ka';
  if (share(/\p{Script=Arabic}/gu) > 0.5) return 'ar';
  if (share(/\p{Script=Hangul}/gu) > 0.3) return 'ko';
  if (share(/[\p{Script=Hiragana}\p{Script=Katakana}]/gu) > 0.1) return 'ja';
  if (share(/\p{Script=Han}/gu) > 0.5) return 'zh-CN';
  if (share(/\p{Script=Cyrillic}/gu) > 0.5) {
    for (const [re, code] of LETTERS.slice(0, 4)) if (re.test(t)) return code;
    if (/(^|\s)(где|когда|что|это|есть|храм|служба)(\s|$|[?.!,])/.test(t)) return 'ru';
    if (/(^|\s)(къде|кога|какво|има|църква)(\s|$|[?.!,])/.test(t)) return 'bg';
    return 'ru';
  }
  if (share(/\p{Script=Latin}/gu) < 0.5) return null;
  const words = [...new Set(t.split(/[^\p{L}]+/u).filter(Boolean))];
  const score: Record<string, number> = {};
  for (const [code, list] of Object.entries(COMMON)) score[code] = words.filter((w) => list.includes(w)).length;
  for (const [re, code] of LETTERS.slice(4)) if (re.test(t)) score[code] = (score[code] || 0) + 1.5;
  const ranked = Object.entries(score).sort((a, b) => b[1] - a[1]);
  const [best, top] = ranked[0];
  if (top < 1.5 || top === ranked[1][1]) return null; // not sure enough to change anyone's page
  return best;
}
