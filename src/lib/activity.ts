// A record of what people do in the parish office: role, approval and account changes, settings saved, notices
// posted, update requests decided. Shown to the rector and the bishop under Activity log. The sample site keeps it
// in this browser; the live server keeps it where no one, the rector included, can change or delete it.
export type Activity = { at: string; who: string; what: string; kind: 'people' | 'approval' | 'settings' | 'notice' | 'update' | 'archive' };
const KEY = 'parish-demo-activity';

export function loadActivity(): Activity[] {
  try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; }
}

export function logActivity(who: string, what: string, kind: Activity['kind']): void {
  const next = [{ at: new Date().toISOString(), who, what, kind }, ...loadActivity()].slice(0, 500);
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* private window */ }
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('activity-change'));
}

export const onActivity = (fn: () => void) => {
  window.addEventListener('activity-change', fn);
  return () => window.removeEventListener('activity-change', fn);
};
