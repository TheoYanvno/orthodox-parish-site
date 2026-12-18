import { useEffect, useState } from 'react';
import parish from '../data/parish.json';
import Icon from '../Icons';
import PastoralRequest from '../PastoralRequest';
import { formatDate, formatTime, nextService, upcomingEvents } from '../lib/church';
import { downloadIcs, nextWeekly } from '../lib/ics';
import { myReports } from '../lib/myReports';
import { onInboxChange } from '../lib/inbox';
import { roleOf } from '../lib/permissions';

// The first tab a signed-in member sees: what's next at the parish, and what has happened to the things they sent
// (a report from chat, a concern, a request for a sacrament or a visit). It never says who else was involved or
// what was decided, only whether it is new, scheduled or done.
const KIND_NAMES: Record<string, string> = { concern: 'Concern', report: 'Chat report', pastoral: 'Request' };

function statusOf(r: { kind: string; done: boolean; status?: string }) {
  if (r.kind === 'pastoral') return r.status === 'done' ? ['Done', 's-approved'] : r.status === 'scheduled' ? ['Scheduled', 's-safety'] : ['Sent to the clergy', 's-pending'];
  return r.done ? ['Reviewed', 's-approved'] : ['Waiting for review', 's-pending'];
}

export default function AccountOverview({ person }: { person: any }) {
  const [, redraw] = useState(0);
  useEffect(() => onInboxChange(() => redraw((n) => n + 1)), []);
  useEffect(() => { // a real site's sync brings the latest statuses every few seconds
    const again = () => redraw((n) => n + 1);
    window.addEventListener('my-reports', again);
    return () => window.removeEventListener('my-reports', again);
  }, []);
  const [asking, setAsking] = useState(false);
  const next = nextService();
  const events = upcomingEvents(new Date(), 3);
  const mine = myReports(person.id).slice().sort((a, b) => String(b.at).localeCompare(String(a.at)));
  const requests = mine.filter((r) => r.kind === 'pastoral');
  const reports = mine.filter((r) => r.kind !== 'pastoral');
  const youth = roleOf(person).id === 'youth';

  const addNext = () => {
    const s = (parish.schedule || []).find((x) => x.name === next.name && x.time === next.time);
    if (!s) return;
    const start = nextWeekly(s.day, s.time);
    downloadIcs(s.name, [{ title: s.name, start, minutes: s.minutes || 60, where: parish.name, weekly: true } as any]);
  };

  return (
    <div className="my-overview">
      <p className="lead-in">Welcome back, {String(person.name || '').split(' ')[0]}.</p>
      <div className="grid-2">
        <section className="card">
          <h2><Icon name="calendar" size={20} /> Next at {parish.shortName}</h2>
          {next ? (
            <>
              <p className="next-line"><strong>{next.name}</strong><br />{formatDate(next.start)} at {formatTime(next.time)}</p>
              <div className="inbox-actions">
                <button type="button" className="btn outline-dark small-btn" onClick={addNext}>Add to my calendar</button>
                <a className="btn outline-dark small-btn" href="#/services">All services</a>
              </div>
            </>
          ) : <p className="small">The service schedule is on the <a href="#/services">Services</a> page.</p>}
          {events.length > 0 && (
            <>
              <h3>Coming up</h3>
              <ul className="list">
                {events.map((e) => <li key={e.date + e.title}><strong>{e.title}</strong> · {formatDate(e.day, { weekday: 'short', month: 'short', day: 'numeric' })}{e.time ? ` at ${formatTime(e.time)}` : ''}</li>)}
              </ul>
            </>
          )}
          <p className="small"><a href="#/life">Parish life and announcements</a></p>
        </section>

        <section className="card">
          <h2><Icon name="check" size={20} /> What you've sent</h2>
          {mine.length === 0 ? (
            <p className="small">Nothing yet. When you report a message in chat{youth ? '' : ', raise a concern or ask the clergy for something'}, you'll see here when it has been looked at.</p>
          ) : (
            <ul className="my-reports">
              {[...requests, ...reports].map((r) => {
                const [label, cls] = statusOf(r);
                return (
                  <li key={r.id}>
                    <div><strong>{KIND_NAMES[r.kind] || 'Report'}</strong>{r.about ? `: ${r.about}` : ''}</div>
                    <div className="small">{r.at ? formatDate(new Date(r.at), { month: 'short', day: 'numeric' }) : ''} <span className={`status ${cls}`}>{label}</span></div>
                  </li>
                );
              })}
            </ul>
          )}
          <p className="small">For privacy you see only whether each one has been dealt with, not who was involved.</p>
        </section>
      </div>

      {!youth && (
        <section className="card">
          <h2><Icon name="cross" size={20} /> Ask the clergy</h2>
          <p className="small">Confession, a baptism or wedding, a house blessing, a visit at home or in hospital. Only the clergy see this. For a sick call or a death in the family, phone the priest at any hour: <a href={`tel:${String(parish.phone).replace(/[^0-9+]/g, '')}`}>{parish.phone}</a>.</p>
          {asking ? <PastoralRequest me={person} /> : <button type="button" className="btn gold" onClick={() => setAsking(true)}>Make a request</button>}
        </section>
      )}
    </div>
  );
}
