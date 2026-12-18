// The saints Leaf knows (content/synaxarion.txt, built into src/data/synaxarion.json by tools/saints.py): who a saint
// is, when their feast is, name days, and the saints of a day. The same as tools/saints.py (tests/saints_cases.json).
import data from '../data/synaxarion.json';

export type Saint = { month: number; day: number; name: string; kind: string; lived: string; about: string; names: string[] };
export const SAINTS = data as Saint[];
const DROP = new Set(['st', 'saint', 'sts', 'saints', 'the', 'of', 'and', 'holy', 'great', 'martyr', 'apostle', 'prophet', 'venerable',
  'righteous', 'hieromartyr', 'equal', 'to', 'apostles', 'glorious', 'protomartyr', 'archdeacon', 'evangelist', 's']);
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];

export const norm = (text: string) => ` ${text.toLowerCase().replace(/’/g, "'").replace(/'/g, '').replace(/[^a-z0-9]+/g, ' ').trim()} `;

export function keys(s: Saint): string[] {
  const words = norm(s.name.split(';')[0]).split(' ').filter((w) => w && !DROP.has(w));
  return [...(words.length ? [words.join(' ')] : []), ...s.names.map((n) => norm(n).trim())];
}

/** The saints a question names, best first: the longest matching name wins. */
export function findSaints(question: string, saints = SAINTS): Saint[] {
  const q = norm(question);
  let best: Saint[] = [];
  let length = 0;
  for (const s of saints) {
    for (const k of keys(s)) {
      if (!k || !q.includes(` ${k} `)) continue;
      if (k.length > length) { best = [s]; length = k.length; } else if (k.length === length && !best.includes(s)) best.push(s);
    }
  }
  return best;
}

/** The saints of a day. On the Julian ("old") calendar a feast falls 13 days later on the civil calendar. */
export function saintsOn(when: Date, calendar = 'new', saints = SAINTS): Saint[] {
  const d = new Date(when.getFullYear(), when.getMonth(), when.getDate() - (calendar === 'old' ? 13 : 0));
  return saints.filter((s) => s.month === d.getMonth() + 1 && s.day === d.getDate());
}

/** "December 6" (and, on the Julian calendar, the civil date it falls on). */
export function feastDate(s: Saint, calendar = 'new'): string {
  const name = (m: number, d: number) => `${MONTHS[m - 1][0].toUpperCase()}${MONTHS[m - 1].slice(1)} ${d}`;
  if (calendar !== 'old') return name(s.month, s.day);
  const civil = new Date(2001, s.month - 1, s.day + 13);
  return `${name(s.month, s.day)} on the Julian calendar (${name(civil.getMonth() + 1, civil.getDate())} on the civil calendar)`;
}

/** A date written in a question: "December 6", "6 December", "dec 6". */
export function dateIn(question: string, year = new Date().getFullYear()): Date | null {
  const q = norm(question);
  const m = q.match(/ (jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]* (\d{1,2}) /) || q.match(/ (\d{1,2}) (jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]* /);
  if (!m) return null;
  const [mon, day] = /\d/.test(m[1]) ? [m[2], m[1]] : [m[1], m[2]];
  const month = MONTHS.findIndex((x) => x.startsWith(mon));
  return new Date(year, month, Number(day));
}
