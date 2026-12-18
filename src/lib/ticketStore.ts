// Tickets Leaf files for people: problems with the site go to the site maker; update requests go to the clergy
// to approve first (a request from the clergy goes straight to the site maker). The demo keeps them in this
// browser; the live site sends them on from the server.
import parish from '../data/parish.json';
import { addToInbox, updateInbox } from './inbox';
import { logActivity } from './activity';
import { priorities, priority, siteMaker, ticketKind, ticketNumber, ticketRoute } from './tickets';

const STORE = 'parish-demo-tickets';
export const loadTickets = (): any[] => { try { return JSON.parse(localStorage.getItem(STORE) || '[]'); } catch { return []; } };
const saveTickets = (list: any[]) => {
  try { localStorage.setItem(STORE, JSON.stringify(list)); } catch { /* private window */ }
  window.dispatchEvent(new Event('tickets-change'));
};
export const onTicketsChange = (fn: () => void) => {
  window.addEventListener('tickets-change', fn);
  return () => window.removeEventListener('tickets-change', fn);
};

/** Files a ticket and returns Leaf's reply saying where it went. */
export function fileTicket(type: 'problem' | 'update', details: string, who: { name?: string; email?: string; role?: string; home?: string }, page: string): string {
  const tickets = loadTickets();
  const to = ticketRoute(type, who.role || '');
  const kind = ticketKind(type, details);
  const t = {
    number: ticketNumber(tickets.length + 1), type, kind, to, details, page, name: who.name || 'A visitor', email: who.email || '',
    home: who.home || parish.shortName, created: new Date().toISOString(),
    status: to === 'site' ? `sent to ${siteMaker}` : 'waiting for the clergy to approve',
  };
  const level = priority(t);
  saveTickets([{ ...t, level }, ...tickets]);
  if (to === 'clergy') addToInbox({ kind: 'update', from: t.name, home: t.home, text: details, ticket: t.number });
  const when = priorities[level].answer;
  if (to === 'clergy') return `Thank you! I sent your update request to the clergy of ${t.home}. Once they approve it, it goes to ${siteMaker}, who looks after the website. Your ticket number is **${t.number}**.`;
  return `Thank you! I sent your ${type === 'update' ? 'update request' : 'report'} to ${siteMaker}, who looks after the website. Your ticket number is **${t.number}**; expect an answer ${when}.`;
}

/** The clergy approve an update request (it goes on to the site maker) or decline it. */
export function decideUpdate(number: string, approved: boolean, by: string, inboxId?: string) {
  const next = loadTickets().map((t) => (t.number === number
    ? { ...t, to: approved ? 'site' : 'clergy', status: approved ? `approved by ${by}, sent to ${siteMaker}` : `declined by ${by}`, decidedBy: by }
    : t));
  saveTickets(next);
  if (inboxId) updateInbox(inboxId, { done: true, decision: approved ? 'approved' : 'declined', decidedBy: by });
  logActivity(by, `${approved ? 'Approved' : 'Declined'} website update request ${number}`, 'update');
}
