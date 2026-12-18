import { useEffect, useRef, useState } from 'react';
import parish from '../data/parish.json';
import Shell from './Shell';
import Icon from '../Icons';
import { access, ageOn } from '../lib/access';
import { alertRecipients, checkMessage } from '../lib/moderation';
import { askLeaf } from '../lib/leaf';
import { savedLanguage } from '../lib/language';
import { dailyPost, intercessionFor, reminders } from '../lib/daily';
import { badgesEarned, memberFor, membershipYear, badge, tenureBadge, loadMemberChanges, withChanges } from '../lib/membership';
import { formatDate, formatTime, nextService, saintOfTheWeek } from '../lib/church';
import { hasOffice, isClergy, isSafeguardingPerson, roleOf } from '../lib/permissions';
import { checkChild } from '../lib/accounts';
import { supportResponse } from '../lib/support';
import Captcha from '../Captcha';
import { TermsDialog, termsApproved } from './Terms';
import { classify, scriptureAnswer } from '../lib/scripture';
import { addToInbox, loadInbox, onInboxChange, updateInbox } from '../lib/inbox';
import { archiveDays, keepDays } from '../lib/retention';
import { archiveOld } from '../lib/archive';
import { logActivity } from '../lib/activity';
import { SAMPLE_PASSWORD, hashPassword, onSessionChange, sessionId, setSession } from '../lib/session';
import { LeafAvatar, LeafText } from '../Leaf';
import { asSeenHere, joinCheck } from '../lib/transfer';
import { call, live, setToken } from '../lib/api';
import { meFlags, pull } from '../lib/sync';
import AccountOverview from './AccountOverview';
import Letters from './Letters';
import { loadMail, mayWriteLetters, unreadTotal } from '../lib/letters';

const d = (iso) => { const [y, m, dd] = iso.split('-').map(Number); return new Date(y, m - 1, dd); };
const thisYear = new Date().getFullYear();
const born = (age) => new Date(thisYear - age, 0, 1); // January 1, so the age is the same all year

// Every parish has its own, independent website: its own accounts and its own chat. Parishes share only the
// template and the server; members of one parish never see or talk to another parish's members here.
export const SITES = [parish.shortName];
const OTHER_PARISH = 'St. Sample Mission'; // another parish using the same template (demo only)

// Sample accounts for every level of the parish's order, so the demo shows what each person sees and can change.
// Password for all of them: "demo". Only the demo site has them: a real parish's build leaves them out (__DEMO__).
export const SAMPLE = !__DEMO__ ? [] : [
  { id: 'bishop', username: 'bishop', role: 'bishop', name: 'Bishop Sample', title: 'Bishop', avatar: 'tree-2', home: 'Sample Diocese', birthdate: born(63), approved: true, since: d('2018-01-15'), posts: [] },
  { id: 'priest', username: 'frsample', role: 'rector', name: 'Fr. Sample Priest', title: 'Priest', avatar: 'tree-5', home: SITES[0], birthdate: born(52), approved: true, since: d('2018-01-15'),
    posts: ['2018-03-01', '2019-03-01', '2020-03-01', '2021-03-01', '2022-03-01', '2023-03-01', '2024-03-01', '2025-03-01'].map(d) },
  { id: 'frassist', username: 'frassist', role: 'priest', name: 'Fr. Sample Assistant', title: 'Priest', avatar: 'tree-4', home: SITES[0], birthdate: born(38), approved: true, since: d('2023-09-01'),
    posts: ['2023-10-01', '2024-10-01', '2025-10-01'].map(d) },
  { id: 'deacon', username: 'deacon', role: 'deacon', name: 'Dn. Sample Deacon', title: 'Deacon', avatar: 'tree-3', home: SITES[0], birthdate: born(45), approved: true, since: d('2020-04-19'),
    posts: ['2020-05-01', '2021-05-01', '2022-05-01', '2023-05-01', '2024-05-01', '2025-05-01'].map(d) },
  { id: 'reader', username: 'reader', role: 'reader', name: 'Reader Stephen', title: 'Reader', avatar: 'tree-1', home: SITES[0], birthdate: born(29), approved: true, since: d('2021-12-27'),
    posts: ['2022-01-09', '2023-01-08', '2024-01-07', '2025-01-12'].map(d) },
  { id: 'helen', username: 'helen', role: 'council', name: 'Helen', title: 'Parish council', avatar: 'tree-5', home: SITES[0], birthdate: born(57), approved: true, since: d('2018-06-03'),
    posts: ['2018-07-01', '2019-07-01', '2020-07-01', '2021-07-01', '2022-07-01', '2023-07-01', '2024-07-01', '2025-07-01'].map(d) },
  { id: 'peter', username: 'peter', role: 'youthLeader', name: 'Peter', avatar: 'tree-2', title: 'Youth leader', home: SITES[0], birthdate: born(41), approved: true, youthLeader: true, since: d('2019-06-20'),
    posts: ['2019-08-01', '2020-09-12', '2021-07-04', '2022-08-21', '2023-05-14', '2024-10-27', '2025-11-30'].map(d) },
  { id: 'maria', username: 'maria', role: 'member', name: 'Maria', avatar: 'tree-3', home: SITES[0], birthdate: born(34), approved: true, since: d('2022-09-14'),
    posts: ['2022-10-02', '2023-11-19', '2024-12-01', '2025-10-05'].map(d) },
  { id: 'theodora', username: 'theodora', role: 'youth', name: 'Theodora', avatar: 'tree-1', home: SITES[0], birthdate: born(15), approved: true, parentId: 'maria', parentConsent: true, since: d('2025-09-07'),
    posts: ['2025-10-12'].map(d) },
  // A member of another parish, to show signing in on this parish's website and asking to join it (with her son).
  { id: 'nina', username: 'nina', role: 'member', name: 'Nina', avatar: 'tree-4', home: OTHER_PARISH, birthdate: born(39), approved: true, since: d('2019-03-10'),
    posts: ['2019-04-01', '2021-04-01', '2023-04-01', '2025-04-01'].map(d) },
  { id: 'luke', username: 'luke', role: 'youth', name: 'Luke', avatar: 'tree-2', home: OTHER_PARISH, birthdate: born(14), approved: true, parentId: 'nina', parentConsent: true, since: d('2025-06-01'), posts: [] },
];
/** The name of a person's role in the parish ("Rector", "Deacon", "Member"). */
export const roleName = (p) => roleOf(p).name;

// Other members of this parish who appear in the chat (they can't be signed in as).
export const OTHERS = !__DEMO__ ? {} : {
  john: { id: 'john', name: 'John', avatar: 'tree-5', home: SITES[0], since: d('2021-01-10'), posts: ['2021-02-01', '2022-03-01', '2023-03-01', '2024-03-01', '2025-03-01'].map(d) },
  anna: { id: 'anna', name: 'Anna', avatar: 'tree-1', home: SITES[0], since: d('2024-05-05'), posts: ['2024-06-01', '2025-06-01'].map(d) },
  nicholas: { id: 'nicholas', name: 'Nicholas', avatar: 'tree-4', home: SITES[0], since: d('2025-02-01'), posts: ['2025-03-09'].map(d) },
};

// Profile pictures members can choose from.
const AVATARS = [
  ['tree-1', 'Olive tree at sunrise'], ['tree-2', 'Golden tree with the cross'], ['tree-3', 'Olive tree over the Gospel'],
  ['tree-4', 'Tree of the cross'], ['tree-5', 'Olive tree with a tent and church'],
];
function Avatar({ id, size = 40 }: { id: string; size?: number }) {
  return <img className="avatar" src={`img/avatars/${id || 'tree-1'}.webp`} alt="" width={size} height={size} />;
}

const STORE = 'parish-demo-accounts';
export const loadAccounts = () => {
  try {
    return JSON.parse(localStorage.getItem(STORE) || '[]').map((a) => ({ ...a, birthdate: new Date(a.birthdate), since: new Date(a.since), posts: a.posts.map((p) => new Date(p)) }));
  } catch { return []; }
};
// Changes to the sample accounts made while trying the site (posts, a paused youth account).
const SAMPLE_STATE = 'parish-demo-sample-state';
export const loadSampleState = () => {
  try {
    const raw = JSON.parse(localStorage.getItem(SAMPLE_STATE) || '{}');
    for (const v of Object.values(raw) as any[]) if (v.posts) v.posts = v.posts.map((p) => new Date(p));
    return raw;
  } catch { return {}; }
};
const saveSampleState = (state) => { try { localStorage.setItem(SAMPLE_STATE, JSON.stringify(state)); } catch { /* private window */ } };
export const saveAccounts = (list) => {
  if (live) sendAccountChanges(loadAccounts(), list);
  try { localStorage.setItem(STORE, JSON.stringify(list)); } catch { /* private window: the demo still works */ }
};
// The real site: approvals, and a parent pausing or closing their child's account, go to the server.
function sendAccountChanges(before: any[], after: any[]) {
  const oops = (e: Error) => window.dispatchEvent(new CustomEvent('parish-error', { detail: e.message }));
  for (const a of after) {
    const b = before.find((x) => x.id === a.id);
    if (!b) continue;
    if (!b.approved && (a.approved || a.deactivated)) call('POST', `/api/approvals/${a.id}`, { approve: Boolean(a.approved) }).then(() => window.dispatchEvent(new Event('parish-pull'))).catch(oops);
    else if (a.parentId && (a.paused !== b.paused || a.deactivated !== b.deactivated)) call('PATCH', `/api/children/${a.id}`, { paused: Boolean(a.paused), deactivated: Boolean(a.deactivated) }).catch(oops);
  }
}

/** A person as they are now: with a new picture they chose, and any change the parish office made (a new role, say). */
export function findPerson(id: string | null) {
  const p = findAccount(id);
  return p && !p.deactivated ? asSeenHere(p, parish.shortName) : null;
}
/** The account itself, whichever parish it belongs to (for moving it between parishes). */
export const allAccounts = () => [...SAMPLE, ...loadAccounts()].map((x) => withChanges({ ...x, ...(loadSampleState()[x.id] || {}) }, loadMemberChanges()));
export const findAccount = (id: string | null) => (id ? allAccounts().find((x) => x.id === id) || null : null);

/** The signed-in person (a sample account or one made on this site), kept up to date as people sign in and out. */
export function useSignedIn() {
  const find = () => findPerson(sessionId());
  const [me, setMe] = useState(find);
  useEffect(() => {
    const again = () => setMe(find());
    window.addEventListener('profile-change', again); // not a sign-in, so Leaf doesn't brief the clergy again
    const off = onSessionChange(again);
    return () => { off(); window.removeEventListener('profile-change', again); };
  }, []);
  return me;
}

const ALL_ROOMS = [
  { id: 'network', name: `${parish.chat.networkName} (${parish.chat.adultMinAge}+)`, who: `Members of ${parish.shortName}, ${parish.chat.adultMinAge} and older. Only this parish's members can read or post here.` },
  { id: 'trunk', name: (parish.chat as any).trunkName || 'The Trunk', who: `The clergy of ${parish.shortName} only: to talk with one another, share announcements and plan the services. No one else can read it.` },
  { id: 'youth', name: `${parish.chat.youth.name} (${parish.chat.youth.minAge}–${parish.chat.youth.maxAge})`, who: `This parish's young people, ${parish.chat.youth.minAge} to ${parish.chat.youth.maxAge}; a parent sets up each account. No one ${parish.chat.adultMinAge} or older can join.` },
];

// Seedlings stays closed until the parish has a safeguarding policy, verified parent consent and screened moderators.
const youthOpen = () => Boolean(parish.features?.youth);
const roomsOpen = () => ALL_ROOMS.filter((r) => (r.id !== 'youth' || youthOpen()) && (r.id !== 'trunk' || trunkOpen()));
// The Trunk, the clergy's own room, is on unless the parish turns it off.
const trunkOpen = () => (parish.features as any)?.trunk !== false;
// Who may use a room: youth leaders and the clergy read Seedlings; the parish's clergy have the Trunk.
const roomAccess = (room: string, p: any) => access(room, { ...p, youthLeader: p.youthLeader || isClergy(p), clergy: isClergy(p) });

const ago = (hours: number) => new Date(Date.now() - hours * 3600e3).toISOString();
const START = () => (!__DEMO__ ? { network: [], youth: [], trunk: [] } : {
  trunk: [
    { by: 'priest', pinned: true, text: 'Nativity schedule: Vigil and Liturgy on December 24 at 11 PM, Vesperal Liturgy for the Eve at 9 AM. Confessions after every service through the 23rd.', at: ago(24 * 6) },
    { by: 'deacon', text: 'I can take the hospital visits on Tuesday. Mrs. Anna asked for Holy Communion at home before the feast.', at: ago(24 * 3) },
    { by: 'frassist', text: "I'll bring her the Gifts on Wednesday after the Akathist. Father, do you want me to serve Saturday's Vespers so you can hear confessions?", at: ago(24 * 2) },
    { by: 'priest', text: 'Yes, thank you. And please remember the Nikolaidis family; the funeral is Monday at 10.', at: ago(24 * 2 - 1) },
    { by: 'priest', pinned: true, text: 'I am away December 29 to January 2. Fr. Example from Holy Apostles serves Sunday Liturgy; the deacon has the house blessings list.', at: ago(20) },
  ],
  network: [
    { by: 'anna', text: 'Thank you all for the prayers for my father. The surgery went well.', at: ago(24 * 9) },
    { by: 'john', text: 'Glory to God! We will keep praying for his recovery.', at: ago(24 * 9 - 1) },
    { by: 'nicholas', text: 'Does anyone have a recommendation for a good book on the Jesus Prayer?', at: ago(24 * 6) },
    { by: 'priest', text: 'Nicholas, "The Way of a Pilgrim" is a gentle place to start. It is on the Recommended reading page.', at: ago(24 * 6 - 2) },
    { by: 'john', text: 'The parish is collecting coats for the shelter through Sunday, if anyone has spares.', at: ago(24 * 4) },
    { by: 'maria', text: 'I have two. I will bring them to Vespers on Saturday.', at: ago(24 * 4 - 3) },
    { by: 'anna', text: 'The choir is learning the Nativity troparion. Everyone is welcome to practice with us on Wednesday.', at: ago(24 * 2) },
    { by: 'maria', text: 'Is anyone driving from Ocoee to Vespers on Saturday?', at: ago(5) },
    { by: 'john', text: "I can bring you. Let's meet in the parish parking lot after Liturgy on Sunday and plan it there.", at: ago(4.8) },
    { by: 'priest', text: 'Thank you, John. Everyone is welcome at the Vespers on Saturday, and there will be confession afterward.', at: ago(4.5) },
    { by: 'bishop', text: 'The blessing of the Lord be upon all of you. I look forward to serving the Liturgy with you this spring.', at: ago(3) },
  ],
  youth: [
    { by: 'anna', text: 'Did everyone finish the reading for the youth group?', at: ago(24 * 5) },
    { by: 'nicholas', text: 'Almost! The part about St. Nicholas and the three daughters was my favorite.', at: ago(24 * 5 - 1) },
    { by: 'nicholas', text: 'Who is going to the youth retreat in February?', at: ago(6) },
    { by: 'anna', text: 'Me! The parish is renting a van.', at: ago(5.5) },
    { by: 'theodora', text: "I'm going too! Can we sing in the choir at the retreat Liturgy?", at: ago(5) },
  ],
});

// The chat as this browser last saw it (the real site keeps it on the server for everyone).
const CHAT = 'parish-demo-chat';
// Messages over a month old are deleted (src/lib/retention.ts); one saved before messages had times gets today's.
const tidy = (chat) => {
  const now = new Date().toISOString();
  const stamp = (list) => list.map((m) => (m.at ? m : { ...m, at: now }));
  // Past 30 days a message leaves the chat for the private archive, kept a year (src/lib/archive.ts).
  return archiveOld({ network: stamp(chat.network), youth: stamp(chat.youth), trunk: stamp(chat.trunk || []) });
};
const loadChat = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(CHAT) || 'null');
    return tidy(saved && saved.network && saved.youth ? { ...saved, trunk: saved.trunk || START().trunk } : START());
  } catch { return tidy(START()); }
};
// When a message was posted: the time today, the weekday this week, the date before that.
const posted = (iso?: string) => {
  if (!iso) return '';
  const d = new Date(iso);
  const days = (Date.now() - d.getTime()) / 86400000;
  if (d.toDateString() === new Date().toDateString()) return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  if (days < 6) return d.toLocaleDateString('en-US', { weekday: 'short', hour: 'numeric', minute: '2-digit' });
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

function Badges({ person, small = false }: { person: any; small?: boolean }) {
  const list = badgesEarned(person.since, person.posts);
  if (!list.length) return small ? null : <p className="small">No badges yet. Share a message in the chat to earn your first.</p>;
  return (
    <span className={`badges ${small ? 'small-badges' : ''}`}>
      {list.map((b) => <span key={b.year} className="badge" title={`Year ${b.year}: ${b.name}. ${b.verse}`}>{b.icon}{!small && <> {b.name}</>}</span>)}
    </span>
  );
}

// The one icon beside a member's name in the chat: how long they have been a member.
function Tenure({ person }: { person: any }) {
  const b = tenureBadge(person.since, new Date(), person.badgeYear);
  const howLong = memberFor(person.since);
  return <span className="tenure" title={`${howLong} · Year ${b.year}: ${b.name}`} aria-label={`${howLong}, ${b.name}`}>{b.icon}</span>;
}

// The guardian dashboard: one card for each youth account a parent or guardian set up.
function GuardianCard({ child, reports, sent, onChange }: { child: any; reports: any[]; sent: number; onChange: (change: any) => void; key?: string }) {
  const [confirm, setConfirm] = useState(false);
  if (child.deactivated) return <div className="guardian-card"><strong>{child.name}</strong> · account closed. Ask the parish office if you want it opened again.</div>;
  const status = !child.approved ? 'waiting for a youth leader to approve' : child.paused ? 'paused by you' : 'active';
  return (
    <div className="guardian-card">
      <p><strong>{child.name}</strong> (age {ageOn(child.birthdate)}) · username <strong>{child.username}</strong> · {status}</p>
      <ul className="list">
        <li><strong>Membership:</strong> {memberFor(child.since)} at {child.home}</li>
        <li><strong>Activity:</strong> {sent} {sent === 1 ? 'message' : 'messages'} in {parish.chat.youth.name} today{child.posts.length ? `; last shared ${formatDate(child.posts[child.posts.length - 1], { month: 'long', day: 'numeric' })}` : ''}</li>
        <li><strong>Reported interactions:</strong> {reports.length ? reports.map((r) => r.category === 'selfHarm' ? 'a message that may need support' : r.category === 'contact' ? 'a blocked attempt to share contact details' : r.category).join('; ') : 'none'}</li>
        <li><strong>Privacy:</strong> {child.name}'s messages are seen only by {parish.chat.youth.name} members and the screened youth leaders, never outside the parish. {child.name} can talk to the safeguarding team in confidence with /concern.</li>
      </ul>
      <div className="admin-actions">
        <button type="button" className="btn outline-dark small-btn" onClick={() => onChange({ paused: !child.paused })}>{child.paused ? 'Let them chat again' : 'Pause chat'}</button>
        {!confirm
          ? <button type="button" className="btn outline-dark small-btn" onClick={() => setConfirm(true)}>Close this account</button>
          : <span className="small">Close {child.name}'s account? <button type="button" className="btn wine small-btn" onClick={() => onChange({ deactivated: true })}>Yes, close it</button> <button type="button" className="btn outline-dark small-btn" onClick={() => setConfirm(false)}>Keep it</button></span>}
        <span className="small">Worried about something? Contact the safeguarding team: {parish.safeguarding.email} · {parish.safeguarding.phone}</span>
      </div>
    </div>
  );
}

// Signing in with a username and password. On the demo site the sample accounts use the password "demo".
function SignIn({ people, onSignIn }: { people: any[]; onSignIn: (id: string) => void }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [code, setCode] = useState<string | null>(null); // two-step sign-in: the code from the authenticator app
  const submit = async (e) => {
    e.preventDefault();
    const name = username.trim().toLowerCase().replace(/^@/, '');
    if (live) { // the real site: the server checks the password and starts a session
      try {
        const r = await call('POST', '/api/login', { username: name, password, ...(code ? { code } : {}) });
        if (r.needCode) { setCode(''); setError(''); return; } // the password was right; now the app's code
        setToken(r.token);
        await pull();
        setError('');
        onSignIn(r.me.id);
      } catch (err: any) { setError(err.message); }
      return;
    }
    const p = people.find((x) => x.username === name && !x.deactivated);
    const ok = p && (SAMPLE.some((s) => s.id === p.id) ? Boolean(SAMPLE_PASSWORD) && password === SAMPLE_PASSWORD : p.passwordHash === await hashPassword(name, password));
    if (!ok) { setError("That username and password don't match. Try again."); return; }
    setError('');
    onSignIn(p.id);
  };
  return (
    <div className="signin">
      <form className="stack-form" onSubmit={submit}>
        <label>Username<input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" required /></label>
        <label>Password<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required /></label>
        {code !== null && <label>The 6-digit code from your authenticator app<input value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" maxLength={7} required autoFocus /></label>}
        {error && <p className="notice warn">{error}</p>}
        <button className="btn gold" type="submit">Sign in</button>
      </form>
      {SAMPLE.length > 0 && <aside className="sample-accounts">
        <h3>Try a sample account</h3>
        <p className="small">One for each level of the parish, from the bishop down. Each sees and can change only what that person could. The password for all of them is <strong>{SAMPLE_PASSWORD}</strong>.</p>
        {[['Clergy', (s) => isClergy(s)], ['Parish', (s) => !isClergy(s) && roleOf(s).rank >= 40 && s.home === SITES[0]], ['Members', (s) => roleOf(s).rank < 40 && s.home === SITES[0]], [`Visiting from ${OTHER_PARISH}`, (s) => s.home === OTHER_PARISH]].map(([group, fits]: any) => (
          <div key={group} className="sample-group">
            <h4>{group}</h4>
            <ul>
              {SAMPLE.filter(fits).map((s) => (
                <li key={s.id}>
                  <button type="button" onClick={() => { setUsername(s.username); setPassword(SAMPLE_PASSWORD); setError(''); }}>
                    <Avatar id={s.avatar} size={36} />
                    <span><strong>{roleName(s)}</strong><br /><span className="small">{s.name} · @{s.username}</span></span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </aside>}
    </div>
  );
}

// For a youth leader: youth accounts at their parish waiting for approval.
function YouthApprovals({ people, leader, onApprove, onDecline }) {
  const waiting = people.filter((p) => p.parentId && !p.approved && !p.deactivated && p.home === leader.home);
  return (
    <div className="family">
      <h3>{parish.chat.youth.name} accounts waiting for approval</h3>
      {waiting.length === 0 ? <p className="small">None right now. When a parent adds a youth account at {leader.home}, it appears here.</p> : (
        <ul className="list">
          {waiting.map((c) => {
            const parent = people.find((p) => p.id === c.parentId);
            return (
              <li key={c.id}>
                <strong>{c.name}</strong> (age {ageOn(c.birthdate)}, @{c.username}), added by {parent?.name || 'a parent'}{' '}
                <button type="button" className="btn gold small-btn" onClick={() => onApprove(c.id)}>Approve</button>{' '}
                <button type="button" className="btn outline-dark small-btn" onClick={() => onDecline(c.id)}>Decline</button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function CreateAccount({ onCreate, taken }: { onCreate: (a: any) => void; taken: Set<string> }) {
  const [form, setForm] = useState({ name: '', username: '', password: '', confirm: '', email: '', birthdate: '', home: SITES[0], avatar: 'tree-1', parentEmail: '', consent: false, rules: false, website: '' });
  const [error, setError] = useState('');
  const [captcha, setCaptcha] = useState<string | null>(null);
  const [opened] = useState(() => Date.now()); // people take more than a few seconds to fill in the form; bots don't
  const [showTerms, setShowTerms] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const age = form.birthdate ? ageOn(new Date(`${form.birthdate}T12:00`)) : null;
  const minor = age !== null && age < parish.chat.adultMinAge;

  const submit = (e) => {
    e.preventDefault();
    if (age === null || age < parish.chat.adultMinAge) {
      setError(`You must be ${parish.chat.adultMinAge} or older to create an account. Members ${parish.chat.youth.minAge} to ${parish.chat.youth.maxAge}: ask a parent to sign in and add you from their account.`);
      return;
    }
    if (!checkMessage(form.name).allowed || !checkMessage(form.username).allowed) { setError('Please choose a different name.'); return; }
    const login = checkChild({ ...form, birthdate: new Date(`${form.birthdate}T12:00`) }, new Date(), taken, parish.chat.adultMinAge, 130);
    if (login.length) { setError(login.join(' ')); return; }
    // Bot checks: the hidden "website" box stays empty for people, the form takes people a few seconds, and the
    // captcha must pass. The live server checks the captcha token again with Cloudflare.
    if (form.website || Date.now() - opened < 3000) { setError('Something went wrong. Please wait a moment and try again.'); return; }
    if (!captcha) { setError('Please complete the "are you a person?" check.'); return; }
    setError('');
    setShowTerms(true); // the terms open; the account is made only when they accept
  };
  const accept = async () => {
    setShowTerms(false);
    if (live) { // the real site: the server makes the account (waiting for approval) and signs the person in
      try {
        await call('POST', '/api/signup', { name: form.name.trim(), username: form.username.trim().toLowerCase(), password: form.password, email: form.email,
          birthdate: form.birthdate, avatar: form.avatar, termsVersion: parish.terms.version, captcha: captcha || '', website: form.website });
        const r = await call('POST', '/api/login', { username: form.username.trim().toLowerCase(), password: form.password });
        setToken(r.token);
        await pull();
        onCreate({ id: r.me.id, home: r.me.home, live: true });
      } catch (err: any) { setError(err.message); }
      return;
    }
    onCreate({
      id: `new-${Date.now()}`, name: form.name.trim(), username: form.username.trim().toLowerCase(), passwordHash: await hashPassword(form.username, form.password), role: 'member', email: form.email, home: form.home, avatar: form.avatar, birthdate: new Date(`${form.birthdate}T12:00`),
      approved: false, since: new Date(), posts: [], termsAccepted: { version: parish.terms.version, on: new Date().toISOString() },
    });
  };

  return (
    <form className="stack-form" onSubmit={submit}>
      <label>Name shown in the chat<input value={form.name} onChange={set('name')} required maxLength={40} /></label>
      <label>Email<input type="email" value={form.email} onChange={set('email')} required /></label>
      <label>Username (for signing in)<input value={form.username} onChange={set('username')} autoComplete="username" required placeholder="e.g. maria_k" /></label>
      <label>Password<input type="password" value={form.password} onChange={set('password')} autoComplete="new-password" required /></label>
      <label>Type the password again<input type="password" value={form.confirm} onChange={set('confirm')} autoComplete="new-password" required /></label>
      <label>Date of birth<input type="date" value={form.birthdate} onChange={set('birthdate')} required /></label>
      <fieldset className="avatars">
        <legend>Profile picture</legend>
        {AVATARS.map(([id, label]) => (
          <label key={id} className={form.avatar === id ? 'on' : ''} title={label}>
            <input type="radio" name="avatar" value={id} checked={form.avatar === id} onChange={set('avatar')} />
            <Avatar id={id} size={64} />
            <span className="sr-only">{label}</span>
          </label>
        ))}
      </fieldset>
      {minor && <p className="notice">Members under {parish.chat.adultMinAge} don't sign up here. A parent or guardian signs in with their own account and adds a youth account with a username and password.</p>}
      <label className="hp" aria-hidden="true">Website<input tabIndex={-1} autoComplete="off" value={form.website} onChange={set('website')} /></label>
      <Captcha onToken={setCaptcha} />
      {error && <p className="notice warn">{error}</p>}
      <button className="btn gold" type="submit">Create account</button>
      <p className="small">Next, the terms and agreements open for you to read and accept. Then your account goes to the clergy of {parish.shortName} for approval.</p>
      {showTerms && <TermsDialog home={form.home} onAccept={accept} onCancel={() => setShowTerms(false)} />}
      <p className="small">Demo: the account stays in this browser only. On a real site, the parish approves it and confirms your age. Your account belongs to this parish's website alone; nothing is shared with other parishes.</p>
    </form>
  );
}

function AddChild({ parent, taken, onAdd }) {
  const [f, setF] = useState({ name: '', username: '', password: '', confirm: '', birthdate: '', avatar: 'tree-4', agree: false });
  const [problems, setProblems] = useState([]);
  const [showTerms, setShowTerms] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const submit = (e) => {
    e.preventDefault();
    const birthdate = f.birthdate ? new Date(`${f.birthdate}T12:00`) : null;
    const p = checkChild({ ...f, birthdate }, new Date(), taken, parish.chat.youth.minAge, parish.chat.youth.maxAge);
    if (!f.name.trim()) p.unshift("Add the child's first name.");
    else if (!checkMessage(f.name).allowed || !checkMessage(f.username).allowed) p.unshift('Please choose a different name.');
    if (!f.agree) p.push('Please confirm you are the parent or guardian.');
    setProblems(p);
    if (!p.length) setShowTerms(true); // the terms open; the account is made only when the parent accepts
  };
  const accept = async () => {
    setShowTerms(false);
    const birthdate = new Date(`${f.birthdate}T12:00`);
    if (live) { // the real site: the server makes the account, for a youth leader to approve
      try {
        await call('POST', '/api/children', { name: f.name.trim(), username: f.username.trim().toLowerCase(), password: f.password, confirm: f.confirm,
          birthdate: f.birthdate, avatar: f.avatar, consent: true });
        await pull();
        onAdd({ name: f.name.trim(), live: true });
        setF({ name: '', username: '', password: '', confirm: '', birthdate: '', avatar: 'tree-4', agree: false });
      } catch (err: any) { setProblems([err.message]); }
      return;
    }
    onAdd({
      id: `child-${Date.now()}`, name: f.name.trim(), username: f.username.trim().toLowerCase(), birthdate, avatar: f.avatar,
      home: parent.home, parentId: parent.id, parentConsent: true, approved: false, since: new Date(), posts: [],
      passwordHash: await hashPassword(f.username, f.password),
    });
    setF({ name: '', username: '', password: '', confirm: '', birthdate: '', avatar: 'tree-4', agree: false });
  };
  return (
    <form className="stack-form add-child" onSubmit={submit}>
      <label>Child's first name<input value={f.name} onChange={set('name')} maxLength={30} /></label>
      <label>Date of birth<input type="date" value={f.birthdate} onChange={set('birthdate')} /></label>
      <label>Username for your child<input value={f.username} onChange={set('username')} autoComplete="off" placeholder="e.g. theo_d" /></label>
      <label>Password<input type="password" value={f.password} onChange={set('password')} autoComplete="new-password" /></label>
      <label>Type the password again<input type="password" value={f.confirm} onChange={set('confirm')} autoComplete="new-password" /></label>
      <fieldset className="avatars">
        <legend>Profile picture</legend>
        {AVATARS.map(([id, label]) => (
          <label key={id} className={f.avatar === id ? 'on' : ''} title={label}>
            <input type="radio" name="child-avatar" value={id} checked={f.avatar === id} onChange={set('avatar')} />
            <Avatar id={id} size={48} /><span className="sr-only">{label}</span>
          </label>
        ))}
      </fieldset>
      <label className="check"><input type="checkbox" checked={f.agree} onChange={set('agree')} /> <span>I am this child's parent or legal guardian, and I consent to them joining {parish.chat.youth.name}.</span></label>
      {problems.length > 0 && <ul className="notice warn">{problems.map((p) => <li key={p}>{p}</li>)}</ul>}
      <button className="btn gold" type="submit">Create youth account</button>
      {showTerms && <TermsDialog home={parent.home} onAccept={accept} onCancel={() => setShowTerms(false)} acceptLabel="I accept for my child"
        note={`By accepting, you agree to these terms for ${f.name.trim() || 'your child'}, including the guardian's agreement. The account then goes to a youth leader at ${parent.home} for approval.`} />}
      <p className="small">Your child signs in with this username and password. The account is linked to yours, and a youth leader at {parent.home} approves it before your child can chat. Demo: the password is not saved anywhere; on a real site only a scrambled (hashed) copy is kept.</p>
    </form>
  );
}


/** Leaf shares a prayer request in the parish's adult chat without the person's name (used from the Parish office). */
export function shareInChat(request: string) {
  const chat = loadChat();
  const next = { ...chat, network: [...chat.network, { by: 'leaf', text: `🙏 **A member asks for your prayers:** ${request}\n\n${intercessionFor(request)}` }] };
  try { localStorage.setItem(CHAT, JSON.stringify(next)); } catch { /* private window */ }
}

// Two-step sign-in: the real site asks the clergy, office staff and the safeguarding person to turn it on before
// their part of the parish office opens. It uses any free authenticator app (Google Authenticator, Microsoft
// Authenticator, Authy and others).
function TwoStep() {
  const [flags, setFlags] = useState(meFlags);
  const [setup, setSetup] = useState<{ secret: string; url: string } | null>(null);
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState('');
  useEffect(() => { const on = () => setFlags(meFlags()); window.addEventListener('profile-change', on); return () => window.removeEventListener('profile-change', on); }, []);
  if (!live) {
    return (
      <section className="card">
        <h2><Icon name="shield" size={22} /> Two-step sign-in</h2>
        <p className="small">On the real site, clergy, office staff and the safeguarding person turn on two-step sign-in here before their part of the parish office opens: after the password, a 6-digit code from a free authenticator app on their phone. The sample site doesn't need it.</p>
      </section>
    );
  }
  const send = async (action: string) => {
    try {
      const r = await call('POST', '/api/me/two-step', { action, code });
      if (action === 'start') setSetup(r);
      else { setSetup(null); setCode(''); setMsg(r.twoStep ? 'Two-step sign-in is on. Next time you sign in, have your phone ready.' : 'Two-step sign-in is off.'); await pull(); }
    } catch (e: any) { setMsg(e.message); }
  };
  return (
    <section className="card">
      <h2><Icon name="shield" size={22} /> Two-step sign-in</h2>
      {flags.needsTwoStep && <p className="notice warn">Turn this on to open your part of the parish office. It keeps the parish's records safe even if a password is guessed.</p>}
      {flags.twoStep ? (
        <>
          <p>On. After your password you enter the code from your authenticator app.</p>
          <label className="stack-form">To turn it off, enter a current code<input value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" maxLength={7} /></label>
          <button type="button" className="btn outline-dark small-btn" onClick={() => send('off')}>Turn off</button>
        </>
      ) : !setup ? (
        <>
          <p>After your password, you'll also enter a 6-digit code from a free authenticator app on your phone (Google Authenticator, Microsoft Authenticator or Authy).</p>
          <button type="button" className="btn gold" onClick={() => send('start')}>Turn on two-step sign-in</button>
        </>
      ) : (
        <ol className="list">
          <li>In your authenticator app, add an account and choose <strong>Enter a setup key</strong> (on a phone you can <a href={setup.url}>open the app directly</a>).</li>
          <li>Type this key: <code className="setup-key">{setup.secret.match(/.{1,4}/g).join(' ')}</code></li>
          <li><label className="stack-form">Then enter the 6-digit code it shows<input value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" maxLength={7} /></label>
            <button type="button" className="btn gold small-btn" onClick={() => send('confirm')}>Turn it on</button></li>
        </ol>
      )}
      {msg && <p className="small" role="status">{msg}</p>}
    </section>
  );
}

// Someone signed in with their account from another parish: they can ask to join this one. Once the clergy here
// approve, this becomes their parish (src/lib/transfer.ts): its chat opens and their old parish's closes.
function JoinParish({ person, kids }: { person: any; kids: any[] }) {
  const [items, setItems] = useState(loadInbox);
  useEffect(() => onInboxChange(() => setItems(loadInbox())), []);
  const [note, setNote] = useState('');
  const [sure, setSure] = useState(false);
  const site = parish.shortName;
  const check = joinCheck(person, site, items as any);
  const mine = items.find((i) => i.kind === 'join' && i.who === person.id && i.home === site && !i.done);
  const last = items.find((i) => i.kind === 'join' && i.who === person.id && i.home === site && i.done && i.decision === 'declined');
  const send = () => {
    addToInbox({ kind: 'join', who: person.id, from: person.name, home: site, fromParish: person.home, homeRole: person.homeRole, text: note.trim(), children: kids.map((k) => k.name) });
    setSure(false);
    setNote('');
  };
  return (
    <section className="card join-card">
      <h2><Icon name="people" size={24} /> Join {parish.name}</h2>
      <p>You're signed in with your account from <strong>{person.home}</strong>. You can look around, and {parish.chat.networkName}, {site}'s chat, is for its own members.</p>
      {check === 'ok' && !sure && (
        <>
          <label className="stack-form">A note for the clergy (optional)<textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="We moved to Orlando in the fall and have been coming on Sundays." /></label>
          {last && <p className="small">The clergy didn't approve your last request. You can ask again, or talk with the priest after a service.</p>}
          <button type="button" className="btn gold" onClick={() => setSure(true)}>Request to join {site}</button>
        </>
      )}
      {check === 'ok' && sure && (
        <div className="notice">
          <p><strong>Once the clergy of {site} approve you:</strong></p>
          <ul className="list">
            <li>{site} becomes your parish on this account, and you get its chat, {parish.chat.networkName}.</li>
            <li>You leave {person.home}'s chat. Your account, profile and badges stay the same.</li>
            {kids.length > 0 && <li>{kids.map((k) => k.name).join(' and ')} {kids.length === 1 ? 'moves' : 'move'} with you, and a youth leader here approves {kids.length === 1 ? 'their account' : 'their accounts'} again.</li>}
            {person.homeRole && person.homeRole !== 'member' && <li>Your role at {person.home} stays there. {site} can give you a role later.</li>}
          </ul>
          <span className="admin-actions"><button type="button" className="btn gold small-btn" onClick={send}>Yes, send my request</button><button type="button" className="btn outline-dark small-btn" onClick={() => setSure(false)}>Cancel</button></span>
        </div>
      )}
      {check === 'pending' && mine && (
        <p className="notice" role="status">Your request to join {site} is waiting for its clergy. You'll keep {person.home}'s chat until they approve it. <button type="button" className="linklike" onClick={() => updateInbox(mine.id, { done: true, decision: 'withdrawn' })}>Withdraw my request</button></p>
      )}
      {check === 'child' && <p className="notice">Your account moves with your parent's. Ask them to request to join {site}.</p>}
      {check === 'waiting-approval' && <p className="notice">Your account is still waiting for {person.home} to approve it.</p>}
      {check === 'frozen' && <p className="notice">Your account can't move to another parish right now. Please contact the parish office: {parish.phone}.</p>}
    </section>
  );
}

// Beside the chat on a wide screen: what's coming up, who's in the room, quick commands and the room's rules.
function ChatRail({ room, people, onCommand }: { room: string; people: any[]; onCommand: (text: string) => void }) {
  const next = nextService();
  const saint = saintOfTheWeek();
  const youth = room === 'youth';
  const trunk = room === 'trunk';
  const commands: [string, string][] = trunk
    ? [['/announce ', 'Pin an announcement'], ['@Leaf ', 'Ask Leaf a question'], ['/concern ', 'Tell the safeguarding person']]
    : [['/prayer ', 'Share a prayer request'], ['/private ', 'Ask the clergy privately'], ['@Leaf ', 'Ask Leaf a question'], ['/concern ', 'Tell the safeguarding person']];
  // For the clergy: who is away in the next few weeks, and what is waiting for them in the parish office.
  const today = new Date().toISOString().slice(0, 10);
  const soon = new Date(Date.now() + 28 * 864e5).toISOString().slice(0, 10);
  const away = trunk ? (((parish as any).clergyCalendar || []) as any[]).filter((c) => c.to >= today && c.from <= soon).sort((a, b) => a.from.localeCompare(b.from)) : [];
  const inbox = trunk ? loadInbox() : [];
  const waitingPastoral = inbox.filter((i: any) => i.kind === 'pastoral' && i.status !== 'done').length;
  const waitingPrayers = inbox.filter((i: any) => i.kind === 'private' && !i.done).length;
  const short = (iso: string) => formatDate(new Date(`${iso}T12:00`), { month: 'short', day: 'numeric' });
  return (
    <aside className="chat-rail" aria-label="About this room">
      {next && (
        <section className="rail-card">
          <h3><Icon name="calendar" size={18} /> Next service</h3>
          <p className="rail-big">{next.name}</p>
          <p className="small">{formatDate(next.start, { weekday: 'long', month: 'long', day: 'numeric' })} at {formatTime(next.time)}</p>
          <a className="small" href="#/services">All services →</a>
        </section>
      )}
      {trunk && (
        <section className="rail-card">
          <h3><Icon name="calendar" size={18} /> Away in the next four weeks</h3>
          {away.length === 0 ? <p className="small">Everyone is here.</p> : (
            <ul className="rail-away small">
              {away.map((c, i) => <li key={i}><strong>{c.who}</strong> · {c.kind}, {c.from === c.to ? short(c.from) : `${short(c.from)} to ${short(c.to)}`}{c.note ? <><br /><span>{c.note}</span></> : null}</li>)}
            </ul>
          )}
          <a className="small" href="#/admin">Clergy calendar →</a>
        </section>
      )}
      {trunk && (
        <section className="rail-card">
          <h3><Icon name="inbox" size={18} /> Waiting for the clergy</h3>
          <p className="small"><strong>{waitingPastoral}</strong> pastoral {waitingPastoral === 1 ? 'request' : 'requests'} (confession, visits, sacraments)<br /><strong>{waitingPrayers}</strong> private prayer {waitingPrayers === 1 ? 'request' : 'requests'}</p>
          <a className="small" href="#/admin">Open the inbox →</a>
        </section>
      )}
      {saint && !trunk && (
        <section className="rail-card">
          <h3><Icon name="star" size={18} /> Saint of the week</h3>
          <p className="rail-big">{saint.name}</p>
          <p className="small">{formatDate(saint.next, { month: 'long', day: 'numeric' })}</p>
        </section>
      )}
      <section className="rail-card">
        <h3><Icon name="people" size={18} /> In this room <span className="rail-count">{people.length}</span></h3>
        <ul className="rail-people">
          {people.slice(0, 12).map((p) => (
            <li key={p.id}><Avatar id={p.avatar} size={28} /> <span>{p.name}</span>{(p.title || isClergy(p)) && <em className="small">{p.title || roleName(p)}</em>}</li>
          ))}
          {people.length > 12 && <li className="small">and {people.length - 12} more</li>}
        </ul>
      </section>
      <section className="rail-card">
        <h3><Icon name="chat" size={18} /> Quick start</h3>
        <div className="rail-commands">
          {commands.map(([cmd, label]) => <button key={cmd} type="button" onClick={() => onCommand(cmd)}><code>{cmd.trim()}</code> {label}</button>)}
        </div>
      </section>
      <section className="rail-card rules">
        <h3><Icon name="shield" size={18} /> Room rules</h3>
        <ul className="small">
          {trunk ? <>
            <li>The parish's clergy only. No one else can read it, not even the parish council.</li>
            <li>Phone numbers and emails are fine here.</li>
            <li>Messages leave after {keepDays()} days, like the other rooms, and go to the private archive.</li>
            <li>Pastoral matters stay pastoral: share only what the others need to know.</li>
          </> : <>
          <li>Be kind; Leaf checks every message.</li>
          <li>No phone numbers, emails or other apps.</li>
          <li>{youth ? `Ages ${parish.chat.youth.minAge} to ${parish.chat.youth.maxAge}; youth leaders can read along.` : `Members ${parish.chat.adultMinAge} and older of ${parish.shortName}.`}</li>
          <li>Something wrong? Use the flag on a message.</li>
          </>}
        </ul>
      </section>
    </aside>
  );
}

// The tabs each kind of account sees on the Account page.
type TabId = 'signin' | 'create' | 'join' | 'overview' | 'chat' | 'trunk' | 'letters' | 'seedlings' | 'family' | 'profile' | 'office';
const TAB_NAMES: Record<TabId, string> = {
  signin: 'Sign in', create: 'Create an account', overview: 'Overview', join: `Join ${parish.shortName}`, chat: `${parish.chat.networkName} chat`, trunk: (parish.chat as any).trunkName || 'The Trunk', letters: 'Letters between parishes', seedlings: `${parish.chat.youth.name} chat`,
  family: `My ${parish.chat.youth.name}`, profile: 'Profile settings', office: 'Parish office',
};
export function accountTabs(person: any, people: any[]): TabId[] {
  if (!person) return ['signin', 'create'];
  if (person.visiting) return ['join', 'profile']; // a member of another parish, visiting this parish's website
  const role = roleOf(person).id;
  const hasChildren = people.some((c) => c.parentId === person.id);
  if (role === 'youth') return ['overview', ...(youthOpen() ? ['seedlings' as TabId] : []), 'profile'];
  const tabs: TabId[] = ['overview', 'chat'];
  if (isClergy(person) && trunkOpen() && person.home === parish.shortName) tabs.push('trunk');
  if (mayWriteLetters(person)) tabs.push('letters'); // the bishop, the rector and the head deacon
  if ((role === 'youthLeader' || isClergy(person)) && youthOpen()) tabs.push('seedlings');
  if (hasChildren) tabs.push('family');
  tabs.push('profile');
  if (hasOffice(person) || isSafeguardingPerson(person, (parish as any).safeguarding)) tabs.push('office');
  return tabs;
}
const TAB_ICONS: Record<TabId, string> = { overview: 'home', signin: 'user', create: 'edit', join: 'people', chat: 'chat', trunk: 'trunk', letters: 'mail', seedlings: 'sprout', family: 'family', profile: 'gear', office: 'door' };
const tabFromHash = () => (typeof window === 'undefined' ? '' : window.location.hash.replace(/^#\/?/, '').split('?')[0].split('/')[1] || '') as TabId;

function HowItWorks() {
  return (
    <>
      <h2>How membership works</h2>
      <ul className="list">
        <li><strong>Just for this parish:</strong> accounts and the chat belong to {parish.shortName}'s website alone. Other parishes have their own sites and their own members; no one from another parish can read or post here.</li>
        <li><strong>Approved by your parish:</strong> the clergy approve each adult account and confirm the member's age. {parish.chat.youth.name} accounts ({parish.chat.youth.minAge} to {parish.chat.youth.maxAge}) are made by a parent or guardian from their own Profile settings and approved by a youth leader. Teens can't sign themselves up, and there are no accounts under {parish.chat.youth.minAge}.</li>
        <li><strong>What you see after signing in:</strong> members get the {TAB_NAMES.chat}, Profile settings (badges, profile picture, adding a {parish.chat.youth.name} account) and, once they add one, {TAB_NAMES.family} to look after it. Youth leaders also read the {TAB_NAMES.seedlings}. The clergy see everything, plus the Parish office.</li>
        <li><strong>Titles:</strong> clergy and parish roles show beside the name in the chat ({parish.chat.titles.join(', ')}). Only the parish office can give a title, so no one can pose as a priest or bishop.</li>
        <li><strong>Membership and badges:</strong> your profile and your name in the chat show how long you have been a member. Each year you share in the chat earns that year's badge, from 🌱 Mustard Seed in year one to 🏕️ Oak of Mamre in year ten.</li>
      </ul>
      <SafetyList />
    </>
  );
}

function SafetyList() {
  return (
    <>
      <h2>How the chat is kept safe</h2>
      <ul className="list">
        <li><strong>Leaf, the automatic moderator:</strong> every message is checked before it is posted. Curse words are blocked. Hurtful messages (insults, bullying, mocking someone's faith) and threats are blocked and reported to a moderator. Disguised spellings like "sh1t" or "f u c k" are caught too.</li>
        <li><strong>No private messages, no contact details:</strong> every conversation is in a room its members and moderators can see. Phone numbers, email addresses and invitations to other apps are blocked and reported; in {parish.chat.youth.name} the safeguarding team is told.</li>
        <li><strong>Someone who seems at risk:</strong> a message about self-harm is never posted and never punished. Leaf sends the writer crisis resources and a prayer, and the clergy are told so someone can reach out (for a {parish.chat.youth.name} member, the parent and the youth leaders too).</li>
        <li><strong>Safeguarding:</strong> concerns go to {(parish.safeguarding as any).person || parish.safeguarding.name}{parish.safeguarding.email ? ` (${parish.safeguarding.email})` : ''}, who is independent of the clergy. Type /concern in the chat, in confidence. Only they read it: not the clergy, the council or the bishop. Concerns can't be deleted, and those from {parish.chat.youth.name} or about the clergy also go to {(parish.safeguarding as any).outside?.name || 'the diocese'}.</li>
        <li><strong>Help outside the parish, any time:</strong> {((parish.safeguarding as any).outsideHelp || []).map((h) => `${h.name}, ${h.how}`).join('; ')}.</li>
        <li><strong>Adults {parish.chat.adultMinAge}+ only</strong> in {parish.chat.networkName}, the parish's chat; <strong>{parish.chat.youth.minAge} to {parish.chat.youth.maxAge} only</strong> in {parish.chat.youth.name}, where no adult can post.</li>
        <li><strong>Youth leaders and clergy</strong>, screened under the diocese's safe-environment policy, can read {parish.chat.youth.name} and remove messages.</li>
        <li><strong>Ask Leaf:</strong> start a message with "@Leaf" to ask about service times, directions, fasting or Scripture. Leaf also introduces new members, posts a prayer and the saint of the day each morning, and reminds the room of services, feasts and events coming up.</li>
        <li><strong>Commands:</strong> /help, /resources, /study, /rules, /new, /report (flag the last message for a moderator), /prayer (share a prayer request with the room), /anonymous (Leaf shares your prayer request without your name, with a prayer), /private (send a prayer request to the clergy only), /concern (tell the safeguarding team about something that worried you, in confidence) and /language (show the site in another language).</li>
      </ul>
    </>
  );
}

export default function Members({ view = 'account' }: { view?: 'account' | 'chat' }) {
  const [accounts, setAccounts] = useState(loadAccounts);
  const changes = loadMemberChanges(); // titles and badges set by the parish office
  const [sampleState, setSampleState] = useState(loadSampleState); // e.g. a sample youth account a parent paused
  const people = [...SAMPLE.map((x) => ({ ...x, ...sampleState[x.id] })), ...accounts].map((x) => withChanges(x, changes));
  const [who, setWhoState] = useState<string | null>(sessionId);
  useEffect(() => onSessionChange(() => setWhoState(sessionId())), []);
  const setWho = (id: string | null) => setSession(id);
  const [wanted, setWanted] = useState<TabId>(tabFromHash);
  const [msgs, setMsgs] = useState(loadChat);
  // The real site: what the server sends (src/lib/sync.ts) replaces what's on screen.
  useEffect(() => {
    const people = () => setAccounts(loadAccounts());
    const chat = () => setMsgs(loadChat());
    window.addEventListener('profile-change', people);
    window.addEventListener('parish-chat', chat);
    return () => { window.removeEventListener('profile-change', people); window.removeEventListener('parish-chat', chat); };
  }, []);
  useEffect(() => {
    if ([...msgs.network, ...msgs.youth].some((m) => !m.at)) { setMsgs(tidy(msgs)); return; } // stamp new messages with the time
    // On the real site, Leaf's notes come from this page, not the server: kept on this screen only.
    const keep = live ? Object.fromEntries(Object.entries(msgs).map(([r, list]: any) => [r, list.map((m) => (!m.id && m.by === 'leaf' ? { ...m, local: true } : m))])) : msgs;
    try { localStorage.setItem(CHAT, JSON.stringify(keep)); } catch { /* private window */ }
  }, [msgs]);
  useEffect(() => { const t = setInterval(() => setMsgs((m) => tidy(m)), 3600e3); return () => clearInterval(t); }, []);
  // The chat window keeps about ten messages in view and scrolls; it starts at (and follows) the newest.
  const chatEnd = useRef<HTMLUListElement>(null);
  const [draft, setDraft] = useState('');
  const [verdict, setVerdict] = useState(null);
  const [greeted, setGreeted] = useState({});
  const [dailyDone, setDailyDone] = useState({});
  const [justCreated, setJustCreated] = useState<string | null>(null); // the home parish of an account just sent for approval
  const [childAdded, setChildAdded] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false); // the youth account form stays folded until a parent opens it
  // Reports, alerts, private prayer requests and concerns go to the shared inbox, for whoever should see them.
  const [inbox, setInbox] = useState(loadInbox);
  useEffect(() => onInboxChange(() => setInbox(loadInbox())), []);
  const alerts = inbox.filter((i) => i.kind === 'alert' || i.kind === 'contact');

  const person = asSeenHere(people.find((p) => p.id === who) || null, parish.shortName); // null: no one is signed in
  const age = person ? ageOn(person.birthdate) : 0;
  const role = person ? roleOf(person).id : 'member';
  const clergy = isClergy(person);
  // The chat rooms are their own page (Chat in the menu); the Account page has everything else.
  const CHAT_TABS: TabId[] = ['chat', 'trunk', 'letters', 'seedlings'];
  // Letters from other parishes not yet read, for the menu.
  const [lettersUnread, setLettersUnread] = useState(0);
  useEffect(() => {
    if (!person || !mayWriteLetters(person)) { setLettersUnread(0); return; }
    const check = () => loadMail(person).then((m) => setLettersUnread(unreadTotal(person, m)));
    check();
    const t = window.setInterval(check, 60000);
    return () => window.clearInterval(t);
  }, [person?.id, person?.role]);
  const tabs = accountTabs(person, people).filter((id) => (view === 'chat') === CHAT_TABS.includes(id));
  const tab: TabId = tabs.includes(wanted) ? wanted : tabs[0];
  const pick = (id: TabId) => {
    if (view === 'account' && CHAT_TABS.includes(id)) { window.location.hash = `#/chat/${id}`; return; }
    setWanted(id);
    setVerdict(null);
    try { history.replaceState(null, '', `#/${view}/${id}`); } catch { /* the tab still changes */ }
  };
  useEffect(() => { // a link to #/account/profile, or the back button, picks the tab
    const onHash = () => setWanted(tabFromHash()); // #/account alone opens the first tab again
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  const room = tab === 'seedlings' ? 'youth' : tab === 'trunk' ? 'trunk' : tab === 'chat' ? 'network' : null;
  // The clergy can read the youth room as moderators, like the youth leaders.
  const can = person && room ? roomAccess(room, person) : 'none';
  // A youth leader moderates the youth room only; the clergy see every report.
  const reports = inbox.filter((i) => i.kind === 'report' && (role !== 'youthLeader' || i.room === 'youth'));
  const everyone = { ...Object.fromEntries(Object.values(OTHERS).map((o) => [o.id, withChanges(o, changes)])), ...Object.fromEntries(people.map((p) => [p.id, p])) };
  const taken = new Set(people.map((p) => p.username).filter(Boolean));

  const update = (id, change) => {
    if (!accounts.some((a) => a.id === id)) { // one of the sample accounts
      const next = { ...sampleState, [id]: { ...sampleState[id], ...change } };
      setSampleState(next);
      saveSampleState(next);
      window.dispatchEvent(new Event('profile-change'));
      return;
    }
    const next = accounts.map((a) => (a.id === id ? { ...a, ...change } : a));
    setAccounts(next);
    saveAccounts(next);
    window.dispatchEvent(new Event('profile-change'));
  };

  // Keep the newest message in view: when the room opens and whenever a message arrives.
  useEffect(() => { const el = chatEnd.current; if (el) el.scrollTop = el.scrollHeight; }, [room, can, room && msgs[room].length]);

  // Once a day in each room, Leaf posts the day's prayer and saint, and reminders of services and feasts coming up.
  useEffect(() => {
    if (!room) return;
    const now = new Date();
    const key = `${room}-${now.toDateString()}`;
    if (can === 'none' || room === 'trunk' || dailyDone[key] || (parish as any).leaf?.on === false) return;
    setDailyDone((d) => ({ ...d, [key]: true }));
    const posts = [dailyPost(now), ...reminders(now)].map((text) => ({ by: 'leaf', text }));
    setMsgs((m) => ({ ...m, [room]: [...m[room], ...posts] }));
  }, [room, can]);

  // Leaf introduces each new member to the room the first time they open it, and welcomes others back.
  useEffect(() => {
    const key = `${who}-${room}`;
    if (!room || room === 'trunk' || !person || can !== 'post' || greeted[key] || (parish as any).leaf?.on === false) return;
    setGreeted((g) => ({ ...g, [key]: true }));
    const title = person.title ? `, ${person.title},` : '';
    const text = person.posts.length === 0
      ? `🌿 Please welcome our new member, **${person.name}**${title} from ${person.home}! ${person.name}, I'm Leaf, the parish's automated helper. I help keep this room kind and Christ-centered. Say hello and share your first message to earn your Mustard Seed badge 🌱. Type /help to see what I can do.`
      : `Welcome back, ${person.name}${title} from ${person.home}! Type /help to see what I can do.`;
    setMsgs((m) => ({ ...m, [room]: [...m[room], { by: 'leaf', text }] }));
  }, [who, room, can]);

  // Leaf shares a prayer request with the room without the person's name, and offers a prayer with it.
  const anonymousPost = (request: string) => ({ by: 'leaf', text: `🙏 **A member asks for your prayers:** ${request}\n\n${intercessionFor(request)}` });

  const send = (e) => {
    e.preventDefault();
    if (!draft.trim() || !room) return;
    const v = checkMessage(draft, room === 'trunk' ? ['contact'] : []); // the clergy may share numbers with one another
    setVerdict(v.allowed ? null : v);
    if (v.allowed) {
      const text = draft.trim();
      let added;
      let shared = false;
      if (room === 'trunk' && /^\/announce\b/i.test(text)) {
        // An announcement for the clergy, pinned at the top of the Trunk until someone takes it down.
        const rest = text.replace(/^\/announce\b\s*/i, '');
        shared = Boolean(rest);
        added = rest ? [{ by: who, text: rest, pinned: true }] : [{ by: 'leaf', only: who, text: 'Type the announcement after the command, for example: /announce Clergy meeting Thursday at 10 in the office.' }];
      } else if (text.startsWith('/')) {
        // Commands: /help, /resources, /study, /rules, /new, /report, /prayer, /anonymous, /private, /language
        const reply = askLeaf(text);
        if (reply.command === '/report') {
          const last = [...msgs[room]].reverse().find((m) => m.by !== 'leaf' && m.by !== who);
          addToInbox({ kind: 'report', who: person.name, from: person.name, account: person.id, home: person.home, room, category: 'reported by a member', about: last ? `${everyone[last.by]?.name}: "${last.text}"` : '', text: last ? last.text : '' });
          added = [{ by: 'leaf', text: reply.text }];
        } else if (reply.command === '/concern') {
          // Confidential: only the safeguarding team sees it. Not the room, other members or the person's parents.
          if (reply.rest) addToInbox({ kind: 'concern', who: person.name, from: person.name, account: person.id, home: person.home, room, text: reply.rest, named: [], notes: [], ...(room === 'youth' && parish.safeguarding?.outside?.name ? { copiedTo: parish.safeguarding.outside.name } : {}) });
          added = [{ by: 'leaf', only: who, text: reply.rest ? reply.text : 'Type what worried you after the command, for example: /concern someone asked me to talk on another app. Only the safeguarding team will see it.' }];
        } else if (reply.command === '/private') {
          // Private requests never appear in the room: only the clergy see them, and only the sender sees Leaf's reply.
          if (reply.rest) addToInbox({ kind: 'private', who: person.name, from: person.name, home: person.home, text: reply.rest });
          added = [{ by: 'leaf', only: who, text: reply.rest ? reply.text : "Type your request after the command, for example: /private for my father, who is in the hospital" }];
        } else if (reply.command === '/anonymous' && live) {
          // The real site: the clergy get it privately and can share it without the name.
          if (reply.rest) addToInbox({ kind: 'private', who: person.name, from: person.name, home: person.home, text: `(May be shared without my name) ${reply.rest}` });
          added = [{ by: 'leaf', only: who, text: reply.rest ? 'Thank you. The clergy will pray and can share your request with the parish without your name.' : 'Type your request after the command, for example: /anonymous for my brother, who is looking for work' }];
        } else if (reply.command === '/anonymous') {
          added = reply.rest ? [anonymousPost(reply.rest), { by: 'leaf', only: who, text: reply.text }] : [{ by: 'leaf', only: who, text: 'Type your request after the command, for example: /anonymous for my brother, who is looking for work' }];
        } else if (reply.command === '/prayer') {
          shared = Boolean(reply.rest);
          added = reply.rest
            ? [{ by: who, text: `🙏 Prayer request: ${reply.rest}` }, { by: 'leaf', text: `Lord, have mercy.\n\n${intercessionFor(reply.rest, person.name)}` }]
            : [{ by: 'leaf', text: "Type your request after the command, for example: /prayer for my mother's surgery" }];
        } else if (reply.kind === 'language') {
          window.dispatchEvent(new CustomEvent('set-language', { detail: reply.language }));
          added = [{ by: 'leaf', only: who, text: reply.text }];
        } else {
          added = [{ by: 'leaf', text: reply.text }];
        }
      } else {
        shared = true;
        added = [{ by: who, text }];
        // "@Leaf, when is confession?" or "Leaf, ..." asks Leaf, who answers in the room.
        const q = (parish as any).leaf?.on === false ? null : text.match(/^@?leaf\b[,:]?\s*(.*)$/i);
        if (q && classify(q[1] || '')) {
          // "@Leaf what does John 3:16 say?": Leaf answers in the room once the passage is loaded.
          const inRoom = room;
          scriptureAnswer(q[1]).then((text) => setMsgs((m) => ({ ...m, [inRoom]: [...m[inRoom], { by: 'leaf', text }] }))).catch(() => {});
        } else if (q) {
          const answer = askLeaf(q[1] || 'hello', new Date(), savedLanguage() || 'en');
          // A language change applies only to the person who asked, on their own screen.
          if (answer.language) window.dispatchEvent(new CustomEvent('set-language', { detail: answer.language }));
          added.push({ by: 'leaf', text: answer.text, ...(answer.kind === 'language' ? { only: who } : {}) });
        }
      }
      if (shared && room !== 'trunk') { // badges are for the members' rooms
        // Sharing in the chat earns this membership year's badge, once.
        const now = new Date();
        const year = membershipYear(person.since, now);
        const hadIt = person.posts.some((p) => membershipYear(person.since, p) === year);
        const posts = [...person.posts, now];
        update(who, { posts });
        if (!hadIt) {
          const b = badge(year);
          added.push({ by: 'leaf', text: `${b.icon} ${person.name} earned the **${b.name}** badge for year ${year} in the chat! *${b.verse}*` });
        }
      }
      setMsgs({ ...msgs, [room]: [...msgs[room], ...added] });
      if (live) { // the real site: the person's own words go to the server, which checks them again and shares them
        const inRoom = room;
        for (const m of added.filter((x) => x.by === who)) {
          call('POST', `/api/chat/${inRoom}`, { text: m.text, ...(m.pinned ? { pin: true } : {}) }).then((r) => {
            if (!r.posted) setMsgs((cur) => ({ ...cur, [inRoom]: [...cur[inRoom].filter((x) => x !== m), { by: 'leaf', only: who, text: r.reply }] }));
            window.dispatchEvent(new Event('parish-pull'));
          }).catch((err) => setMsgs((cur) => ({ ...cur, [inRoom]: [...cur[inRoom].filter((x) => x !== m), { by: 'leaf', only: who, text: err.message }] })));
        }
      }
    } else if (live) {
      // The real site: the server checks the message too, files the report or safety alert, and tells whoever
      // should know. Leaf's private answer (crisis resources first) shows here at once.
      call('POST', `/api/chat/${room}`, { text: draft.trim() }).catch(() => {});
      if (v.action === 'support') setMsgs({ ...msgs, [room]: [...msgs[room], { by: 'leaf', only: who, text: supportResponse(draft, alertRecipients(v.category, age < parish.chat.adultMinAge, Boolean(person.parentId))) }] });
    } else if (v.action !== 'block') {
      // Self-harm goes to the clergy as a safety alert (below); everything else is a report for the moderators.
      if (v.category !== 'selfHarm') addToInbox({ kind: 'report', who: person.name, from: person.name, home: person.home, room, category: v.category, text: draft.trim() });
      const youth = age < parish.chat.adultMinAge;
      const parent = person.parentId && people.find((x) => x.id === person.parentId);
      const to = alertRecipients(v.category, youth, Boolean(parent));
      if (to.length) addToInbox({ kind: v.category === 'selfHarm' ? 'alert' : 'contact', who: person.name, from: person.name, home: person.home, room, text: draft.trim(), to, parentId: parent?.id, parentName: parent?.name });
      // Leaf answers the person privately: crisis resources first, then the prayer that fits.
      if (v.action === 'support') setMsgs({ ...msgs, [room]: [...msgs[room], { by: 'leaf', only: who, text: supportResponse(draft, to) }] });
    }
    setDraft('');
  };

  const remove = (i) => {
    const m = msgs[room][i];
    if (live && m?.id) call('DELETE', `/api/chat/${room}/${m.id}`).catch(() => {});
    setMsgs({ ...msgs, [room]: msgs[room].filter((_, j) => j !== i) });
  };
  // In the Trunk, any of the clergy can pin a message as an announcement or take it down.
  const pin = (i: number, on: boolean) => {
    const m = msgs[room][i];
    if (live && m?.id) call('PATCH', `/api/chat/${room}/${m.id}`, { pinned: on }).catch(() => {});
    setMsgs({ ...msgs, [room]: msgs[room].map((x, j) => (j === i ? { ...x, pinned: on } : x)) });
  };
  // Any member can report a message to the moderators with one tap; it goes to the parish office inbox.
  const [flagged, setFlagged] = useState<Record<string, boolean>>({});
  const flag = (i, m) => {
    addToInbox({ kind: 'report', who: person.name, from: person.name, account: person.id, home: person.home, room, category: 'reported by a member', about: `${everyone[m.by]?.name}: "${m.text}"`, text: m.text });
    setFlagged({ ...flagged, [`${room}-${i}`]: true });
    // The person who reported hears that it arrived, and can follow it under Account → Overview.
    setMsgs((cur) => ({ ...cur, [room]: [...cur[room], { by: 'leaf', only: who, text: "Thank you. Your report went to the moderators, who will look at it. You'll see when it has been reviewed on your Account page, under Overview." }] }));
  };

  const create = (account) => {
    const next = account.live ? loadAccounts() : [...accounts, account];
    setAccounts(next);
    if (!account.live) saveAccounts(next);
    setWho(account.id); // signed in to the new account, which waits for approval
    pick('profile');
    setJustCreated(account.home);
  };

  const signOut = () => { if (live) { call('POST', '/api/logout').catch(() => {}); setToken(null); } setWho(null); setVerdict(null); setJustCreated(null); pick('signin'); };

  // One chat room: the Branches chat (network) or the Seedlings chat (youth).
  const chatRoom = () => {
    const info = ALL_ROOMS.find((r) => r.id === room);
    const readers = new Set([...people.filter((p) => roomAccess(room, p) !== 'none').map((p) => p.id),
      ...msgs[room].map((m) => m.by).filter((b) => b !== 'leaf')]);
    const roomMembers = readers.size;
    const moderatorReports = reports.filter((r) => r.room === room);
    return (
      <section className="card chat-box">
        <header className="room-head">
          <span className="room-icon"><Icon name={room === 'youth' ? 'sprout' : room === 'trunk' ? 'trunk' : 'chat'} size={24} /></span>
          <div><h2>{info.name}</h2><p className="small">{info.who}</p></div>
          <span className="room-count" title="Members who can read this room"><Icon name="people" size={18} /> {roomMembers} members</span>
        </header>
        {can === 'none' ? (
          <p className="notice">
            {!person.approved ? (person.parentId ? 'Your account is waiting for a youth leader to approve it.' : 'Your account is waiting for the clergy to approve it.')
              : person.paused ? 'Your parent or guardian has paused your chat for now.'
              : room === 'trunk' ? `This room is for the clergy of ${parish.shortName}.`
              : room === 'network' ? `This room is for adults ${parish.chat.adultMinAge} and older.`
              : `This room is for members ${parish.chat.youth.minAge} to ${parish.chat.youth.maxAge} with a parent's consent. No one ${parish.chat.adultMinAge} or older can join.`}
          </p>
        ) : (
          <>
            {can === 'monitor' && <p className="notice">You are {clergy ? 'clergy' : 'a youth leader'}: you can read this room and remove messages, but you cannot post here.</p>}
            {room === 'trunk' && msgs.trunk.some((m) => m.pinned) && (
              <section className="pinned" aria-label="Announcements">
                <h3><Icon name="megaphone" size={18} /> Announcements</h3>
                <ul>
                  {msgs.trunk.map((m, i) => m.pinned && (
                    <li key={i}>
                      <p>{m.text}</p>
                      <span className="small">{everyone[m.by]?.name} · {posted(m.at)} <button type="button" className="linklike" onClick={() => pin(i, false)}>Take down</button></span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            <ul className="chat chat-scroll" ref={chatEnd} tabIndex={0} aria-label={`Messages in ${info.name}`}>
              {msgs[room].map((m, i) => {
                if (m.only && m.only !== who) return null;
                const p = everyone[m.by];
                return (
                  <li key={i} className={`msg ${m.by === 'leaf' ? 'leaf-line' : ''} ${m.by === who ? 'mine' : ''}`}>
                    {m.by === 'leaf' ? <LeafAvatar size={42} /> : <Avatar id={p?.avatar} size={42} />}
                    <div className="msg-body">
                      {m.by === 'leaf'
                        ? <strong className="who">Leaf <span className="from">· automated helper</span><time className="msg-time">{posted(m.at)}</time></strong>
                        : <strong className="who">{p?.name}{p?.title && <span className={`title-tag t-${p.title.toLowerCase().replace(/ /g, '-')}`}>{p.title}</span>} <span className="from">· {p?.home} · {p && memberFor(p.since).replace('Member for ', '')}</span> {p && <Tenure person={p} />}<time className="msg-time">{posted(m.at)}</time></strong>}
                      {m.by === 'leaf' ? <div><LeafText text={m.text} /></div> : <p>{m.text}</p>}
                    </div>
                    {can === 'monitor' && m.by !== 'leaf' && <button className="remove" type="button" onClick={() => remove(i)}>Remove</button>}
                    {room === 'trunk' && m.by !== 'leaf' && !m.pinned && <button className="flag pin" type="button" onClick={() => pin(i, true)} aria-label="Pin as an announcement" title="Pin as an announcement"><Icon name="megaphone" size={16} /></button>}
                    {can === 'post' && room !== 'trunk' && m.by !== 'leaf' && m.by !== who && (
                      flagged[`${room}-${i}`]
                        ? <span className="flagged small" role="status">Reported. Thank you.</span>
                        : <button className="flag" type="button" onClick={() => flag(i, m)} aria-label={`Report this message from ${p?.name || 'a member'}`} title="Report this message to a moderator"><Icon name="flag" size={16} /></button>
                    )}
                  </li>
                );
              })}
            </ul>
            {can === 'post' && (
              <form className="composer" onSubmit={send}>
                <label className="sr-only" htmlFor="chat-msg">Message</label>
                <input id="chat-msg" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder='Write a message, or ask "@Leaf when is confession?"' autoComplete="off" />
                <button className="send" type="submit" aria-label="Send"><Icon name="send" size={20} /></button>
              </form>
            )}
            <p className="small chat-keep">Messages leave the chat after {keepDays()} days. The parish keeps a private copy for {Math.round(archiveDays() / 30.4) >= 12 ? 'a year' : `${archiveDays()} days`} in case it's needed for a safety or legal matter; only the rector and the safeguarding person can open it.</p>
            {can === 'post' && room === 'trunk' && <p className="small">Type <strong>/announce</strong> and your message to pin it at the top for the other clergy, or tap the megaphone on any message. Phone numbers and emails are fine here. Leaf still watches for anyone in crisis.</p>}
            {can === 'post' && room === 'youth' && <p className="small">Something worrying you, or someone made you uncomfortable? Type <strong>/concern</strong> and what happened. Only the safeguarding team sees it: not the room, and not your parents.</p>}
            {verdict && <p className={`notice ${verdict.action === 'support' ? 'support' : 'warn'}`}><strong>Leaf:</strong> {verdict.message}</p>}
          </>
        )}
        {(role === 'youthLeader' && room === 'youth') && moderatorReports.length > 0 && (
          <div className="family">
            <h3>Leaf's reports for the moderators</h3>
            <ul className="list">{moderatorReports.map((r, i) => <li key={i}>{r.who}: {r.category}{r.about ? `, about ${r.about}` : ''}{r.text && r.category !== 'reported by a member' ? ` ("${r.text}")` : ''}</li>)}</ul>
          </div>
        )}
        {clergy && <p className="small">Reports, safety alerts and private prayer requests from this room go to the <a href="#/admin">Parish office</a> inbox.</p>}
        <details className="chat-help"><summary>How the chat is kept safe, and Leaf's commands</summary><SafetyList /></details>
      </section>
    );
  };

  const children = person ? people.filter((c) => c.parentId === person.id) : [];
  const adult = person && age >= parish.chat.adultMinAge && !person.parentId;

  if (view === 'chat' && (!person || !tabs.length)) {
    return (
      <Shell title="Chat" symbol="chat" lead={`The parish's members-only chat for ${parish.shortName}.`} items={[]} active="" onPick={() => {}}>
        <section className="card chat-closed">
          <h2>{person ? `The chat is for ${parish.shortName}'s members` : 'Sign in to join the chat'}</h2>
          <p>{person ? 'Your account is from another parish. You can ask to join this one from your Account page.' : `${parish.chat.networkName} is the moderated chat for members of ${parish.shortName}. Sign in, or create an account for the clergy to approve.`}</p>
          <a className="btn gold" href="#/account">{person ? 'Go to my account' : 'Sign in'}</a>
        </section>
      </Shell>
    );
  }

  return (
    <>
      <Shell title={view === 'chat' ? 'Chat' : person ? 'My account' : 'Account'} symbol={view === 'chat' ? 'chat' : 'user'}
        lead={person ? (person.visiting ? `Signed in as ${person.name}, visiting from ${person.home}.` : `Signed in as ${person.name} (${roleName(person)}) at ${parish.shortName}.`) : `Sign in, or create an account for ${parish.shortName}: a members-only, moderated chat for this parish.`}
        items={[
          ...tabs.map((id) => ({ id, label: TAB_NAMES[id], icon: TAB_ICONS[id], ...(id === 'office' ? { href: '#/admin' } : {}), ...(id === 'letters' ? { count: lettersUnread } : {}) })),
          ...(view === 'chat' ? [{ id: 'account', label: 'My account', icon: 'user', href: '#/account' }] : person ? [{ id: 'signout', label: 'Sign out', icon: 'door' }] : []),
        ]}
        active={tab} onPick={(id) => (id === 'signout' ? signOut() : pick(id as TabId))}>
      {justCreated && <p className="notice" role="status">Thank you! Your account was created and sent to the clergy of {justCreated} for approval. You can set up your profile now, and you can chat once they approve it.</p>}

      {tab === 'signin' && (
        <section className="card"><h2>Sign in</h2><SignIn people={people} onSignIn={(id) => { setWho(id); setVerdict(null); }} /></section>
      )}
      {tab === 'create' && (
        <section className="card">
          <h2>Create an account</h2>
          {termsApproved() ? <CreateAccount onCreate={create} taken={taken} /> : (
            <p className="notice">New accounts open once the clergy have reviewed and approved the terms and agreements.</p>
          )}
        </section>
      )}
      {!person && <section className="card"><HowItWorks /></section>}

      {tab === 'overview' && person && <AccountOverview person={person} />}
      {tab === 'join' && person && <JoinParish person={person} kids={people.filter((c) => c.parentId === person.id && !c.deactivated)} />}

      {tab === 'letters' && person && <Letters me={person} local={people} onUnread={setLettersUnread} />}
      {(tab === 'chat' || tab === 'trunk' || tab === 'seedlings') && person && (
        <>
          {tab === 'seedlings' && role === 'youthLeader' && (
            <section className="card">
              <YouthApprovals people={people} leader={person} onApprove={(id) => { update(id, { approved: true, approvedBy: person.name }); logActivity(person.name, `Approved the ${parish.chat.youth.name} account of ${people.find((p) => p.id === id)?.name}`, 'approval'); }}
                onDecline={(id) => { update(id, { deactivated: true }); logActivity(person.name, `Declined the ${parish.chat.youth.name} account of ${people.find((p) => p.id === id)?.name}`, 'approval'); }} />
            </section>
          )}
          <div className="chat-layout">
            {chatRoom()}
            {room && can !== 'none' && <ChatRail room={room} people={people.filter((p) => p.home === parish.shortName && roomAccess(room, p) !== 'none')}
              onCommand={(text) => setDraft(text)} />}
          </div>
        </>
      )}

      {tab === 'family' && person && (
        <section className="card family-tab">
          <h2>{TAB_NAMES.family}</h2>
          <p className="small">The {parish.chat.youth.name} accounts you set up. You can see each one's activity and any reports, pause their chat or close the account.</p>
          {alerts.filter((a) => a.parentId === person.id && (a.to || []).includes('parent')).map((a, i) => (
            <p key={i} className="notice support" role="alert">
              <strong>Leaf:</strong> {a.who} wrote something in the chat that sounds like they may be going through something very hard: "{a.text}". The clergy have been told too. Please check on {a.who} now. If they are in danger, call 911, or call or text 988 (Suicide &amp; Crisis Lifeline).
            </p>
          ))}
          {children.map((c) => (
            <GuardianCard key={c.id} child={c} reports={reports.filter((r) => r.who === c.name)} sent={msgs.youth.filter((m) => m.by === c.id).length}
              onChange={(change) => update(c.id, change)} />
          ))}
          {!youthOpen() && <p className="small">{parish.chat.youth.name}, the youth chat for ages {parish.chat.youth.minAge} to {parish.chat.youth.maxAge}, is closed for now by the clergy. Youth accounts are kept, and the room opens again when the clergy turn it back on.</p>}
          <p className="small">To add another child, go to <button type="button" className="linklike" onClick={() => pick('profile')}>Profile settings</button>.</p>
        </section>
      )}

      {tab === 'profile' && person && (
        <>
        {(live || hasOffice(person)) && <TwoStep />}
        <section className="card profile-card">
          <div className="profile-head">
            <span className="profile-pic"><Avatar id={person.avatar} size={96} />{person.approved && <i className="online" title="Approved" />}</span>
            <div>
              <h2>{person.name} <span className={`role-tag r-${clergy ? 'clergy' : role}`}>{roleName(person)}</span></h2>
              <p><Icon name="pin" size={16} /> {person.home}{person.username && <span className="small"> · @{person.username}</span>}</p>
              <p><Icon name="calendar" size={16} /> Member since {formatDate(person.since, { month: 'short', year: 'numeric' })} <span className="small">· {memberFor(person.since).replace('Member for ', '')}</span></p>
            </div>
          </div>
          <h3><Icon name="user" size={20} /> Account overview</h3>
          <div className="overview">
            <button type="button" onClick={() => tabs.includes('chat') && pick('chat')}><Icon name="chat" size={26} /><strong>{parish.chat.networkName}</strong>
              <span className={access('network', person) !== 'none' ? 'ok' : ''}>{access('network', person) !== 'none' ? 'Active' : person.visiting ? `For ${parish.shortName} members` : !person.approved ? 'Waiting' : 'Not for your age'}</span></button>
            <button type="button" onClick={() => (tabs.includes('seedlings') ? pick('seedlings') : tabs.includes('family') && pick('family'))}><Icon name="sprout" size={26} /><strong>{parish.chat.youth.name}</strong>
              <span className={youthOpen() && (role !== 'member' || children.length) ? 'ok' : ''}>{!youthOpen() ? 'Closed for now' : role === 'youth' ? (person.approved ? 'Active' : 'Waiting') : role === 'youthLeader' ? 'Moderator' : clergy ? 'Moderator' : children.length ? 'Guardian' : 'Not joined'}</span></button>
            <div><Icon name="star" size={26} /><strong>Badges</strong><span>{badgesEarned(person.since, person.posts).length}</span></div>
            <div><Icon name="send" size={26} /><strong>Messages shared</strong><span>{person.posts.length}</span></div>
          </div>
          {person.posts.length > 0 && (
            <>
              <h3><Icon name="activity" size={20} /> Recent activity</h3>
              <ul className="activity">
                {[...person.posts].slice(-3).reverse().map((d, i) => <li key={i}><Icon name="chat" size={18} /><span>Shared in the chat</span><time>{formatDate(d, { month: 'short', day: 'numeric', year: 'numeric' })}</time></li>)}
                <li><Icon name="user" size={18} /><span>Joined {person.home}</span><time>{formatDate(person.since, { month: 'short', day: 'numeric', year: 'numeric' })}</time></li>
              </ul>
            </>
          )}
        </section>
        <section className="card profile">
          <h2>Profile settings</h2>
          {!person.approved && (
            <p className="notice">
              {person.parentId ? `Waiting for a youth leader at ${person.home} to approve this account.` : `Waiting for the clergy of ${person.home} to approve this account.`}
              {' '}<span className="small">To try it, sign out and sign in as {person.parentId ? 'Peter, the youth leader' : 'Fr. Sample Priest'}.</span>
            </p>
          )}
          {hasOffice(person) && <p className="notice">You're signed in as {roleName(person).toLowerCase()}. The <a href="#/admin"><strong>Parish office</strong></a> has the parts of the parish's work that are yours: {roleOf(person).office.includes('*') ? 'all of it' : roleOf(person).office.filter((x) => x !== 'home').map((x) => ({ inbox: 'the inbox', approve: 'approving members', news: 'announcements and events', services: 'services', people: 'people and roles', leaf: 'Leaf and prayers' }[x])).filter(Boolean).join(', ')}.</p>}

          <h3>Your badges</h3>
          <Badges person={person} />
          <p className="small">The icon beside your name in the chat shows how long you have been a member: {tenureBadge(person.since, new Date(), person.badgeYear).icon} {tenureBadge(person.since, new Date(), person.badgeYear).name}. Share in the chat during a membership year to earn that year's badge.</p>

          <fieldset className="avatars">
            <legend>Profile picture</legend>
            {AVATARS.map(([id, label]) => (
              <label key={id} className={person.avatar === id ? 'on' : ''} title={label}>
                <input type="radio" name="my-avatar" value={id} checked={person.avatar === id} onChange={() => update(person.id, { avatar: id })} />
                <Avatar id={id} size={64} />
                <span className="sr-only">{label}</span>
              </label>
            ))}
          </fieldset>
          <p className="small">Your new picture shows in the chat right away.</p>


          {adult && person.approved && (
            youthOpen()
              ? <>
                  {childAdded && <p className="notice" role="status">{childAdded}'s account was created and sent to a youth leader at {person.home} for approval. You can look after it under <button type="button" className="linklike" onClick={() => pick('family')}>{TAB_NAMES.family}</button>.</p>}
                  <details className="drop add-child-drop" open={addOpen} onToggle={(e) => setAddOpen((e.target as HTMLDetailsElement).open)}>
                    <summary aria-label={`Add a ${parish.chat.youth.name} account for your child`}>
                      <span className="seed-plus" aria-hidden="true"><Icon name="sprout" size={22} /><b>+</b></span>
                      <span>Add a {parish.chat.youth.name} account <span className="small">for your child, {parish.chat.youth.minAge}–{parish.chat.youth.maxAge}</span></span>
                    </summary>
                    <AddChild parent={person} taken={taken} onAdd={(child) => { if (!child.live) { const next = [...accounts, child]; setAccounts(next); saveAccounts(next); } else setAccounts(loadAccounts()); setChildAdded(child.name); setAddOpen(false); }} />
                  </details>
                </>
              : <p className="small">{parish.chat.youth.name}, the youth chat, is closed for now by the clergy, so new youth accounts can't be added.</p>
          )}
          <p><button type="button" className="btn outline-dark small-btn" onClick={signOut}>Sign out</button></p>
        </section>
        </>
      )}
      </Shell>
    </>
  );
}
