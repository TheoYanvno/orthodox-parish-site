import { useEffect, useState } from 'react';
import parish from '../data/parish.json';
import { formatDate } from '../lib/church';
import { loadInbox, onInboxChange, removeFromInbox, updateInbox, type InboxItem } from '../lib/inbox';
import { loadAccounts, saveAccounts } from './Members';

// What has come in for the clergy: new members to approve, prayer requests, safety alerts, messages, newcomers,
// bulletin sign-ups, support tickets and Leaf's reports. Confidential concerns go to the safeguarding team only.
const SECTIONS: [kinds: string[], title: string, empty: string][] = [
  [['alert'], 'Safety alerts', 'No one has written about hurting themselves. If someone does, it comes here first.'],
  [['prayer', 'private'], 'Prayer requests', 'No private prayer requests yet.'],
  [['newcomer'], 'Newcomers', 'No one has said hello from the Plan a Visit page yet.'],
  [['message'], 'Messages', 'No messages from the Contact page yet.'],
  [['report', 'contact'], "Leaf's reports for the moderators", 'Nothing to review.'],
  [['bulletin'], 'Bulletin sign-ups', 'No new sign-ups.'],
];

const when = (iso: string) => formatDate(new Date(iso), { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

function Item({ item }: { item: InboxItem; key?: string }) {
  const room = item.room === 'youth' ? parish.chat.youth.name : item.room ? parish.chat.networkName : '';
  return (
    <li className={item.done ? 'done' : ''}>
      <div>
        <strong>{item.from || item.who || 'Someone'}</strong>
        {item.home && <span className="small"> · {item.home}</span>}
        {room && <span className="small"> · in {room}</span>}
        <span className="small"> · {when(item.at)}</span>
      </div>
      {item.kind === 'report' && <div className="small">{item.category === 'selfHarm' ? 'May need support (see Safety alerts)' : item.category}{item.about ? `, about ${item.about}` : ''}</div>}
      {item.kind === 'contact' && <div className="small">Tried to share contact details{item.room === 'youth' ? '; the safeguarding team was told' : ''}</div>}
      {item.text && <p>"{item.text}"</p>}
      {item.contact && <div className="small">Contact: {item.contact}{item.prayerList ? ' · may be added to the prayer list' : ''}</div>}
      {item.kind === 'alert' && <div className="small">Told: {(item.to || []).map((t) => (t === 'parent' ? `parent (${item.parentName})` : t)).join(', ')}. Please reach out first.</div>}
      <div className="inbox-actions">
        {!item.done && <button type="button" className="btn outline-dark small-btn" onClick={() => updateInbox(item.id, { done: true })}>Mark as done</button>}
        {item.done && <button type="button" className="btn outline-dark small-btn" onClick={() => removeFromInbox(item.id)}>Remove</button>}
      </div>
    </li>
  );
}

export default function Inbox({ me }: { me: any }) {
  const [items, setItems] = useState(loadInbox);
  const [accounts, setAccounts] = useState(loadAccounts);
  useEffect(() => onInboxChange(() => setItems(loadInbox())), []);
  const tickets = (() => { try { return JSON.parse(localStorage.getItem('parish-demo-tickets') || '[]'); } catch { return []; } })();

  // Adult accounts at this priest's parish waiting for approval (youth accounts are a youth leader's).
  const waiting = accounts.filter((a) => !a.approved && !a.parentId && !a.deactivated && a.home === me.home);
  const decide = (id: string, approved: boolean) => {
    const next = accounts.map((a) => (a.id === id ? { ...a, approved, deactivated: !approved, approvedBy: approved ? me.name : undefined } : a));
    setAccounts(next);
    saveAccounts(next);
  };
  const concerns = items.filter((i) => i.kind === 'concern' || (i.kind === 'contact' && i.room === 'youth')).length;
  const open = items.filter((i) => !i.done && i.kind !== 'concern').length + waiting.length;

  return (
    <>
      <section className="card">
        <h2>At a glance</h2>
        <ul className="glance">
          <li><strong>{open}</strong> new {open === 1 ? 'item' : 'items'} for you</li>
          <li><strong>{waiting.length}</strong> {waiting.length === 1 ? 'member' : 'members'} to approve</li>
          <li><strong>{tickets.filter((t) => t.status === 'open').length}</strong> open support {tickets.length === 1 ? 'ticket' : 'tickets'}</li>
        </ul>
        {concerns > 0 && <p className="small">{concerns} confidential {concerns === 1 ? 'report has' : 'reports have'} gone straight to the independent safeguarding team ({parish.safeguarding.email}). The clergy don't see what they say.</p>}
      </section>

      <section className="card">
        <h2>New members to approve</h2>
        {waiting.length === 0 ? <p className="small">No one is waiting. New accounts at {me.home} appear here after they accept the terms.</p> : (
          <ul className="inbox">
            {waiting.map((a) => (
              <li key={a.id}>
                <div><strong>{a.name}</strong> <span className="small">· @{a.username} · {a.email} · signed up {formatDate(new Date(a.since), { month: 'short', day: 'numeric' })}</span></div>
                <div className="inbox-actions">
                  <button type="button" className="btn gold small-btn" onClick={() => decide(a.id, true)}>Approve</button>
                  <button type="button" className="btn outline-dark small-btn" onClick={() => decide(a.id, false)}>Decline</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {SECTIONS.map(([kinds, title, empty]) => {
        const list = items.filter((i) => kinds.includes(i.kind));
        return (
          <section key={title} className="card">
            <h2>{title}{list.filter((i) => !i.done).length > 0 && <span className="count">{list.filter((i) => !i.done).length}</span>}</h2>
            {list.length === 0 ? <p className="small">{empty}</p> : <ul className="inbox">{list.map((i) => <Item key={i.id} item={i} />)}</ul>}
          </section>
        );
      })}

      {parish.features?.tickets && (
        <section className="card">
          <h2>Support tickets</h2>
          {tickets.length === 0 ? <p className="small">No tickets. Anyone can report a problem or ask for an update on the <a className="link" href="#/support">Support</a> page.</p> : (
            <ul className="inbox">
              {tickets.map((t) => <li key={t.number}><strong>{t.number}</strong> <span className="small">· {t.kind} · {t.page} · {t.status}</span><p>{t.details}</p></li>)}
            </ul>
          )}
        </section>
      )}
    </>
  );
}
