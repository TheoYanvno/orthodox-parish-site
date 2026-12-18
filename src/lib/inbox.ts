// Where the site's forms and Leaf's reports go, so the right person sees them after signing in. On the real
// site this is the server's database (and an email to the parish office); in the sample site it is kept in
// the viewer's browser, so every form works end to end.
import { EVIDENCE, keepEvidence } from './retention';
import { call, live } from './api';
export type InboxKind =
  | 'prayer'      // Contact page prayer request: the clergy
  | 'message'     // Contact page message: the parish office (clergy)
  | 'newcomer'    // Plan a Visit "I'm new": the clergy
  | 'bulletin'    // bulletin sign-up: the parish office (clergy)
  | 'private'     // /private in the chat: the clergy
  | 'alert'       // a message about self-harm: the clergy (and a youth member's parent)
  | 'report'      // Leaf's reports for the moderators (the clergy)
  | 'contact'     // a blocked attempt to share contact details
  | 'concern'     // /concern: the independent safeguarding team only
  | 'update'      // a request to update the website, filed by Leaf: the clergy approve it first
  | 'join'        // a member of another parish asks to join this one: the clergy approve it
  | 'pastoral';   // a request for a sacrament or a visit: the clergy only

export type InboxItem = { id: string; kind: InboxKind; at: string; from?: string; home?: string; text: string; [key: string]: any };

const KEY = 'parish-demo-inbox';
const EVENT = 'inbox-change';

export function loadInbox(): InboxItem[] {
  try {
    // Reports, alerts and concerns are kept a year (src/lib/retention.ts), longer than the chat messages they're about.
    return keepEvidence(JSON.parse(localStorage.getItem(KEY) || '[]'));
  } catch {
    return [];
  }
}

export function saveInbox(items: InboxItem[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(items));
  } catch {
    /* private window: the item lasts until the page closes */
  }
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(EVENT));
}

export function addToInbox(item: Omit<InboxItem, 'id' | 'at'>): InboxItem {
  const full = { ...item, id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, at: new Date().toISOString() } as InboxItem;
  saveInbox([full, ...loadInbox()]);
  if (live) sendToServer(full); // the real site: the server keeps it, for whoever should see it
  return full;
}

// What each kind of item becomes on the server. Reports, alerts and blocked contact details from the chat are
// made by the server itself when it checks a message, so they aren't sent twice.
function sendToServer(i: any) {
  const fail = (e: Error) => saveInbox(loadInbox().map((x) => (x.id === i.id ? { ...x, failed: e.message } : x)));
  if (i.kind === 'join') { call('POST', '/api/join', { text: i.text || '' }).catch(fail); return; }
  if (['alert', 'contact'].includes(i.kind) || (i.kind === 'report' && i.category !== 'reported by a member')) return;
  call('POST', `/api/forms/${i.kind}`, { text: i.text || i.about || '-', room: i.room, about: i.about, from: i.from, contact: i.contact || i.email || i.phone, prayerList: i.prayerList, type: i.type, when: i.when }).catch(fail);
}

export function updateInbox(id: string, change: Partial<InboxItem>): void {
  const before = loadInbox().find((i) => i.id === id) as any;
  saveInbox(loadInbox().map((i) => (i.id === id ? { ...i, ...change } : i)));
  if (!live || !before) return;
  const c = change as any;
  if (before.kind === 'concern') {
    // The safeguarding page changes names, adds notes or closes; the server keeps the concern's history itself.
    const notes = c.notes && c.notes.length > (before.notes || []).length ? c.notes[c.notes.length - 1] : null;
    const body: any = {};
    if (c.named) body.named = c.named;
    if (notes && !notes.auto && !c.closed) body.note = notes.text;
    if (c.closed) { body.close = true; body.outcome = c.closed.outcome; }
    if (Object.keys(body).length) call('PATCH', `/api/concerns/${id}`, body).catch(() => {});
  } else if (before.kind === 'join' && 'decision' in c && c.decision !== 'withdrawn') {
    call('POST', `/api/join/${id}`, { approve: c.decision === 'approved' }).then(() => window.dispatchEvent(new Event('parish-pull'))).catch(() => {});
  } else if ('done' in c || 'status' in c) {
    call('PATCH', `/api/inbox/${id}`, { done: c.done, status: c.status }).catch(() => {});
  }
}

/**
 * Removes a finished item. Evidence (reports, safety alerts, blocked contact details, safeguarding concerns) can
 * never be removed by anyone, the rector and the bishop included: it follows its own one-year rule.
 */
export function removeFromInbox(id: string): void {
  if (EVIDENCE.includes(loadInbox().find((i) => i.id === id)?.kind)) return;
  saveInbox(loadInbox().filter((i) => i.id !== id));
  if (live) call('DELETE', `/api/inbox/${id}`).catch(() => {});
}

export const onInboxChange = (fn: () => void) => {
  window.addEventListener(EVENT, fn);
  return () => window.removeEventListener(EVENT, fn);
};
