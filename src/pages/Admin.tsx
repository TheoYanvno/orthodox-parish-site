import { useEffect, useState } from 'react';
import parish, { original, saveSettings, resetSettings } from '../lib/settings';
import PageHead from './PageHead';
import languages from '../data/languages.json';
import { dayName } from '../lib/church';
import { OTHERS, SAMPLE, loadAccounts, useSignedIn } from './Members';
import Shell from './Shell';
import OfficeDashboard from './OfficeDashboard';
import { loadInbox, onInboxChange } from '../lib/inbox';
import Inbox from './OfficeInbox';
import { TermsDialog } from './Terms';
import { playlistFrom } from '../MusicPlayer';
import { badge, loadMemberChanges, memberFor, saveMemberChanges, tenureBadge, withChanges, type MemberChange } from '../lib/membership';

// Titles and membership badges, set by the parish office. Saved as soon as they change.
function MemberTitles() {
  const [changes, setChanges] = useState<Record<string, MemberChange>>(loadMemberChanges);
  const [note, setNote] = useState('');
  const members = [...Object.values(OTHERS), ...SAMPLE, ...loadAccounts()].map((m: any) => withChanges(m, changes));
  const change = (id: string, name: string, what: MemberChange) => {
    const next = { ...changes, [id]: { ...changes[id], ...what } };
    setChanges(next);
    saveMemberChanges(next);
    setNote(`Saved ${name}. The change shows in the chat right away.`);
  };
  const years = Array.from({ length: 15 }, (_, i) => i + 1);
  return (
    <section className="card">
      <h2>Members' titles and badges</h2>
      <p className="small">The title shows beside a member's name in the chat. The badge shows how long they have been a member and is worked out from the date they joined; set it by hand for someone who belonged to the parish long before they made an account.</p>
      <div className="table-wrap">
        <table className="table member-admin">
          <thead><tr><th>Member</th><th>Title</th><th>Badge</th></tr></thead>
          <tbody>
            {members.map((m: any) => {
              const auto = tenureBadge(m.since);
              const now = tenureBadge(m.since, new Date(), m.badgeYear);
              return (
                <tr key={m.id}>
                  <td><strong>{m.name}</strong><br /><span className="small">{m.home} · {memberFor(m.since)}</span></td>
                  <td>
                    <select value={m.title || ''} onChange={(e) => change(m.id, m.name, { title: e.target.value })} aria-label={`Title for ${m.name}`}>
                      <option value="">No title</option>
                      {parish.chat.titles.map((t) => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </td>
                  <td>
                    <span className="tenure" aria-hidden="true">{now.icon}</span>{' '}
                    <select value={m.badgeYear || ''} onChange={(e) => change(m.id, m.name, { badgeYear: e.target.value ? Number(e.target.value) : null })} aria-label={`Badge for ${m.name}`}>
                      <option value="">Automatic: {auto.icon} {auto.name}</option>
                      {years.map((y) => { const b = badge(y); return <option key={y} value={y}>Year {y}: {b.icon} {b.name}</option>; })}
                    </select>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {note && <p className="notice" role="status">{note}</p>}
    </section>
  );
}

const clone = (x) => JSON.parse(JSON.stringify(x));
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

// The parish office's page: change announcements, service times, clergy and contact details
// without touching any code. On a real site only parish office accounts can open it.
export default function Admin() {
  const me = useSignedIn(); // the parish office is open to the clergy only
  const [s, setS] = useState(() => clone(parish));
  const [saved, setSaved] = useState(false);
  const [problems, setProblems] = useState([]);
  const [readTerms, setReadTerms] = useState(false); // the terms, in the same window members see
  // Which section is open: #/admin/inbox opens the inbox, and so on.
  const [tab, setTab] = useState(() => (typeof window === 'undefined' ? '' : window.location.hash.split('/')[2]) || 'home');
  const pick = (id: string) => { setTab(id); try { history.replaceState(null, '', `#/admin/${id}`); } catch { /* still changes */ } window.scrollTo(0, 0); };
  useEffect(() => {
    const follow = () => { if (window.location.hash.startsWith('#/admin')) setTab(window.location.hash.split('/')[2] || 'home'); };
    window.addEventListener('hashchange', follow);
    return () => window.removeEventListener('hashchange', follow);
  }, []);
  const [inbox, setInbox] = useState(() => (typeof window === 'undefined' ? [] : loadInbox()));
  useEffect(() => onInboxChange(() => setInbox(loadInbox())), []);
  const inboxCount = inbox.filter((i) => !i.done && i.kind !== 'concern').length
    + (typeof window === 'undefined' ? 0 : loadAccounts().filter((a) => !a.approved && !a.parentId && !a.deactivated && a.home === me?.home).length);
  const set = (path, value) => {
    const next = clone(s);
    let o = next;
    path.slice(0, -1).forEach((k) => { o = o[k]; });
    o[path[path.length - 1]] = value;
    setS(next);
    setSaved(false);
  };

  const check = () => {
    const p = [];
    if (!s.name.trim()) p.push('The parish needs a name.');
    s.schedule.forEach((x, i) => {
      if (!x.name.trim()) p.push(`Service ${i + 1} needs a name.`);
      if (!TIME.test(x.time)) p.push(`Service ${i + 1}: the time must look like 09:30 or 17:00.`);
    });
    if (s.features.youth && !s.safeguarding.email.trim()) p.push(`Add a safeguarding contact before opening ${s.chat.youth.name}.`);
    if (s.youtubeChannelId && !/^UC[\w-]{22}$/.test(s.youtubeChannelId)) p.push('The YouTube channel ID starts with UC and is 24 characters long.');
    return p;
  };

  const save = () => {
    const p = check();
    setProblems(p);
    if (p.length) return;
    saveSettings(s);
    setSaved(true);
  };


  const list = (key, blank) => ({
    add: () => set([key], [...s[key], clone(blank)]),
    remove: (i) => set([key], s[key].filter((_, j) => j !== i)),
  });
  const services = list('schedule', { day: 0, time: '10:00', name: '', minutes: 60 });
  const notes = list('announcements', '');
  const clergy = list('clergy', { name: '', role: '' });
  const events = list('events', { date: '', time: '', title: '', where: '' });
  const away = list('clergyCalendar', { who: '', from: '', to: '', kind: 'Time off', note: '' });

  if (!me || me.role !== 'clergy') {
    return (
      <>
        <PageHead title="Parish office" lead="Where the clergy keep the parish website up to date." symbol="door" />
        <section className="card">
          <h2>For the clergy</h2>
          <p>The parish office is open to the clergy. Sign in with a clergy account to update announcements, events and service times, approve new members, and see prayer requests and safety alerts.</p>
          <a className="btn gold" href="#/account">Sign in</a>
          <p className="small">To try it, sign in as <strong>Fr. Sample Priest</strong> (username <strong>frsample</strong>, password <strong>demo</strong>).</p>
        </section>
      </>
    );
  }

  return (
    <>
      <Shell title="Parish office" lead={`Welcome, ${me.name}. Keep the website up to date, see what has come in, and look after the members.`} symbol="door"
        items={[
          { id: 'home', label: 'Dashboard', icon: 'home' },
          { id: 'inbox', label: 'Inbox', icon: 'inbox', count: inboxCount },
          { id: 'news', label: 'Announcements & events', icon: 'megaphone' },
          { id: 'services', label: 'Services & calendar', icon: 'calendar' },
          { id: 'people', label: 'People', icon: 'people' },
          { id: 'settings', label: 'Settings', icon: 'gear' },
          { id: 'account', label: 'My account', icon: 'user', href: '#/account/profile' },
        ]}
        active={tab} onPick={pick} date>
        <>
          {tab === 'home' && <OfficeDashboard me={me} go={pick} />}
          {tab === 'inbox' && <Inbox me={me} />}
          {tab === 'news' && (
            <>
      <section className="card">
        <h2>Announcements</h2>
        {s.announcements.map((a, i) => (
          <div key={i} className="row">
            <input value={a} onChange={(e) => set(['announcements', i], e.target.value)} placeholder="New announcement" aria-label={`Announcement ${i + 1}`} />
            <button type="button" className="btn outline-dark" onClick={() => notes.remove(i)}>Remove</button>
          </div>
        ))}
        <button type="button" className="btn gold" onClick={notes.add}>Add an announcement</button>
      </section>
      <section className="card">
        <h2>Events</h2>
        <p className="small">Feast-day meals, retreats, classes and work days. They show on the home page, and Leaf reminds the chat a few days before.</p>
        {(s.events || []).map((ev, i) => (
          <div key={i} className="row event-row">
            <input type="date" value={ev.date} onChange={(e) => set(['events', i, 'date'], e.target.value)} aria-label="Date" />
            <input type="time" value={ev.time || ''} onChange={(e) => set(['events', i, 'time'], e.target.value)} aria-label="Time" />
            <input value={ev.title} onChange={(e) => set(['events', i, 'title'], e.target.value)} placeholder="What" aria-label="Event" />
            <input value={ev.where || ''} onChange={(e) => set(['events', i, 'where'], e.target.value)} placeholder="Where" aria-label="Where" />
            <button type="button" className="btn outline-dark" onClick={() => events.remove(i)}>Remove</button>
          </div>
        ))}
        <button type="button" className="btn gold" onClick={events.add}>Add an event</button>
      </section>
            </>
          )}
          {tab === 'services' && (
            <>
      <section className="card">
        <h2>Weekly services</h2>
        {s.schedule.map((x, i) => (
          <div key={i} className="row service-row">
            <select value={x.day} onChange={(e) => set(['schedule', i, 'day'], Number(e.target.value))} aria-label="Day">
              {[0, 1, 2, 3, 4, 5, 6].map((d) => <option key={d} value={d}>{dayName(d)}</option>)}
            </select>
            <input type="time" value={x.time} onChange={(e) => set(['schedule', i, 'time'], e.target.value)} aria-label="Time" />
            <input value={x.name} onChange={(e) => set(['schedule', i, 'name'], e.target.value)} placeholder="Divine Liturgy" aria-label="Service" />
            <input type="number" min="15" max="300" step="15" value={x.minutes || 60} onChange={(e) => set(['schedule', i, 'minutes'], Number(e.target.value))} aria-label="Minutes" title="How long, in minutes" />
            <label className="check"><input type="checkbox" checked={!!x.streamed} onChange={(e) => set(['schedule', i, 'streamed'], e.target.checked)} /> <span>Streamed</span></label>
            <button type="button" className="btn outline-dark" onClick={() => services.remove(i)}>Remove</button>
          </div>
        ))}
        <button type="button" className="btn gold" onClick={services.add}>Add a service</button>
        <label className="field">Calendar
          <select value={s.calendar} onChange={(e) => set(['calendar'], e.target.value)}>
            <option value="new">Revised Julian calendar</option>
            <option value="old">Julian calendar</option>
          </select>
        </label>
        <fieldset className="field langs">
          <legend>Languages of the services</legend>
          {languages.worship.map((l) => (
            <label key={l} className="check">
              <input type="checkbox" checked={(s.languages || []).includes(l)}
                onChange={(e) => set(['languages'], e.target.checked ? [...(s.languages || []), l] : (s.languages || []).filter((x) => x !== l))} /> {l}
            </label>
          ))}
        </fieldset>
      </section>
      <section className="card">
        <h2>Clergy calendar</h2>
        <p className="small">Time off, sick days, travel and holidays. Leaf reminds the clergy when they sign in, so the parish can plan who serves.</p>
        {(s.clergyCalendar || []).map((a, i) => (
          <div key={i} className="row event-row">
            <input value={a.who} onChange={(e) => set(['clergyCalendar', i, 'who'], e.target.value)} placeholder="Who" aria-label="Who" />
            <select value={a.kind} onChange={(e) => set(['clergyCalendar', i, 'kind'], e.target.value)} aria-label="Kind">
              {['Time off', 'Sick day', 'Holiday', 'Travel', 'Retreat'].map((k) => <option key={k}>{k}</option>)}
            </select>
            <input type="date" value={a.from} onChange={(e) => set(['clergyCalendar', i, 'from'], e.target.value)} aria-label="From" />
            <input type="date" value={a.to} onChange={(e) => set(['clergyCalendar', i, 'to'], e.target.value)} aria-label="To" />
            <input value={a.note || ''} onChange={(e) => set(['clergyCalendar', i, 'note'], e.target.value)} placeholder="Note (who covers?)" aria-label="Note" />
            <button type="button" className="btn outline-dark" onClick={() => away.remove(i)}>Remove</button>
          </div>
        ))}
        <button type="button" className="btn gold" onClick={away.add}>Add time away</button>
      </section>
            </>
          )}
          {tab === 'people' && (
            <>
      <div className="grid-2">
        <section className="card">
          <h2>Clergy</h2>
          {s.clergy.map((c, i) => (
            <div key={i} className="row">
              <input value={c.name} onChange={(e) => set(['clergy', i, 'name'], e.target.value)} placeholder="Fr. Name" aria-label="Name" />
              <input value={c.role} onChange={(e) => set(['clergy', i, 'role'], e.target.value)} placeholder="Rector" aria-label="Role" />
              <button type="button" className="btn outline-dark" onClick={() => clergy.remove(i)}>Remove</button>
            </div>
          ))}
          <button type="button" className="btn gold" onClick={clergy.add}>Add clergy</button>
        </section>
      </div>
      {s.features.members && <MemberTitles />}
            </>
          )}
          {tab === 'settings' && (
            <>
      <div className="grid-2">
        <section className="card">
          <h2>Contact and livestream</h2>
          <div className="stack-form">
            <label>Phone<input value={s.phone} onChange={(e) => set(['phone'], e.target.value)} /></label>
            <label>Email<input type="email" value={s.email} onChange={(e) => set(['email'], e.target.value)} /></label>
            <label>Office hours<input value={s.officeHours} onChange={(e) => set(['officeHours'], e.target.value)} /></label>
            <label>YouTube channel ID (for Watch Live)<input value={s.youtubeChannelId} onChange={(e) => set(['youtubeChannelId'], e.target.value.trim())} placeholder="UC…" /></label>
          </div>
        </section>
      </div>
      {s.features.members && (
        <section className="card">
          <h2>Terms and agreements</h2>
          <p>Every member agrees to the terms and agreements in a window that opens when they make an account, and parents agree to the guardian's agreement for a youth account. A member of the clergy reviews and approves them before the site goes live; new accounts open only after that.</p>
          {s.terms.approvedBy && s.terms.approvedOn
            ? <p className="notice">Version {s.terms.version} approved by {s.terms.approvedBy} on {s.terms.approvedOn}. <button type="button" className="btn outline-dark small-btn" onClick={() => set(['terms'], { ...s.terms, approvedBy: '', approvedOn: '' })}>Withdraw approval</button></p>
            : (
              <p><button type="button" className="btn gold" onClick={() => setReadTerms(true)}>Read and approve the terms</button> <span className="small">as {me.name}</span></p>
            )}
          {s.terms.approvedBy && <p><button type="button" className="btn outline-dark small-btn" onClick={() => setReadTerms(true)}>Read the terms</button></p>}
          {readTerms && <TermsDialog home={me.home} acceptLabel={s.terms.approvedBy ? 'Close' : 'I approve these terms'} note={s.terms.approvedBy ? 'These are the terms members see when they make an account.' : `By approving, you confirm the parish's terms as ${me.name}. New accounts open once you save.`}
            onCancel={() => setReadTerms(false)} onAccept={() => { if (!s.terms.approvedBy) set(['terms'], { ...s.terms, approvedBy: me.name, approvedOn: new Date().toISOString().slice(0, 10) }); setReadTerms(false); }} />}
          <p className="small">Then press Save changes below.</p>
        </section>
      )}
      <section className="card">
        <h2>Music for Leaf</h2>
        <p className="small">When a visitor asks Leaf to "play some music", Leaf plays these recordings of Orthodox chant from YouTube. Nothing plays unless someone asks. Paste a YouTube playlist link or a channel link (the parish choir's own channel is ideal).</p>
        <div className="row">
          <input value={s.music.name} onChange={(e) => set(['music', 'name'], e.target.value)} aria-label="Choir or recording name" placeholder="Choir name" />
          <input value={s.music.youtubeList} onChange={(e) => set(['music', 'youtubeList'], e.target.value)} aria-label="YouTube playlist or channel link" placeholder="YouTube playlist or channel link" />
        </div>
        {s.music.youtubeList && !playlistFrom(s.music.youtubeList) && <p className="notice warn">That doesn't look like a YouTube playlist or channel link.</p>}
      </section>
      <section className="card">
        <h2>Safeguarding contact</h2>
        <p className="small">The independent team that receives safeguarding concerns (/concern in the chat), named by the diocese or network. Needed before {s.chat.youth.name} can open.</p>
        <div className="row">
          <input value={s.safeguarding.name} onChange={(e) => set(['safeguarding', 'name'], e.target.value)} aria-label="Safeguarding team name" placeholder="Team name" />
          <input value={s.safeguarding.email} onChange={(e) => set(['safeguarding', 'email'], e.target.value)} aria-label="Safeguarding email" placeholder="Email" />
          <input value={s.safeguarding.phone} onChange={(e) => set(['safeguarding', 'phone'], e.target.value)} aria-label="Safeguarding phone" placeholder="Phone" />
        </div>
      </section>
      <section className="card">
        <h2>Features</h2>
        <label className="check"><input type="checkbox" checked={s.features.members} onChange={(e) => set(['features', 'members'], e.target.checked)} /> <span>Members area and chat</span></label>
        <label className="check"><input type="checkbox" checked={Boolean(s.features.youth)} onChange={(e) => set(['features', 'youth'], e.target.checked)} /> <span>{s.chat.youth.name} youth chat (ages {s.chat.youth.minAge} to {s.chat.youth.maxAge}). <strong>The clergy can turn it off at any time</strong>, for example while a concern is looked into; youth accounts are kept and the room comes back when it is turned on again.</span></label>
        <label className="check"><input type="checkbox" checked={s.features.tickets} onChange={(e) => set(['features', 'tickets'], e.target.checked)} /> <span>Leaf takes problem reports and update requests</span></label>
      </section>
            </>
          )}
          {tab !== 'home' && tab !== 'inbox' && (
            <>
              {problems.length > 0 && <ul className="notice warn">{problems.map((p) => <li key={p}>{p}</li>)}</ul>}
              {saved && <p className="notice">Saved. The changes now show across the site. <a className="link" href="#/">See the home page</a></p>}
              <p className="admin-actions">
                <button type="button" className="btn gold" onClick={save}>Save changes</button>
                <button type="button" className="btn outline-dark" onClick={() => { resetSettings(); setS(clone(original)); setSaved(false); }}>Undo all my changes</button>
              </p>
            </>
          )}
        </>
      </Shell>
    </>
  );
}
