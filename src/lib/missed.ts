// Questions Leaf couldn't answer, kept without names so the clergy can teach him (Parish office → Leaf assistant →
// Unanswered). The sample site keeps them in this browser; a real site sends them to the parish server.
import { call, live } from './api';

export type Missed = { q: string; at: string; count: number };
const KEY = 'parish-leaf-missed';
const DAYS = 60;

export function loadMissed(): Missed[] {
  try {
    const cutoff = Date.now() - DAYS * 864e5;
    return (JSON.parse(localStorage.getItem(KEY) || '[]') as Missed[]).filter((m) => new Date(m.at).getTime() > cutoff);
  } catch { return []; }
}

export function saveMissed(list: Missed[]) {
  try { localStorage.setItem(KEY, JSON.stringify(list.slice(0, 200))); } catch { /* private window */ }
  window.dispatchEvent(new Event('leaf-missed'));
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Notes a question Leaf couldn't answer (the words only: no name, no account). */
export function recordMissed(question: string) {
  const q = question.trim().slice(0, 300);
  if (q.length < 3 || q.startsWith('/')) return;
  if (live) { call('POST', '/api/leaf/missed', { q }).catch(() => {}); return; }
  const list = loadMissed();
  const found = list.find((m) => same(m.q, q));
  saveMissed(found ? list.map((m) => (m === found ? { ...m, count: m.count + 1, at: new Date().toISOString() } : m)) : [{ q, at: new Date().toISOString(), count: 1 }, ...list]);
}

/** Takes a question off the list (answered, or not worth an answer). */
export function dismissMissed(question: string) {
  saveMissed(loadMissed().filter((m) => !same(m.q, question)));
  if (live) call('DELETE', `/api/leaf/missed?q=${encodeURIComponent(question)}`).catch(() => {});
}
