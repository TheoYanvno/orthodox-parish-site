// Where the site's forms and Leaf's reports go, so the right person sees them after signing in. On the real
// site this is the server's database (and an email to the parish office); in the sample site it is kept in
// the viewer's browser, so every form works end to end.
import { EVIDENCE, keepEvidence } from './retention';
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
  | 'join';       // a member of another parish asks to join this one: the clergy approve it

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
  return full;
}

export function updateInbox(id: string, change: Partial<InboxItem>): void {
  saveInbox(loadInbox().map((i) => (i.id === id ? { ...i, ...change } : i)));
}

/**
 * Removes a finished item. Evidence (reports, safety alerts, blocked contact details, safeguarding concerns) can
 * never be removed by anyone, the rector and the bishop included: it follows its own one-year rule.
 */
export function removeFromInbox(id: string): void {
  if (EVIDENCE.includes(loadInbox().find((i) => i.id === id)?.kind)) return;
  saveInbox(loadInbox().filter((i) => i.id !== id));
}

export const onInboxChange = (fn: () => void) => {
  window.addEventListener(EVENT, fn);
  return () => window.removeEventListener(EVENT, fn);
};
