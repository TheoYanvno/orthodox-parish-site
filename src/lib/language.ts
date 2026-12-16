// The website's language: the menu is translated by hand (src/data/languages.json), and the rest of
// the page can be opened through Google Translate in the same language.
import data from '../data/languages.json';

export type Language = { code: string; name: string; native: string; dir?: string; ui?: string[] };
export const LANGUAGES: Language[] = data.languages;
const KEY = 'parish-demo-language';

export function savedLanguage(): string {
  try {
    return (typeof localStorage !== 'undefined' && localStorage.getItem(KEY)) || 'en';
  } catch {
    return 'en';
  }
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
