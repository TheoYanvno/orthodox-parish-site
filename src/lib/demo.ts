// The sample site starts with a few things waiting for the clergy, the way a real parish office would on any
// morning: a new member to approve, a Seedlings account for the youth leader, prayer requests, a newcomer, a
// message, a flagged chat message and a website update request. Added once per browser; anyone trying the site
// can approve, answer or clear them. Only the sample site does this, never a real parish's site.
import { loadInbox, saveInbox, type InboxItem } from './inbox';
import { ticketNumber } from './tickets';

const DONE = 'parish-demo-seeded';
const hoursAgo = (h: number) => new Date(Date.now() - h * 3600e3).toISOString();

export function seedDemo() {
  try {
    if (!__DEMO__ || typeof localStorage === 'undefined' || localStorage.getItem(DONE)) return;
    localStorage.setItem(DONE, '1');

    const accounts = JSON.parse(localStorage.getItem('parish-demo-accounts') || '[]');
    const born = (age: number) => new Date(new Date().getFullYear() - age, 2, 9).toISOString();
    accounts.push(
      { id: 'demo-thomas', name: 'Thomas', username: 'thomas_a', email: 'thomas@example.com', role: 'member', home: 'St. Example', avatar: 'tree-2',
        birthdate: born(29), approved: false, since: hoursAgo(3), posts: [], termsAccepted: { version: 1, on: hoursAgo(3) } },
      { id: 'demo-sophia', name: 'Sophia', username: 'sophia_k', role: 'youth', home: 'St. Example', avatar: 'tree-1', parentId: 'maria', parentConsent: true,
        birthdate: born(14), approved: false, since: hoursAgo(5), posts: [] },
    );
    localStorage.setItem('parish-demo-accounts', JSON.stringify(accounts));

    const tickets = JSON.parse(localStorage.getItem('parish-demo-tickets') || '[]');
    const number = ticketNumber(tickets.length + 1);
    tickets.unshift({ number, type: 'update', kind: 'content', to: 'clergy', level: 'normal', name: 'Maria', email: '', home: 'St. Example', page: 'life',
      details: 'Please add the photos from the St. Nicholas Day dinner to Parish Life.', created: hoursAgo(20), status: 'waiting for the clergy to approve' });
    localStorage.setItem('parish-demo-tickets', JSON.stringify(tickets));

    const items: InboxItem[] = [
      { id: 'demo-1', kind: 'private', at: hoursAgo(1), from: 'Anna', who: 'Anna', home: 'St. Example', text: 'For my father, who has surgery on Monday. Please pray for the doctors too.' },
      { id: 'demo-2', kind: 'prayer', at: hoursAgo(2), from: 'Helen', home: 'St. Example', text: 'For my sister and her newborn son, Nicholas.', contact: 'helen@example.com', prayerList: true },
      { id: 'demo-3', kind: 'newcomer', at: hoursAgo(4), from: 'Mark and Elena', text: "We're moving to Orlando next month and would like to visit on Sunday with our two children.", contact: 'mark@example.com' },
      { id: 'demo-4', kind: 'message', at: hoursAgo(7), from: 'George', text: 'Could I schedule a house blessing after Theophany?', contact: '(407) 555-0142' },
      { id: 'demo-5', kind: 'report', at: hoursAgo(9), from: 'John', who: 'John', home: 'St. Example', room: 'branches', category: 'hurtful', text: 'Nobody cares what you think.' },
      { id: 'demo-6', kind: 'update', at: hoursAgo(20), from: 'Maria', home: 'St. Example', text: 'Please add the photos from the St. Nicholas Day dinner to Parish Life.', ticket: number },
    ];
    saveInbox([...items, ...loadInbox()]);
  } catch { /* private window: the sample site still works, just empty */ }
}

// A confidential concern for the safeguarding person to look at, added once (a separate key, so browsers that
// already have the other sample items get it too). Only Helen, the sample safeguarding person, can open it.
export function seedSafeguardingDemo(outside?: string) {
  try {
    if (!__DEMO__ || typeof localStorage === 'undefined' || localStorage.getItem('parish-demo-seeded-safeguarding')) return;
    localStorage.setItem('parish-demo-seeded-safeguarding', '1');
    saveInbox([{ id: 'demo-concern-1', kind: 'concern', at: hoursAgo(6), from: 'Theodora', who: 'Theodora', home: 'St. Example', room: 'youth',
      text: 'Someone in Seedlings keeps asking me to talk on Snapchat instead and said not to tell my mom.', named: [], notes: [], ...(outside ? { copiedTo: outside } : {}) }, ...loadInbox()]);
  } catch { /* nothing saved */ }
}
