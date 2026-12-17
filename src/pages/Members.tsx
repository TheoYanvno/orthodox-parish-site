import { useEffect, useState } from 'react';
import parish from '../data/parish.json';
import Shell from './Shell';
import Icon from '../Icons';
import { access, ageOn } from '../lib/access';
import { alertRecipients, checkMessage } from '../lib/moderation';
import { askLeaf } from '../lib/leaf';
import { savedLanguage } from '../lib/language';
import { dailyPost, intercessionFor, reminders } from '../lib/daily';
import { badgesEarned, memberFor, membershipYear, badge, tenureBadge, loadMemberChanges, withChanges } from '../lib/membership';
import { formatDate } from '../lib/church';
import { checkChild } from '../lib/accounts';
import { supportResponse } from '../lib/support';
import Captcha from '../Captcha';
import { TermsDialog, termsApproved } from './Terms';
import { classify, scriptureAnswer } from '../lib/scripture';
import { addToInbox, loadInbox, onInboxChange, updateInbox } from '../lib/inbox';
import { SAMPLE_PASSWORD, hashPassword, onSessionChange, sessionId, setSession } from '../lib/session';
import { LeafAvatar, LeafText } from '../Leaf';

const d = (iso) => { const [y, m, dd] = iso.split('-').map(Number); return new Date(y, m - 1, dd); };
const thisYear = new Date().getFullYear();
const born = (age) => new Date(thisYear - age, 0, 1); // January 1, so the age is the same all year

// Every parish site in the network. One account signs in on any of them.
export const SITES = [parish.shortName, ...parish.nearby.map((p) => p.name.replace(/ (Orthodox )?(Church|Mission)$/, ''))];

// The four sample accounts anyone can sign in with (password "demo"), one for each kind of account:
// clergy, youth leader, member (a parent) and youth member. Each sees what that person sees on a real site.
export const SAMPLE = [
  { id: 'priest', username: 'frsample', role: 'clergy', name: 'Fr. Sample Priest', title: 'Priest', avatar: 'tree-5', home: SITES[0], birthdate: born(52), approved: true, since: d('2018-01-15'),
    posts: ['2018-03-01', '2019-03-01', '2020-03-01', '2021-03-01', '2022-03-01', '2023-03-01', '2024-03-01', '2025-03-01'].map(d) },
  { id: 'peter', username: 'peter', role: 'youthLeader', name: 'Peter', avatar: 'tree-2', title: 'Youth leader', home: SITES[0], birthdate: born(41), approved: true, youthLeader: true, since: d('2019-06-20'),
    posts: ['2019-08-01', '2020-09-12', '2021-07-04', '2022-08-21', '2023-05-14', '2024-10-27', '2025-11-30'].map(d) },
  { id: 'maria', username: 'maria', role: 'member', name: 'Maria', avatar: 'tree-3', home: SITES[0], birthdate: born(34), approved: true, since: d('2022-09-14'),
    posts: ['2022-10-02', '2023-11-19', '2024-12-01', '2025-10-05'].map(d) },
  { id: 'theodora', username: 'theodora', role: 'youth', name: 'Theodora', avatar: 'tree-1', home: SITES[0], birthdate: born(15), approved: true, parentId: 'maria', parentConsent: true, since: d('2025-09-07'),
    posts: ['2025-10-12'].map(d) },
];
export const ROLE_NAMES = { clergy: 'Clergy', youthLeader: 'Youth leader', member: 'Member', youth: 'Youth member' };

// Other people who appear in the chat (they can't be signed in as).
export const OTHERS = {
  bishop: { id: 'bishop', name: 'Bishop Sample', title: 'Bishop', avatar: 'tree-2', home: 'Sample Diocese', since: d('2018-01-15'), posts: [] },
  john: { id: 'john', name: 'John', avatar: 'tree-5', home: SITES[1], since: d('2021-01-10'), posts: ['2021-02-01', '2022-03-01', '2023-03-01', '2024-03-01', '2025-03-01'].map(d) },
  anna: { id: 'anna', name: 'Anna', avatar: 'tree-1', home: SITES[1], since: d('2024-05-05'), posts: ['2024-06-01', '2025-06-01'].map(d) },
  nicholas: { id: 'nicholas', name: 'Nicholas', avatar: 'tree-4', home: SITES[1], since: d('2025-02-01'), posts: ['2025-03-09'].map(d) },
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
const loadSampleState = () => {
  try {
    const raw = JSON.parse(localStorage.getItem(SAMPLE_STATE) || '{}');
    for (const v of Object.values(raw) as any[]) if (v.posts) v.posts = v.posts.map((p) => new Date(p));
    return raw;
  } catch { return {}; }
};
const saveSampleState = (state) => { try { localStorage.setItem(SAMPLE_STATE, JSON.stringify(state)); } catch { /* private window */ } };
export const saveAccounts = (list) => { try { localStorage.setItem(STORE, JSON.stringify(list)); } catch { /* private window: the demo still works */ } };

/** The signed-in person (a sample account or one made on this site), kept up to date as people sign in and out. */
export function useSignedIn() {
  const find = () => {
    const id = sessionId();
    const p = id ? [...SAMPLE, ...loadAccounts()].find((x) => x.id === id && !x.deactivated) : null;
    return p ? { ...p, ...(loadSampleState()[p.id] || {}) } : null; // with a new picture they chose, say
  };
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
  { id: 'network', name: `${parish.chat.networkName} (${parish.chat.adultMinAge}+)`, who: `Adults ${parish.chat.adultMinAge} and older from every parish in the network.` },
  { id: 'youth', name: `${parish.chat.youth.name} (${parish.chat.youth.minAge}–${parish.chat.youth.maxAge})`, who: `Members ${parish.chat.youth.minAge} to ${parish.chat.youth.maxAge} only; a parent sets up each account. No one ${parish.chat.adultMinAge} or older can join.` },
];

// Seedlings stays closed until the parish has a safeguarding policy, verified parent consent and screened moderators.
const youthOpen = () => Boolean(parish.features?.youth);
const roomsOpen = () => ALL_ROOMS.filter((r) => r.id !== 'youth' || youthOpen());

const START = {
  network: [
    { by: 'maria', text: 'Is anyone driving to the Vespers at Holy Apostles on Saturday?' },
    { by: 'john', text: "I can bring you. Let's meet in the parish parking lot after Liturgy on Sunday and plan it there." },
    { by: 'priest', text: 'Thank you, John. Everyone is welcome at the Vespers on Saturday, and there will be confession afterward.' },
    { by: 'bishop', text: 'The blessing of the Lord be upon all of you. I look forward to visiting your parishes this spring.' },
  ],
  youth: [
    { by: 'nicholas', text: 'Who is going to the youth retreat in February?' },
    { by: 'anna', text: 'Me! Our parish is renting a van.' },
    { by: 'theodora', text: "I'm going too! Can we sing in the choir at the retreat Liturgy?" },
  ],
};

// The chat as this browser last saw it (the real site keeps it on the server for everyone).
const CHAT = 'parish-demo-chat';
const loadChat = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(CHAT) || 'null');
    return saved && saved.network && saved.youth ? saved : START;
  } catch { return START; }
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
        <li><strong>Privacy:</strong> {child.name}'s messages are seen only by {parish.chat.youth.name} members and the screened youth leaders, never outside the network. {child.name} can talk to the safeguarding team in confidence with /concern.</li>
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

// Signing in with a username and password. The four sample accounts use the password "demo".
function SignIn({ people, onSignIn }: { people: any[]; onSignIn: (id: string) => void }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    const name = username.trim().toLowerCase().replace(/^@/, '');
    const p = people.find((x) => x.username === name && !x.deactivated);
    const ok = p && (SAMPLE.some((s) => s.id === p.id) ? password === SAMPLE_PASSWORD : p.passwordHash === await hashPassword(name, password));
    if (!ok) { setError("That username and password don't match. Try again."); return; }
    setError('');
    onSignIn(p.id);
  };
  return (
    <div className="signin">
      <form className="stack-form" onSubmit={submit}>
        <label>Username<input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" required /></label>
        <label>Password<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required /></label>
        {error && <p className="notice warn">{error}</p>}
        <button className="btn gold" type="submit">Sign in</button>
      </form>
      <aside className="sample-accounts">
        <h3>Try a sample account</h3>
        <p className="small">Each shows what that person sees. The password for all four is <strong>{SAMPLE_PASSWORD}</strong>.</p>
        <ul>
          {SAMPLE.map((s) => (
            <li key={s.id}>
              <button type="button" onClick={() => { setUsername(s.username); setPassword(SAMPLE_PASSWORD); setError(''); }}>
                <Avatar id={s.avatar} size={36} />
                <span><strong>{ROLE_NAMES[s.role]}</strong><br /><span className="small">{s.name} · @{s.username}</span></span>
              </button>
            </li>
          ))}
        </ul>
      </aside>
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
      <label>Home parish
        <select value={form.home} onChange={set('home')}>{SITES.map((s) => <option key={s}>{s}</option>)}</select>
      </label>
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
      <p className="small">Next, the terms and agreements open for you to read and accept. Then your account goes to the clergy of your home parish for approval.</p>
      {showTerms && <TermsDialog home={form.home} onAccept={accept} onCancel={() => setShowTerms(false)} />}
      <p className="small">Demo: the account stays in this browser only. On a real site, your home parish approves it and confirms your age, and nothing is shared outside the network.</p>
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
    onAdd({
      id: `child-${Date.now()}`, name: f.name.trim(), username: f.username.trim().toLowerCase(), birthdate, avatar: f.avatar,
      home: parent.home, parentId: parent.id, parentConsent: true, approved: false, since: new Date(), posts: [],
      passwordHash: await hashPassword(f.username, f.password),
    });
    setF({ name: '', username: '', password: '', confirm: '', birthdate: '', avatar: 'tree-4', agree: false });
  };
  return (
    <form className="stack-form add-child" onSubmit={submit}>
      <h3>Add a youth account ({parish.chat.youth.minAge}–{parish.chat.youth.maxAge})</h3>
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


/** Leaf shares a prayer request in the network chat without the person's name (used from the Parish office). */
export function shareInChat(request: string) {
  const chat = loadChat();
  const next = { ...chat, network: [...chat.network, { by: 'leaf', text: `🙏 **A member asks for your prayers:** ${request}\n\n${intercessionFor(request)}` }] };
  try { localStorage.setItem(CHAT, JSON.stringify(next)); } catch { /* private window */ }
}

// The tabs each kind of account sees on the Account page.
type TabId = 'signin' | 'create' | 'chat' | 'seedlings' | 'family' | 'profile' | 'office';
const TAB_NAMES: Record<TabId, string> = {
  signin: 'Sign in', create: 'Create an account', chat: `${parish.chat.networkName} chat`, seedlings: `${parish.chat.youth.name} chat`,
  family: `My ${parish.chat.youth.name}`, profile: 'Profile settings', office: 'Parish office',
};
export function accountTabs(person: any, people: any[]): TabId[] {
  if (!person) return ['signin', 'create'];
  const role = person.role || (person.parentId ? 'youth' : 'member');
  const hasChildren = people.some((c) => c.parentId === person.id);
  if (role === 'youth') return [...(youthOpen() ? ['seedlings' as TabId] : []), 'profile'];
  const tabs: TabId[] = ['chat'];
  if ((role === 'youthLeader' || role === 'clergy') && youthOpen()) tabs.push('seedlings');
  if (hasChildren) tabs.push('family');
  tabs.push('profile');
  if (role === 'clergy') tabs.push('office');
  return tabs;
}
const TAB_ICONS: Record<TabId, string> = { signin: 'user', create: 'edit', chat: 'chat', seedlings: 'sprout', family: 'family', profile: 'gear', office: 'door' };
const tabFromHash = () => (typeof window === 'undefined' ? '' : window.location.hash.replace(/^#\/?/, '').split('?')[0].split('/')[1] || '') as TabId;

function HowItWorks() {
  return (
    <>
      <h2>How membership works</h2>
      <ul className="list">
        <li><strong>One account for the whole network:</strong> create it once, choose your home parish, and sign in on any parish's site.</li>
        <li><strong>Approved by your parish:</strong> the clergy of your home parish approve each adult account and confirm the member's age. {parish.chat.youth.name} accounts ({parish.chat.youth.minAge} to {parish.chat.youth.maxAge}) are made by a parent or guardian from their own Profile settings and approved by a youth leader. Teens can't sign themselves up, and there are no accounts under {parish.chat.youth.minAge}.</li>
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
        <li><strong>Adults {parish.chat.adultMinAge}+ only</strong> in {parish.chat.networkName}, the network chat; <strong>{parish.chat.youth.minAge} to {parish.chat.youth.maxAge} only</strong> in {parish.chat.youth.name}, where no adult can post.</li>
        <li><strong>Youth leaders and clergy</strong>, screened under the diocese's safe-environment policy, can read {parish.chat.youth.name} and remove messages.</li>
        <li><strong>Ask Leaf:</strong> start a message with "@Leaf" to ask about service times, directions, fasting or Scripture. Leaf also introduces new members, posts a prayer and the saint of the day each morning, and reminds the room of services, feasts and events coming up.</li>
        <li><strong>Commands:</strong> /help, /resources, /study, /rules, /new, /report (flag the last message for a moderator), /prayer (share a prayer request with the room), /anonymous (Leaf shares your prayer request without your name, with a prayer), /private (send a prayer request to the clergy only), /concern (tell the safeguarding team about something that worried you, in confidence) and /language (show the site in another language).</li>
      </ul>
    </>
  );
}

export default function Members() {
  const [accounts, setAccounts] = useState(loadAccounts);
  const changes = loadMemberChanges(); // titles and badges set by the parish office
  const [sampleState, setSampleState] = useState(loadSampleState); // e.g. a sample youth account a parent paused
  const people = [...SAMPLE.map((x) => ({ ...x, ...sampleState[x.id] })), ...accounts].map((x) => withChanges(x, changes));
  const [who, setWhoState] = useState<string | null>(sessionId);
  useEffect(() => onSessionChange(() => setWhoState(sessionId())), []);
  const setWho = (id: string | null) => setSession(id);
  const [site, setSite] = useState(SITES[0]);
  const [wanted, setWanted] = useState<TabId>(tabFromHash);
  const [msgs, setMsgs] = useState(loadChat);
  useEffect(() => { try { localStorage.setItem(CHAT, JSON.stringify(msgs)); } catch { /* private window */ } }, [msgs]);
  const [draft, setDraft] = useState('');
  const [verdict, setVerdict] = useState(null);
  const [greeted, setGreeted] = useState({});
  const [dailyDone, setDailyDone] = useState({});
  const [justCreated, setJustCreated] = useState<string | null>(null); // the home parish of an account just sent for approval
  const [childAdded, setChildAdded] = useState<string | null>(null);
  // Reports, alerts, private prayer requests and concerns go to the shared inbox, for whoever should see them.
  const [inbox, setInbox] = useState(loadInbox);
  useEffect(() => onInboxChange(() => setInbox(loadInbox())), []);
  const alerts = inbox.filter((i) => i.kind === 'alert' || i.kind === 'contact');

  const person = people.find((p) => p.id === who) || null; // null: no one is signed in
  const age = person ? ageOn(person.birthdate) : 0;
  const role = person?.role || (person?.parentId ? 'youth' : 'member');
  const tabs = accountTabs(person, people);
  const tab: TabId = tabs.includes(wanted) ? wanted : tabs[0];
  const pick = (id: TabId) => {
    setWanted(id);
    setVerdict(null);
    try { history.replaceState(null, '', `#/account/${id}`); } catch { /* the tab still changes */ }
  };
  useEffect(() => { // a link to #/account/profile, or the back button, picks the tab
    const onHash = () => { const t = tabFromHash(); if (t) setWanted(t); };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  const room = tab === 'seedlings' ? 'youth' : tab === 'chat' ? 'network' : null;
  // The clergy can read the youth room as moderators, like the youth leaders.
  const can = person && room ? access(room, { ...person, youthLeader: person.youthLeader || role === 'clergy' }) : 'none';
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

  // Once a day in each room, Leaf posts the day's prayer and saint, and reminders of services and feasts coming up.
  useEffect(() => {
    if (!room) return;
    const now = new Date();
    const key = `${room}-${now.toDateString()}`;
    if (can === 'none' || dailyDone[key]) return;
    setDailyDone((d) => ({ ...d, [key]: true }));
    const posts = [dailyPost(now), ...reminders(now)].map((text) => ({ by: 'leaf', text }));
    setMsgs((m) => ({ ...m, [room]: [...m[room], ...posts] }));
  }, [room, can]);

  // Leaf introduces each new member to the room the first time they open it, and welcomes others back.
  useEffect(() => {
    const key = `${who}-${room}`;
    if (!room || !person || can !== 'post' || greeted[key]) return;
    setGreeted((g) => ({ ...g, [key]: true }));
    const title = person.title ? `, ${person.title},` : '';
    const text = person.posts.length === 0
      ? `🌿 Please welcome our new member, **${person.name}**${title} from ${person.home}! ${person.name}, I'm Leaf. I help keep this room kind and Christ-centered. Say hello and share your first message to earn your Mustard Seed badge 🌱. Type /help to see what I can do.`
      : `Welcome back, ${person.name}${title} from ${person.home}! Type /help to see what I can do.`;
    setMsgs((m) => ({ ...m, [room]: [...m[room], { by: 'leaf', text }] }));
  }, [who, room, can]);

  // Leaf shares a prayer request with the room without the person's name, and offers a prayer with it.
  const anonymousPost = (request: string) => ({ by: 'leaf', text: `🙏 **A member asks for your prayers:** ${request}\n\n${intercessionFor(request)}` });

  const send = (e) => {
    e.preventDefault();
    if (!draft.trim() || !room) return;
    const v = checkMessage(draft);
    setVerdict(v.allowed ? null : v);
    if (v.allowed) {
      const text = draft.trim();
      let added;
      let shared = false;
      if (text.startsWith('/')) {
        // Commands: /help, /resources, /study, /rules, /new, /report, /prayer, /anonymous, /private, /language
        const reply = askLeaf(text);
        if (reply.command === '/report') {
          const last = [...msgs[room]].reverse().find((m) => m.by !== 'leaf' && m.by !== who);
          addToInbox({ kind: 'report', who: person.name, from: person.name, home: person.home, room, category: 'reported by a member', about: last ? `${everyone[last.by]?.name}: "${last.text}"` : '', text: last ? last.text : '' });
          added = [{ by: 'leaf', text: reply.text }];
        } else if (reply.command === '/concern') {
          // Confidential: only the safeguarding team sees it. Not the room, other members or the person's parents.
          if (reply.rest) addToInbox({ kind: 'concern', who: person.name, from: person.name, home: person.home, room, text: reply.rest });
          added = [{ by: 'leaf', only: who, text: reply.rest ? reply.text : 'Type what worried you after the command, for example: /concern someone asked me to talk on another app. Only the safeguarding team will see it.' }];
        } else if (reply.command === '/private') {
          // Private requests never appear in the room: only the clergy see them, and only the sender sees Leaf's reply.
          if (reply.rest) addToInbox({ kind: 'private', who: person.name, from: person.name, home: person.home, text: reply.rest });
          added = [{ by: 'leaf', only: who, text: reply.rest ? reply.text : "Type your request after the command, for example: /private for my father, who is in the hospital" }];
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
        const q = text.match(/^@?leaf\b[,:]?\s*(.*)$/i);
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
      if (shared) {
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

  const remove = (i) => setMsgs({ ...msgs, [room]: msgs[room].filter((_, j) => j !== i) });

  const create = (account) => {
    const next = [...accounts, account];
    setAccounts(next);
    saveAccounts(next);
    setWho(account.id); // signed in to the new account, which waits for approval
    pick('profile');
    setJustCreated(account.home);
  };

  const signOut = () => { setWho(null); setVerdict(null); setJustCreated(null); pick('signin'); };

  // One chat room: the Branches chat (network) or the Seedlings chat (youth).
  const chatRoom = () => {
    const info = ALL_ROOMS.find((r) => r.id === room);
    const readers = new Set([...people.filter((p) => access(room, { ...p, youthLeader: p.youthLeader || p.role === 'clergy' }) !== 'none').map((p) => p.id),
      ...msgs[room].map((m) => m.by).filter((b) => b !== 'leaf')]);
    const roomMembers = readers.size;
    const moderatorReports = reports.filter((r) => r.room === room);
    return (
      <section className="card chat-box">
        <header className="room-head">
          <span className="room-icon"><Icon name={room === 'youth' ? 'sprout' : 'chat'} size={24} /></span>
          <div><h2>{info.name}</h2><p className="small">{info.who}</p></div>
          <span className="room-count" title="Members who can read this room"><Icon name="people" size={18} /> {roomMembers} members</span>
        </header>
        {can === 'none' ? (
          <p className="notice">
            {!person.approved ? (person.parentId ? 'Your account is waiting for a youth leader to approve it.' : 'Your account is waiting for the clergy to approve it.')
              : person.paused ? 'Your parent or guardian has paused your chat for now.'
              : room === 'network' ? `This room is for adults ${parish.chat.adultMinAge} and older.`
              : `This room is for members ${parish.chat.youth.minAge} to ${parish.chat.youth.maxAge} with a parent's consent. No one ${parish.chat.adultMinAge} or older can join.`}
          </p>
        ) : (
          <>
            {can === 'monitor' && <p className="notice">You are {role === 'clergy' ? 'clergy' : 'a youth leader'}: you can read this room and remove messages, but you cannot post here.</p>}
            <ul className="chat">
              {msgs[room].map((m, i) => {
                if (m.only && m.only !== who) return null;
                const p = everyone[m.by];
                return (
                  <li key={i} className={`msg ${m.by === 'leaf' ? 'leaf-line' : ''} ${m.by === who ? 'mine' : ''}`}>
                    {m.by === 'leaf' ? <LeafAvatar size={42} /> : <Avatar id={p?.avatar} size={42} />}
                    <div className="msg-body">
                      {m.by === 'leaf'
                        ? <strong className="who">Leaf <span className="from">· parish helper</span></strong>
                        : <strong className="who">{p?.name}{p?.title && <span className={`title-tag t-${p.title.toLowerCase().replace(/ /g, '-')}`}>{p.title}</span>} <span className="from">· {p?.home} · {p && memberFor(p.since).replace('Member for ', '')}</span> {p && <Tenure person={p} />}</strong>}
                      {m.by === 'leaf' ? <div><LeafText text={m.text} /></div> : <p>{m.text}</p>}
                    </div>
                    {can === 'monitor' && m.by !== 'leaf' && <button className="remove" type="button" onClick={() => remove(i)}>Remove</button>}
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
        {role === 'clergy' && <p className="small">Reports, safety alerts and private prayer requests from this room go to the <a href="#/admin">Parish office</a> inbox.</p>}
        <details className="chat-help"><summary>How the chat is kept safe, and Leaf's commands</summary><SafetyList /></details>
      </section>
    );
  };

  const children = person ? people.filter((c) => c.parentId === person.id) : [];
  const adult = person && age >= parish.chat.adultMinAge && !person.parentId;

  return (
    <>
      <Shell title={person ? 'My account' : 'Account'} symbol="user"
        lead={person ? `Signed in as ${person.name} (${ROLE_NAMES[role] || 'Member'}). One account works on every parish site in the network.` : 'Sign in, or create one account for every parish in the network: members-only, moderated chat with Orthodox Christians at neighboring parishes.'}
        items={[
          ...tabs.map((id) => ({ id, label: TAB_NAMES[id], icon: TAB_ICONS[id], ...(id === 'office' ? { href: '#/admin' } : {}) })),
          ...(person ? [{ id: 'signout', label: 'Sign out', icon: 'door' }] : []),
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

      {(tab === 'chat' || tab === 'seedlings') && person && (
        <>
          {tab === 'seedlings' && role === 'youthLeader' && (
            <section className="card">
              <YouthApprovals people={people} leader={person} onApprove={(id) => update(id, { approved: true, approvedBy: person.name })} onDecline={(id) => update(id, { deactivated: true })} />
            </section>
          )}
          {chatRoom()}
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
        <section className="card profile-card">
          <div className="profile-head">
            <span className="profile-pic"><Avatar id={person.avatar} size={96} />{person.approved && <i className="online" title="Approved" />}</span>
            <div>
              <h2>{person.name} <span className={`role-tag r-${role}`}>{person.title || ROLE_NAMES[role] || 'Member'}</span></h2>
              <p><Icon name="pin" size={16} /> {person.home}{person.username && <span className="small"> · @{person.username}</span>}</p>
              <p><Icon name="calendar" size={16} /> Member since {formatDate(person.since, { month: 'short', year: 'numeric' })} <span className="small">· {memberFor(person.since).replace('Member for ', '')}</span></p>
            </div>
          </div>
          <h3><Icon name="user" size={20} /> Account overview</h3>
          <div className="overview">
            <button type="button" onClick={() => tabs.includes('chat') && pick('chat')}><Icon name="chat" size={26} /><strong>{parish.chat.networkName}</strong>
              <span className={access('network', person) !== 'none' ? 'ok' : ''}>{access('network', person) !== 'none' ? 'Active' : !person.approved ? 'Waiting' : 'Not for your age'}</span></button>
            <button type="button" onClick={() => (tabs.includes('seedlings') ? pick('seedlings') : tabs.includes('family') && pick('family'))}><Icon name="sprout" size={26} /><strong>{parish.chat.youth.name}</strong>
              <span className={youthOpen() && (role !== 'member' || children.length) ? 'ok' : ''}>{!youthOpen() ? 'Closed for now' : role === 'youth' ? (person.approved ? 'Active' : 'Waiting') : role === 'youthLeader' ? 'Moderator' : role === 'clergy' ? 'Moderator' : children.length ? 'Guardian' : 'Not joined'}</span></button>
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
          {role === 'clergy' && <p className="notice">You're signed in as clergy. The <a href="#/admin"><strong>Parish office</strong></a> is where you approve accounts, see prayer requests and safety alerts, and update the site.</p>}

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

          <div className="site-bar">
            <span>You are on the website of</span>
            <select value={site} onChange={(e) => setSite(e.target.value)} aria-label="Parish site">{SITES.map((s) => <option key={s}>{s}</option>)}</select>
            <span className="small">Switch parishes: you stay signed in, because one account works on every parish site.</span>
          </div>

          {adult && person.approved && (
            youthOpen()
              ? <>
                  {childAdded && <p className="notice" role="status">{childAdded}'s account was created and sent to a youth leader at {person.home} for approval. You can look after it under <button type="button" className="linklike" onClick={() => pick('family')}>{TAB_NAMES.family}</button>.</p>}
                  <AddChild parent={person} taken={taken} onAdd={(child) => { const next = [...accounts, child]; setAccounts(next); saveAccounts(next); setChildAdded(child.name); }} />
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
