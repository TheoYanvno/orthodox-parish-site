// The urgent notice the parish office posts (a cancelled service, the church closed for weather): it shows on every
// page through the end of the day the clergy chose, in the parish's own time zone, then comes down by itself.
import { parishZone } from './ics';

export type Notice = { text?: string; until?: string };

/** Today's date at the parish (YYYY-MM-DD), whatever the visitor's own time zone. */
export const parishToday = (now = new Date(), zone = parishZone()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);

/** Whether the notice is up: it has words, and its last day hasn't passed at the parish. */
export function noticeShowing(n: Notice | null | undefined, now = new Date(), zone = parishZone()): boolean {
  return Boolean(n?.text?.trim()) && (!n.until || parishToday(now, zone) <= n.until);
}
