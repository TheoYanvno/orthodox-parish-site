import icons from '../data/icons.json';
import { useEffect, useState } from 'react';
import parish, { original, saveSettings, resetSettings } from '../lib/settings';
import PageHead from './PageHead';
import languages from '../data/languages.json';
import { dayName } from '../lib/church';
import { SAMPLE, loadAccounts, useSignedIn } from './Members';
import OfficePeople from './OfficePeople';
import { canOpen, hasOffice, isClergy, isTop, officeHome, roleOf } from '../lib/permissions';
import { loadActivity, logActivity, onActivity } from '../lib/activity';
import { noticeShowing, parishToday } from '../lib/notice';
import Shell from './Shell';
import Icon from '../Icons';
import OfficeDashboard from './OfficeDashboard';
import ClergyCalendar from './ClergyCalendar';
import OfficeLeaf from './OfficeLeaf';
import OfficeArchive from './OfficeArchive';
import OfficeSafeguarding from './OfficeSafeguarding';
import { mayOpenArchive, mayReplaceSafeguarding, openConcerns } from '../lib/safeguarding';
import { loadInbox, onInboxChange } from '../lib/inbox';
import Inbox from './OfficeInbox';
import { TermsDialog } from './Terms';
import { playlistFrom } from '../MusicPlayer';
import { badge, loadMemberChanges, memberFor, saveMemberChanges, tenureBadge, withChanges, type MemberChange } from '../lib/membership';

// Titles and membership badges, set by the parish office. Saved as soon as they change.

const clone = (x) => JSON.parse(JSON.stringify(x));

// An urgent notice (a cancelled service, closed for weather) shows at the top of every page until its date.
// It goes up the moment it's posted, without waiting for Save changes, and comes down the same way.
function UrgentNotice({ s, set, me }) {
  const [text, setText] = useState(s.notice?.text || '');
  const [until, setUntil] = useState(s.notice?.until || parishToday());
  const live = parish as any;
  const post = (notice) => {
    saveSettings({ ...clone(live), notice }); // only the notice changes; other edits still wait for Save changes
    set(['notice'], notice);
    logActivity(me.name, notice.text ? `Posted an urgent notice: "${notice.text}"` : 'Took down the urgent notice', 'notice');
  };
  const up = noticeShowing(live.notice);
  return (
    <section className={`card urgent-card ${up ? 'on' : ''}`}>
      <h2><Icon name="bell" size={22} /> Urgent notice</h2>
      <p className="small">For a cancelled service, a change of time, or the church closed for weather. It shows in a red bar at the top of every page until the end of the day you choose, and Leaf mentions it when asked.</p>
      {up && <p className="notice warn" role="status">Showing now: "{live.notice.text}"{live.notice.until ? ` until ${live.notice.until}` : ''}.</p>}
      <div className="stack-form">
        <label>Notice<input value={text} onChange={(e) => setText(e.target.value)} placeholder="Vespers is cancelled tonight because of the storm. Liturgy tomorrow as usual." maxLength={200} /></label>
        <label>Show until the end of<input type="date" value={until} onChange={(e) => setUntil(e.target.value)} /></label>
      </div>
      <div className="admin-actions">
        <button type="button" className="btn wine" disabled={!text.trim()} onClick={() => post({ text: text.trim(), until })}>{up ? 'Update the notice' : 'Post it now'}</button>
        {up && <button type="button" className="btn outline-dark" onClick={() => { post({ text: '', until: '' }); setText(''); }}>Take it down</button>}
      </div>
    </section>
  );
}

// The activity log: who changed what in the parish office, newest first (for the rector and the bishop).
function ActivityLog() {
  const [list, setList] = useState(loadActivity);
  useEffect(() => onActivity(() => setList(loadActivity())), []);
  const [kind, setKind] = useState('');
  const shown = list.filter((a) => !kind || a.kind === kind);
  const label = { people: 'People and roles', approval: 'Approvals', settings: 'Settings saved', notice: 'Urgent notices', update: 'Update requests', archive: 'Chat archive openings' };
  return (
    <section className="card">
      <h2><Icon name="activity" size={22} /> Activity log</h2>
      <p className="small">Every change to someone's role, approval or account, every approval, every settings save and every urgent notice, with who made it and when. On the live site this record is kept on the server, where no one can change or delete it.</p>
      <label className="filter-line">Show <select value={kind} onChange={(e) => setKind(e.target.value)}><option value="">Everything</option>{Object.entries(label).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      {shown.length === 0 ? <p className="small">Nothing yet.</p> : (
        <ul className="activity log">
          {shown.map((a, i) => <li key={i}><Icon name={{ people: 'people', approval: 'check', settings: 'gear', notice: 'bell', update: 'edit', archive: 'shield' }[a.kind] || 'activity'} size={18} /><span><strong>{a.who}</strong> · {a.what}</span><time>{new Date(a.at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</time></li>)}
        </ul>
      )}
    </section>
  );
}

// The safeguarding person: someone independent of the clergy (and of the children's parents) who receives
// confidential concerns (/concern in the chat). The diocese may name them; otherwise the clergy appoint one here,
// either a member of the parish or someone from outside it.
function Safeguarding({ s, set, me }) {
  const g = s.safeguarding;
  const candidates = [...SAMPLE, ...loadAccounts()].filter((p) => p.approved && !p.deactivated && !p.parentId && !isClergy(p) && p.home === me.home);
  const [pickId, setPickId] = useState('');
  const [outside, setOutside] = useState({ name: '', email: '', phone: '' });
  const chosen = candidates.find((p) => p.id === pickId);
  const appoint = (person) => {
    set(['safeguarding'], { ...g, ...person, appointedBy: me.name, appointedOn: new Date().toISOString().slice(0, 10), previous: [...(g.previous || []), { person: g.person || g.name, until: new Date().toISOString().slice(0, 10), replacedBy: me.name }] });
    logActivity(me.name, `Appointed ${person.person} as safeguarding person, in place of ${g.person || g.name}`, 'settings');
  };
  // While a concern is open the safeguarding person stays, so no one can move a concern away from them.
  const locked = !mayReplaceSafeguarding(loadInbox() as any);
  const isParent = chosen && [...SAMPLE, ...loadAccounts()].some((c) => c.parentId === chosen.id);
  return (
    <section className="card safeguarding-card">
      <h2><Icon name="shield" size={22} /> Safeguarding person</h2>
      <p className="small">The person who receives confidential concerns (/concern in the chat) and is told about anything that puts a young person at risk. They should be independent of the clergy, trained under the diocese's safe-environment policy, and not a parent of a {s.chat.youth.name} member. {s.chat.youth.name} can only be open while someone is named.</p>
      <div className="appointed">
        <strong>{g.person || g.name}</strong>{g.person && g.name !== g.person && <span className="small"> · {g.name}</span>}
        <span className="small">{[g.email, g.phone].filter(Boolean).join(' · ')}</span>
        <span className="small">{g.appointedBy ? `Appointed by ${g.appointedBy} on ${g.appointedOn}` : 'Named in the parish settings'}</span>
      </div>
      {locked ? <p className="notice">🔒 A safeguarding concern is open, so the safeguarding person can't be changed until they close it. If they can't continue, {g.outside?.name || 'the diocese'} can step in.</p> : (
      <details className="drop">
        <summary><Icon name="user" size={18} /> Appoint someone else</summary>
        <div className="appoint-form">
          <label>A member of the parish
            <select value={pickId} onChange={(e) => setPickId(e.target.value)}>
              <option value="">Choose a member…</option>
              {candidates.map((p) => <option key={p.id} value={p.id}>{p.name}{p.role === 'youthLeader' ? ' (youth leader)' : ''}</option>)}
            </select>
          </label>
          {chosen && (
            <>
              {isParent && <p className="notice warn">{chosen.name} is the parent of a {s.chat.youth.name} member. Someone without a child in the room is better, so concerns about that room stay independent.</p>}
              {chosen.role === 'youthLeader' && <p className="notice warn">{chosen.name} is a youth leader. A concern may be about a youth leader, so someone outside that role is better.</p>}
              <button type="button" className="btn gold" onClick={() => { appoint({ person: chosen.name, name: 'Safeguarding lead', email: chosen.email || g.email, phone: g.phone, memberId: chosen.id }); setPickId(''); }}>Appoint {chosen.name}</button>
            </>
          )}
          <p className="small">Or someone from outside the parish, such as the diocese's safeguarding officer:</p>
          <div className="row">
            <input value={outside.name} onChange={(e) => setOutside({ ...outside, name: e.target.value })} placeholder="Name" aria-label="Name" />
            <input type="email" value={outside.email} onChange={(e) => setOutside({ ...outside, email: e.target.value })} placeholder="Email" aria-label="Email" />
            <input value={outside.phone} onChange={(e) => setOutside({ ...outside, phone: e.target.value })} placeholder="Phone" aria-label="Phone" />
          </div>
          <button type="button" className="btn outline-dark" disabled={!outside.name.trim() || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(outside.email)}
            onClick={() => { appoint({ person: outside.name.trim(), name: outside.name.trim(), email: outside.email.trim(), phone: outside.phone.trim(), memberId: '' }); setOutside({ name: '', email: '', phone: '' }); }}>Appoint {outside.name.trim() || 'them'}</button>
        </div>
      </details>)}
      {g.outside?.name && <p className="small">Outside safeguarding contact: <strong>{g.outside.name}</strong>{g.outside.email ? ` (${g.outside.email})` : ''}. Concerns from {s.chat.youth.name}, and any that name a member of the clergy, are copied to them.</p>}
      <p className="small">Then press Save changes below. Members see who it is under "How the chat is kept safe".</p>
    </section>
  );
}
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

// The parish office's page: change announcements, service times, clergy and contact details
// without touching any code. On a real site only parish office accounts can open it.
export default function Admin() {
  // The parish office follows the parish's order: each person sees only their parts of it (src/data/roles.json).
  // The bishop works on the parish whose website this is.
  const signedIn = useSignedIn();
  const me = signedIn && { ...signedIn, home: officeHome(signedIn, (original as any).shortName) };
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
  const inboxCount = !canOpen(me, 'inbox') ? 0 : inbox.filter((i) => !i.done && i.kind !== 'concern').length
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
    // Record what was saved, by section, for the activity log.
    const names = { announcements: 'announcements', events: 'events', schedule: 'services', clergyCalendar: 'the clergy calendar', languages: 'languages', clergy: 'the clergy list',
      leaf: 'Leaf and prayers', safeguarding: 'the safeguarding person', terms: 'the terms', features: 'features', music: 'music', phone: 'contact details', email: 'contact details',
      officeHours: 'contact details', youtubeChannelId: 'the livestream' };
    const changed = [...new Set(Object.keys(s).filter((k) => JSON.stringify(s[k]) !== JSON.stringify((parish as any)[k])).map((k) => names[k] || k))];
    saveSettings(s);
    if (changed.length) logActivity(me.name, `Saved changes to ${changed.join(', ')}`, 'settings');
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

  // The safeguarding person opens the chat archive even without another part of the parish office.
  const safeguarding = Boolean(me) && Boolean((s.safeguarding as any)?.memberId) && (s.safeguarding as any).memberId === me.id;
  // The safeguarding page is the safeguarding person's alone. Anyone named in an open concern can't open the archive.
  const allowed = (id: string) => id === 'safeguarding' ? safeguarding
    : id === 'archive' ? mayOpenArchive(me, canOpen(me, id) || safeguarding, loadInbox() as any)
    : canOpen(me, id);
  if (!me || !(hasOffice(me) || safeguarding)) {
    return (
      <>
        <PageHead title="Parish office" lead="Where the clergy and parish leaders keep the parish website up to date." symbol="door" />
        <section className="card">
          <h2>For the clergy and parish leaders</h2>
          <p>The parish office follows the parish's order. The rector has all of it; an assistant priest, the deacon, readers, the parish council and ministry leaders each have the parts that are theirs. {me ? `As ${roleOf(me).name.toLowerCase()}, you don't have a part of it.` : ''}</p>
          <a className="btn gold" href="#/account">Sign in</a>
          {__DEMO__ && <p className="small">To try it, sign in as <strong>Fr. Sample Priest</strong> (username <strong>frsample</strong>, password <strong>demo</strong>), or any of the sample accounts on the sign-in page.</p>}
        </section>
      </>
    );
  }
  // A section this person can't open (an old link, say) shows the dashboard instead.
  const shownTab = allowed(tab) ? tab : canOpen(me, 'home') ? 'home' : safeguarding ? 'safeguarding' : 'archive';

  return (
    <>
      <Shell title="Parish office" lead={`Welcome, ${me.name}. Keep the website up to date, see what has come in, and look after the members.`} symbol="door"
        items={[
          { id: 'home', label: 'Dashboard', icon: 'home' },
          { id: 'inbox', label: 'Inbox', icon: 'inbox', count: inboxCount },
          { id: 'news', label: 'Announcements & events', icon: 'megaphone' },
          { id: 'services', label: 'Services & calendar', icon: 'calendar' },
          { id: 'people', label: 'People & roles', icon: 'people' },
          { id: 'leaf', label: 'Leaf and prayers', icon: 'sprout' },
          { id: 'settings', label: 'Settings', icon: 'gear' },
          { id: 'activity', label: 'Activity log', icon: 'activity' },
          { id: 'safeguarding', label: 'Safeguarding', icon: 'shield' },
          { id: 'archive', label: 'Chat archive', icon: 'book' },
        ].filter((it) => allowed(it.id)).concat([
          { id: 'account', label: 'My account', icon: 'user', href: '#/account/profile' },
        ] as any)}
        active={shownTab} onPick={pick} date>
        <>
          {shownTab === 'home' && <OfficeDashboard me={me} go={pick} />}
          {shownTab === 'inbox' && <Inbox me={me} />}
          {shownTab === 'activity' && <ActivityLog />}
          {shownTab === 'archive' && <OfficeArchive me={me} />}
          {shownTab === 'safeguarding' && <OfficeSafeguarding s={s} me={me} />}
          {shownTab === 'leaf' && <OfficeLeaf s={s} set={set} me={me} />}
          {shownTab === 'news' && (
            <>
      <UrgentNotice s={s} set={set} me={me} />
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
          {shownTab === 'services' && (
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
        <ClergyCalendar entries={s.clergyCalendar || []} clergy={s.clergy} events={s.events || []} full={isTop(me)} onChange={(next) => set(['clergyCalendar'], next)} />
      </section>
            </>
          )}
          {shownTab === 'people' && (
            <>
      {s.features.members && <OfficePeople me={me} home={me.home} />}
      {isTop(me) && <div className="grid-2">
        <section className="card">
          <h2>Clergy listed on the About page</h2>
          {s.clergy.map((c, i) => (
            <div key={i} className="row">
              <input value={c.name} onChange={(e) => set(['clergy', i, 'name'], e.target.value)} placeholder="Fr. Name" aria-label="Name" />
              <input value={c.role} onChange={(e) => set(['clergy', i, 'role'], e.target.value)} placeholder="Rector" aria-label="Role" />
              <button type="button" className="btn outline-dark" onClick={() => clergy.remove(i)}>Remove</button>
              <textarea rows={3} value={c.bio || ''} onChange={(e) => set(['clergy', i, 'bio'], e.target.value)} placeholder="A short introduction for newcomers (optional)" aria-label={`About ${c.name || 'this person'}`} style={{ flexBasis: '100%' }} />
            </div>
          ))}
          <button type="button" className="btn gold" onClick={clergy.add}>Add clergy</button>
        </section>
        <section className="card">
          <h2>Head deacon</h2>
          <p className="small">The bishop, the rector and the head deacon can write privately to the head clergy of other parishes (Chat → Letters between parishes). Choose which deacon, if any, shares those letters.</p>
          <select value={s.headDeacon || ''} disabled={!isTop(me)} onChange={(e) => set(['headDeacon'], e.target.value)} aria-label="Head deacon">
            <option value="">No head deacon</option>
            {[...SAMPLE, ...loadAccounts()].filter((p) => p.approved && !p.deactivated && roleOf(p).id === 'deacon' && p.home === me.home).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          {!isTop(me) && <p className="small">Only the rector or the bishop can change this.</p>}
        </section>
        <section className="card">
          <h2>About page: our story</h2>
          <p className="small">What newcomers read under About → Our Parish. Leave a box empty to leave it off the page.</p>
          <label>Year founded<input value={s.about?.founded || ''} onChange={(e) => set(['about'], { ...(s.about || {}), founded: e.target.value })} /></label>
          <label>Our story (a blank line starts a new paragraph)<textarea rows={6} value={(s.about?.story || []).join('\n\n')} onChange={(e) => set(['about'], { ...(s.about || {}), story: e.target.value.split(/\n\s*\n/) })} /></label>
          <label>Parish life today (one per line)<textarea rows={4} value={(s.about?.today || []).join('\n')} onChange={(e) => set(['about'], { ...(s.about || {}), today: e.target.value.split('\n') })} /></label>
          <label>Patron saint<input value={s.about?.patron?.name || ''} onChange={(e) => set(['about'], { ...(s.about || {}), patron: { ...(s.about?.patron || {}), name: e.target.value } })} /></label>
          <label>Patron's icon (shown on the About page, on the patronal feast, and to other parishes in Letters)
            <select value={s.about?.patron?.icon || ''} onChange={(e) => set(['about'], { ...(s.about || {}), patron: { ...(s.about?.patron || {}), icon: e.target.value } })}>
              <option value="">No icon</option>
              {Object.entries(icons as Record<string, any>).map(([id, ic]) => <option key={id} value={id}>{ic.name}</option>)}
            </select>
          </label>
          <label>Patron's feast (month-day, e.g. 12-12)<input value={s.about?.patron?.feast || ''} onChange={(e) => set(['about'], { ...(s.about || {}), patron: { ...(s.about?.patron || {}), feast: e.target.value } })} /></label>
          <label>The patron's life, in a few sentences<textarea rows={4} value={s.about?.patron?.life || ''} onChange={(e) => set(['about'], { ...(s.about || {}), patron: { ...(s.about?.patron || {}), life: e.target.value } })} /></label>
          <label>Classes for newcomers and inquirers<textarea rows={2} value={s.about?.inquirers || ''} onChange={(e) => set(['about'], { ...(s.about || {}), inquirers: e.target.value })} /></label>
        </section>
      </div>}
      {isTop(me) && <Safeguarding s={s} set={set} me={me} />}
            </>
          )}
          {shownTab === 'settings' && (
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
