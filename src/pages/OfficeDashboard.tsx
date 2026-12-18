import { useEffect, useState } from 'react';
import parish from '../data/parish.json';
import Icon from '../Icons';
import { formatDate, formatTime, nextService, upcomingEvents, upcomingFeasts, upcomingServices } from '../lib/church';
import { loadInbox, onInboxChange } from '../lib/inbox';
import { loadTickets, onTicketsChange } from '../lib/ticketStore';
import { awayLine, awayThisWeek } from '../lib/briefing';
import { isTop, isClergy } from '../lib/permissions';
import { SAMPLE, loadAccounts } from './Members';

// The first thing the clergy see in the parish office: what needs them, what's coming, and one-tap ways to
// the things they do most.
const ago = (iso: string, now = new Date()) => {
  const mins = Math.round((now.getTime() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} ${mins === 1 ? 'minute' : 'minutes'} ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} ${hours === 1 ? 'hour' : 'hours'} ago`;
  const days = Math.round(hours / 24);
  return days === 1 ? 'yesterday' : `${days} days ago`;
};
const short = (d: Date) => ({ mon: d.toLocaleDateString('en-US', { month: 'short' }).toUpperCase(), day: d.getDate() });
const ACTIVITY: Record<string, [string, string]> = {
  prayer: ['hand', 'Prayer request'], private: ['hand', 'Private prayer request'], message: ['mail', 'Message from the Contact page'],
  newcomer: ['people', 'Newcomer said hello'], bulletin: ['news', 'Bulletin sign-up'], alert: ['shield', 'Safety alert'],
  report: ['shield', "Leaf's report"], contact: ['shield', 'Blocked contact details'], update: ['edit', 'Website update request'],
};

export default function OfficeDashboard({ me, go }: { me: any; go: (tab: string) => void }) {
  const [all, setItems] = useState(loadInbox);
  // Pastoral requests (a confession, a visit) are for the clergy only.
  const items = all.filter((i) => i.kind !== 'pastoral' || isClergy(me));
  const [tickets, setTickets] = useState(loadTickets);
  useEffect(() => onInboxChange(() => setItems(loadInbox())), []);
  useEffect(() => onTicketsChange(() => setTickets(loadTickets())), []);
  const [done, setDone] = useState<Record<string, boolean>>({});
  const now = new Date();

  const accounts = loadAccounts();
  const members = [...SAMPLE, ...accounts].filter((p) => p.approved && !p.deactivated && p.home === me.home);
  const newThisWeek = accounts.filter((a) => a.approved && now.getTime() - new Date(a.since).getTime() < 7 * 86400000).length;
  const waiting = accounts.filter((a) => !a.approved && !a.parentId && !a.deactivated && a.home === me.home).length;
  const open = items.filter((i) => !i.done);
  const count = (kinds: string[]) => open.filter((i) => kinds.includes(i.kind)).length;
  const prayers = count(['prayer', 'private']);
  const safety = count(['alert', 'report', 'contact']);
  const updates = count(['update']);

  const next = nextService(now);
  const week = upcomingServices(now).filter((s) => s.start.getTime() - now.getTime() < 7 * 86400000).slice(0, 6);
  const activity = [
    ...items.filter((i) => i.kind !== 'concern').map((i) => ({ at: i.at, icon: ACTIVITY[i.kind]?.[0] || 'inbox', text: `${ACTIVITY[i.kind]?.[1] || 'New item'}${i.from ? ` from ${i.from}` : ''}` })),
    ...tickets.map((t) => ({ at: t.created, icon: 'bolt', text: `Ticket ${t.number}: ${t.status}` })),
  ].sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, 5);
  const tasks = [
    waiting && [`members`, `Review ${waiting} member ${waiting === 1 ? 'application' : 'applications'}`, 'today'],
    count(['alert']) && ['alerts', `Reach out after ${count(['alert'])} safety ${count(['alert']) === 1 ? 'alert' : 'alerts'}`, 'today'],
    prayers && ['prayers', `Pray for and answer ${prayers} prayer ${prayers === 1 ? 'request' : 'requests'}`, 'today'],
    updates && ['updates', `Approve or decline ${updates} website update ${updates === 1 ? 'request' : 'requests'}`, 'today'],
    ...upcomingEvents(now, 3).filter((e) => e.day.getTime() - now.getTime() < 10 * 86400000).map((e) => [`ev-${e.title}`, `Announce ${e.title}`, 'news']),
    !(parish as any).announcements?.length && ['ann', 'Post this week\'s announcements', 'news'],
  ].filter(Boolean) as [string, string, string][];
  const coming = [
    ...upcomingEvents(now, 4).map((e) => ({ day: e.day, title: e.title, sub: [e.time && formatTime(e.time), e.where].filter(Boolean).join(' · ') })),
    ...upcomingFeasts(now, 3).map((f) => ({ day: f.day, title: f.name, sub: 'Feast' })),
  ].sort((a, b) => a.day.getTime() - b.day.getTime()).slice(0, 4);
  const away = awayThisWeek(now);

  const Stat = ({ icon, n, label, note, to, id }: { icon: string; n: number; label: string; note?: string; to: string; id: string }) => (
    <button type="button" className={`stat ${n && to !== 'people' ? 'has' : ''}`} data-stat={id} onClick={() => go(to)}>
      <Icon name={icon} size={34} />
      <span><strong>{n}</strong><span>{label}</span>{note && <em>{note}</em>}</span>
    </button>
  );

  return (
    <div className="dash">
      <div className="stats">
        <Stat icon="people" n={members.length} label="Parish members" note={newThisWeek ? `▲ ${newThisWeek} this week` : undefined} to="people" id="members" />
        <Stat icon="user" n={waiting} label="Waiting for approval" to="inbox" id="waiting" />
        <Stat icon="hand" n={prayers} label="Prayer requests" to="inbox" id="prayers" />
        <Stat icon="shield" n={safety} label="Safety reports" to="inbox" id="safety" />
      </div>

      <div className="dash-grid">
        <section className="card dash-next">
          <h2><span className="dash-badge"><Icon name="chalice" size={24} /></span> Next service</h2>
          {next ? (
            <>
              <p className="dash-big">{next.name}</p>
              <p className="dash-when"><span><Icon name="calendar" size={18} /> {formatDate(next.start, { weekday: 'long', month: 'short', day: 'numeric' })}</span><span><Icon name="clock" size={18} /> {formatTime(next.time)}</span></p>
            </>
          ) : <p className="small">No services on the schedule.</p>}
          <img className="dash-icon" src="img/icons/kyriaki.webp" alt="" />
        </section>

        <section className="card dash-week">
          <h2><Icon name="calendar" size={22} /> This week at a glance</h2>
          <ul className="glance-list">
            {week.map((s, i) => (
              <li key={i}><span className="day-pill">{s.start.toLocaleDateString('en-US', { weekday: 'short' })}</span>{s.name} · {formatTime(s.time)}</li>
            ))}
            {away.map((a, i) => <li key={`a${i}`} className="away"><span className="day-pill">{isTop(me) && a.kind === 'Sick day' ? '🤒' : '🗓️'}</span>{awayLine(a, isTop(me))}</li>)}
          </ul>
        </section>

        <section className="card quick-actions">
          <h2><Icon name="bolt" size={22} /> Quick actions</h2>
          {[
            ['bell', 'Post an urgent notice', 'news'], ['megaphone', 'Write an announcement', 'news'], ['calendar', 'Add an event', 'news'], ['clock', 'Change service times', 'services'],
            ['user', 'Approve members', 'inbox'], ['edit', 'Request a website update', 'leaf'],
          ].map(([icon, label, to]) => (
            <button key={label} type="button" onClick={() => (to === 'leaf' ? window.dispatchEvent(new CustomEvent('leaf-report', { detail: 'update' })) : go(to))}>
              <Icon name={icon} size={20} /><span>{label}</span><span aria-hidden="true">›</span>
            </button>
          ))}
        </section>

        <section className="card dash-activity">
          <h2><Icon name="activity" size={22} /> Recent activity</h2>
          {activity.length === 0 ? <p className="small">Nothing yet. Prayer requests, messages, sign-ups and Leaf's reports show up here.</p> : (
            <ul className="activity">
              {activity.map((a, i) => <li key={i}><Icon name={a.icon} size={18} /><span>{a.text}</span><time>{ago(a.at, now)}</time></li>)}
            </ul>
          )}
          <button type="button" className="more" onClick={() => go('inbox')}>Open the inbox →</button>
        </section>

        <section className="card dash-todo">
          <h2><Icon name="tasks" size={22} /> To do</h2>
          {tasks.length === 0 ? <p className="small">All caught up. God bless your day!</p> : (
            <ul className="todo">
              {tasks.map(([id, text, to]) => (
                <li key={id} className={done[id] ? 'done' : ''}>
                  <label className="check"><input type="checkbox" checked={Boolean(done[id])} onChange={(e) => setDone({ ...done, [id]: e.target.checked })} /> <span>{text}</span></label>
                  <button type="button" className="linklike" onClick={() => go(to === 'today' ? 'inbox' : to)}>Go</button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card dash-coming">
          <h2><Icon name="star" size={22} /> Coming up</h2>
          <ul className="coming">
            {coming.map((c, i) => {
              const d = short(c.day);
              return <li key={i}><span className="date-badge"><small>{d.mon}</small>{d.day}</span><span><strong>{c.title}</strong><br /><span className="small">{c.sub}</span></span></li>;
            })}
          </ul>
          <button type="button" className="more" onClick={() => go('news')}>Events →</button>
        </section>
      </div>
    </div>
  );
}
