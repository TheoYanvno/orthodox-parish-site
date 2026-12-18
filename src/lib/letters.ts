// Letters between parishes: a directory of the other parishes (and the diocese), each with its patron saint's
// icon; opening one shows a private conversation between the head clergy of the two parishes (the bishop, each
// rector, and the deacon each parish names as head deacon). No one else can read it, Leaf doesn't read it, and
// letters are deleted after a year. The real site keeps them on the shared server (server/app.py); the sample site
// keeps them in this browser, with a few sample parishes to write to.
import parish from './settings';
import { call, live } from './api';
import { isHeadClergy } from './permissions';

export type Head = { id: string; name: string; role: string; avatar?: string };
export type Directory = { home: string; name: string; city?: string; icon?: string; diocese?: boolean; heads: Head[] };
export type Letter = { id: string; by: string; byName?: string; from: string; to: string; text: string; at: string };
export type Mail = { letters: Letter[]; seen: Record<string, string> };

const KEY = 'parish-demo-letters';
const SEEN = 'parish-demo-letters-seen';
const KEEP_DAYS = 365;
const ago = (hours: number) => new Date(Date.now() - hours * 3600e3).toISOString();

/** Whether this person may write letters: head clergy, by this parish's choice of head deacon. */
export const mayWriteLetters = (p: any) => isHeadClergy(p, (parish as any).headDeacon);
/** Which side of a conversation a person writes for: their parish, or the bishop's diocese. */
export const homeOf = (p: any) => p?.home || parish.shortName;

// The sample site's other parishes.
const DEMO: Directory[] = [
  { home: 'Sample Diocese', name: 'Sample Diocese of the South', city: 'The bishop', diocese: true, heads: [{ id: 'bishop', name: 'Bishop Sample', role: 'bishop', avatar: 'tree-2' }] },
  { home: 'Holy Apostles', name: 'Holy Apostles Orthodox Church', city: 'Winter Park', icon: 'cyril-methodius', heads: [{ id: 'demo-fr-example', name: 'Fr. Example', role: 'rector', avatar: 'tree-4' }, { id: 'demo-dn-stephen', name: 'Dn. Stephen Example', role: 'deacon', avatar: 'tree-1' }] },
  { home: 'St. Sample Mission', name: 'St. Sample Orthodox Mission', city: 'Kissimmee', icon: 'seraphim', heads: [{ id: 'demo-fr-mission', name: 'Fr. Sample Missionary', role: 'rector', avatar: 'tree-3' }] },
  { home: 'St. Nina', name: 'St. Nina Orthodox Church', city: 'Daytona Beach', icon: 'nino', heads: [{ id: 'demo-fr-nina', name: 'Fr. Sample Nina', role: 'rector', avatar: 'tree-5' }] },
];
const SEED = (here: string): Letter[] => [
  { id: 'l1', by: 'bishop', byName: 'Bishop Sample', from: 'Sample Diocese', to: here, text: 'Christ is in our midst! Fathers, I would like to serve the Liturgy with you on the Sunday of Orthodoxy. Could you let me know if that suits the parish?', at: ago(24 * 8) },
  { id: 'l2', by: 'priest', byName: 'Fr. Sample Priest', from: here, to: 'Sample Diocese', text: 'He is and ever shall be! Master, bless. We would be honored. I will tell the council and the choir.', at: ago(24 * 7) },
  { id: 'l3', by: 'demo-fr-example', byName: 'Fr. Example', from: 'Holy Apostles', to: here, text: 'Father, I can serve your Sunday Liturgy on January 3 while you are away. Will your deacon be there, or should I bring Dn. Stephen?', at: ago(26) },
  { id: 'l4', by: 'demo-dn-stephen', byName: 'Dn. Stephen Example', from: 'Holy Apostles', to: here, text: "And Father Deacon, if I come, could you send me your parish's list for the house blessings?", at: ago(20) },
];

function demoMail(): Mail {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
    const letters: Letter[] = (Array.isArray(saved) ? saved : SEED(parish.shortName)).filter((l) => Date.now() - new Date(l.at).getTime() < KEEP_DAYS * 864e5);
    return { letters, seen: JSON.parse(localStorage.getItem(SEEN) || '{}') };
  } catch { return { letters: SEED(parish.shortName), seen: {} }; }
}
const store = (key: string, value: any) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* this visit only */ } };

/** The other parishes (and the diocese) this person can write to, each with its head clergy. */
export async function directory(me: any, local: any[] = []): Promise<Directory[]> {
  if (live) return call('GET', '/api/letters/parishes').then((r) => r.parishes).catch(() => []);
  const ownHeads = local.filter((p) => p.home === parish.shortName && mayWriteLetters(p)).map((p) => ({ id: p.id, name: p.name, role: p.role, avatar: p.avatar }));
  const own: Directory = { home: parish.shortName, name: parish.name, city: (parish as any).address?.city, icon: (parish as any).about?.patron?.icon, heads: ownHeads };
  return [...DEMO, own].filter((d) => d.home !== homeOf(me));
}

/** Letters to and from this person's parish (or diocese), oldest first, and when they last read each conversation. */
export async function loadMail(me: any): Promise<Mail> {
  if (live) return call('GET', '/api/letters').catch(() => ({ letters: [], seen: {} }));
  const mail = demoMail();
  const home = homeOf(me);
  const seen = (mail.seen as any)[me.id] || {};
  return { letters: mail.letters.filter((l) => l.from === home || l.to === home).sort((a, b) => a.at.localeCompare(b.at)), seen };
}

export async function sendLetter(me: any, to: string, text: string): Promise<void> {
  if (live) { await call('POST', '/api/letters', { to, text }); return; }
  const mail = demoMail();
  store(KEY, [...mail.letters, { id: `l-${Date.now()}`, by: me.id, byName: me.name, from: homeOf(me), to, text, at: new Date().toISOString() }]);
  await markRead(me, to);
}

/** Marks a conversation as read by this person. */
export async function markRead(me: any, home: string): Promise<void> {
  if (live) { await call('POST', '/api/letters/read', { with: home }).catch(() => {}); return; }
  const all = demoMail().seen as any;
  store(SEEN, { ...all, [me.id]: { ...(all[me.id] || {}), [home]: new Date().toISOString() } });
}

/** The other side of a letter, from this person's parish's point of view. */
export const otherSide = (me: any, l: Letter) => (l.from === homeOf(me) ? l.to : l.from);
/** Letters from another parish that this person hasn't read yet, by parish. */
export function unread(me: any, mail: Mail): Record<string, number> {
  const out: Record<string, number> = {};
  for (const l of mail.letters) {
    if (l.from === homeOf(me) || l.by === me.id) continue;
    if (!mail.seen[l.from] || l.at > mail.seen[l.from]) out[l.from] = (out[l.from] || 0) + 1;
  }
  return out;
}
export const unreadTotal = (me: any, mail: Mail) => Object.values(unread(me, mail)).reduce((a, b) => a + b, 0);
