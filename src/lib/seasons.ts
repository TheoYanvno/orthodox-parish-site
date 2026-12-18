// Which seasonal theme the website shows on a given day, and putting it on the page. The same rule as
// tools/seasons.py, checked by tests/seasons_cases.json. Fixed feasts and fasts are written by their day in the
// Church's calendar; a parish on the Julian calendar keeps them 13 days later on the civil calendar. Pascha, and
// everything that moves with it, is the same for both. When several apply, the first group in the priority list
// wins; a theme the clergy turned off is skipped. A preview chosen in the parish office shows only in that browser.
import data from '../data/seasons.json';

export type ThemeId = keyof typeof data.themes;
export type SeasonSettings = { on?: boolean; off?: string[]; priority?: string[] };
export const THEMES = data.themes as Record<string, { name: string; group: string; line: string; ornament: string; calm?: boolean; colors: Record<string, string> }>;
export const GROUPS = data.groups as Record<string, string>;
export const DEFAULT_PRIORITY = data.priority;
const JULIAN_OFFSET = 13;
const DAY = 86400000;

const utc = (y: number, m: number, d: number) => Date.UTC(y, m - 1, d);

/** Orthodox Pascha as a civil date, at UTC midnight (Meeus's Julian computus plus 13 days, 1900 to 2099). */
export function paschaUTC(year: number): number {
  const a = year % 4, b = year % 7, c = year % 19;
  const d = (19 * c + 15) % 30;
  const e = (2 * a + 4 * b - d + 34) % 7;
  const month = Math.floor((d + e + 114) / 31), day = ((d + e + 114) % 31) + 1;
  return utc(year, month, day) + JULIAN_OFFSET * DAY;
}

type MD = [number, number];
const le = (a: MD, b: MD) => a[0] < b[0] || (a[0] === b[0] && a[1] <= b[1]);
const between = (md: MD, s: MD, e: MD) => (le(s, e) ? le(s, md) && le(md, e) : le(s, md) || le(md, e));

const FIXED: [string, string, MD, MD][] = [
  ['nativity', 'feasts', [12, 25], [1, 4]],
  ['theophany', 'feasts', [1, 5], [1, 14]],
  ['theotokos', 'feasts', [3, 25], [3, 26]], // the Annunciation
  ['transfiguration', 'feasts', [8, 6], [8, 13]],
  ['theotokos', 'feasts', [8, 15], [8, 23]], // the Dormition
  ['theotokos', 'feasts', [9, 8], [9, 12]], // the Nativity of the Theotokos
  ['cross', 'feasts', [9, 14], [9, 21]],
  ['theotokos', 'feasts', [11, 21], [11, 25]], // the Entry into the Temple
  ['dormitionFast', 'seasons', [8, 1], [8, 14]],
  ['nativityFast', 'seasons', [11, 15], [12, 24]],
];
const MOVABLE: [string, string, number, number][] = [
  ['lazarusPalm', 'holy', -8, -7],
  ['holyWeek', 'holy', -6, -1],
  ['pascha', 'holy', 0, 38],
  ['ascension', 'feasts', 39, 48],
  ['pentecost', 'feasts', 49, 56],
  ['preLent', 'seasons', -70, -49],
  ['greatLent', 'seasons', -48, -9],
];

/** Every theme that applies on a civil day given as "YYYY-MM-DD". */
export function candidates(iso: string, calendar = 'new', patron?: string | null): [string, string][] {
  const [y, m, d] = iso.split('-').map(Number);
  const day = utc(y, m, d);
  const church = new Date(calendar === 'old' ? day - JULIAN_OFFSET * DAY : day);
  const md: MD = [church.getUTCMonth() + 1, church.getUTCDate()];
  const n = Math.round((day - paschaUTC(y)) / DAY);
  const out: [string, string][] = MOVABLE.filter(([, , a, b]) => a <= n && n <= b).map(([t, g]) => [t, g]);
  for (const [t, g, a, b] of FIXED) if (between(md, a, b)) out.push([t, g]);
  if (n >= 57 && le(md, [6, 28])) out.push(['apostlesFast', 'seasons']);
  const [pm, pd] = String(patron || '').split('-').map(Number);
  if (pm && pd && md[0] === pm && md[1] === pd) out.push(['patronal', 'patronal']);
  return out;
}

/** The theme to show. `settings` is parish.json's "seasons". */
export function season(iso: string, calendar = 'new', patron?: string | null, settings: SeasonSettings = {}): string {
  if (settings.on === false) return 'ordinary';
  const off = new Set(settings.off || []);
  const order = [...(settings.priority || DEFAULT_PRIORITY)];
  for (const g of DEFAULT_PRIORITY) if (!order.includes(g)) order.push(g);
  const found = candidates(iso, calendar, patron).filter(([t]) => !off.has(t));
  for (const group of order) {
    const hit = found.find(([, g]) => g === group);
    if (hit) return hit[0];
  }
  return 'ordinary';
}

/** Today's date at the parish, as "YYYY-MM-DD". */
export function parishDay(now = new Date(), zone = 'America/New_York'): string {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
  } catch {
    return now.toISOString().slice(0, 10);
  }
}

const PREVIEW = 'parish-season-preview';
export const previewTheme = (): string | null => { try { return sessionStorage.getItem(PREVIEW); } catch { return null; } };
export function setPreview(id: string | null) {
  try { if (id) sessionStorage.setItem(PREVIEW, id); else sessionStorage.removeItem(PREVIEW); } catch { /* this page only */ }
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('settings-change'));
}

/** The theme for the parish today (or the office's preview), from its settings. */
export function currentTheme(parish: any, now = new Date()): string {
  const preview = previewTheme();
  if (preview && THEMES[preview]) return preview;
  return season(parishDay(now, parish.timeZone), parish.calendar, parish.about?.patron?.feast, parish.seasons || {});
}

const VARS: Record<string, string> = {
  primary: '--wine', primaryDark: '--wine-dark', primaryBright: '--wine-bright', gold: '--gold', goldLight: '--gold-light',
  cream: '--cream', paper: '--paper', ink: '--ink', muted: '--muted', line: '--line', accent: '--accent',
};

/** Puts a theme's colors on the page. */
export function applyTheme(id: string) {
  if (typeof document === 'undefined') return;
  const t = THEMES[id] || THEMES.ordinary;
  const root = document.documentElement;
  for (const [k, v] of Object.entries(VARS)) root.style.setProperty(v, t.colors[k]);
  root.dataset.season = id;
  root.classList.toggle('season-calm', Boolean(t.calm));
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', t.colors.primaryDark);
}
