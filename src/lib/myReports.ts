// The reports and concerns a member sent, and whether each has been dealt with, for their Account overview.
// The sample site reads them from this browser's inbox; a real site gets them from the server (src/lib/sync.ts),
// which tells the member nothing about who else was involved or what was decided.
import { live } from './api';
import { loadInbox } from './inbox';

export type MyReport = { id: string; kind: string; at: string; done: boolean; about: string; status?: string };

export function myReports(personId: string | null | undefined): MyReport[] {
  if (!personId) return [];
  if (live) {
    try { return JSON.parse(localStorage.getItem('parish-my-reports') || '[]'); } catch { return []; }
  }
  return loadInbox()
    .filter((i: any) => i.account === personId && (i.kind === 'concern' || i.kind === 'pastoral' || (i.kind === 'report' && i.category === 'reported by a member')))
    .map((i: any) => (i.kind === 'pastoral' ? { ...i, done: i.status === 'done', closed: i.status === 'done', about: i.type } : i))
    .map((i: any) => ({ id: i.id, kind: i.kind, at: i.at, done: i.kind === 'concern' ? Boolean(i.closed) : Boolean(i.done), about: String(i.about || i.text || '').slice(0, 120), status: i.status }));
}
