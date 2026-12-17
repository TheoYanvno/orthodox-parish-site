import { useEffect, useState } from 'react';
import parish from '../data/parish.json';
import PageHead from './PageHead';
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
import { LeafAvatar, LeafText } from '../Leaf';

const d = (iso) => { const [y, m, dd] = iso.split('-').map(Number); return new Date(y, m - 1, dd); };
const thisYear = new Date().getFullYear();
const born = (age) => new Date(thisYear - age, 0, 1); // January 1, so the age is the same all year

// Every parish site in the network. One account signs in on any of them.
export const SITES = [parish.shortName, ...parish.nearby.map((p) => p.name.replace(/ (Orthodox )?(Church|Mission)$/, ''))];

// Sample members for the demo, with the dates they joined and shared in the chat.
export const SAMPLE = [
  { id: 'maria', name: 'Maria', avatar: 'tree-3', home: SITES[0], birthdate: born(34), approved: true, since: d('2022-09-14'),
    posts: ['2022-10-02', '2023-11-19', '2024-12-01', '2025-10-05'].map(d) },
  { id: 'nicholas', name: 'Nicholas', avatar: 'tree-4', home: SITES[1], birthdate: born(15), approved: true, parentConsent: true, since: d('2025-02-01'),
    posts: ['2025-03-09'].map(d) },
  { id: 'peter', name: 'Peter', avatar: 'tree-2', title: 'Youth leader', home: SITES[0], birthdate: born(41), approved: true, youthLeader: true, since: d('2019-06-20'),
    posts: ['2019-08-01', '2020-09-12', '2021-07-04', '2022-08-21', '2023-05-14', '2024-10-27', '2025-11-30'].map(d) },
];
export const OTHERS = {
  bishop: { id: 'bishop', name: 'Bishop Sample', title: 'Bishop', avatar: 'tree-2', home: 'Sample Diocese', since: d('2018-01-15'), posts: [] },
  priest: { id: 'priest', name: 'Fr. Sample Priest', title: 'Priest', avatar: 'tree-5', home: SITES[0], since: d('2018-01-15'), posts: ['2018-03-01', '2019-03-01', '2020-03-01', '2021-03-01', '2022-03-01', '2023-03-01', '2024-03-01', '2025-03-01'].map(d) },
  john: { id: 'john', name: 'John', avatar: 'tree-5', home: SITES[1], since: d('2021-01-10'), posts: ['2021-02-01', '2022-03-01', '2023-03-01', '2024-03-01', '2025-03-01'].map(d) },
  anna: { id: 'anna', name: 'Anna', avatar: 'tree-1', home: SITES[1], since: d('2024-05-05'), posts: ['2024-06-01', '2025-06-01'].map(d) },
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
const saveAccounts = (list) => { try { localStorage.setItem(STORE, JSON.stringify(list)); } catch { /* private window: the demo still works */ } };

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
  ],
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

function CreateAccount({ onCreate }) {
  const [form, setForm] = useState({ name: '', email: '', birthdate: '', home: SITES[0], avatar: 'tree-1', parentEmail: '', consent: false, rules: false, website: '' });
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
    if (!checkMessage(form.name).allowed) { setError('Please choose a different name.'); return; }
    // Bot checks: the hidden "website" box stays empty for people, the form takes people a few seconds, and the
    // captcha must pass. The live server checks the captcha token again with Cloudflare.
    if (form.website || Date.now() - opened < 3000) { setError('Something went wrong. Please wait a moment and try again.'); return; }
    if (!captcha) { setError('Please complete the "are you a person?" check.'); return; }
    setError('');
    setShowTerms(true); // the terms open; the account is made only when they accept
  };
  const accept = () => {
    setShowTerms(false);
    onCreate({
      id: `new-${Date.now()}`, name: form.name.trim(), email: form.email, home: form.home, avatar: form.avatar, birthdate: new Date(`${form.birthdate}T12:00`),
      approved: false, since: new Date(), posts: [], termsAccepted: { version: parish.terms.version, on: new Date().toISOString() },
    });
  };

  return (
    <form className="stack-form" onSubmit={submit}>
      <label>Name shown in the chat<input value={form.name} onChange={set('name')} required maxLength={40} /></label>
      <label>Email<input type="email" value={form.email} onChange={set('email')} required /></label>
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
      <p className="small">Next, the <a href="#/terms" target="_blank" rel="noopener">terms and agreements</a> open for you to read and accept. Then your account goes to the clergy of your home parish for approval.</p>
      {showTerms && <TermsDialog home={form.home} onAccept={accept} onCancel={() => setShowTerms(false)} />}
      <p className="small">Demo: the account stays in this browser only. On a real site, your home parish approves it and confirms your age, and nothing is shared outside the network.</p>
    </form>
  );
}

function AddChild({ parent, taken, onAdd }) {
  const [f, setF] = useState({ name: '', username: '', password: '', confirm: '', birthdate: '', avatar: 'tree-4', agree: false });
  const [problems, setProblems] = useState([]);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const submit = (e) => {
    e.preventDefault();
    const birthdate = f.birthdate ? new Date(`${f.birthdate}T12:00`) : null;
    const p = checkChild({ ...f, birthdate }, new Date(), taken, parish.chat.youth.minAge, parish.chat.youth.maxAge);
    if (!f.name.trim()) p.unshift("Add the child's first name.");
    else if (!checkMessage(f.name).allowed || !checkMessage(f.username).allowed) p.unshift('Please choose a different name.');
    if (!f.agree) p.push('Please confirm you are the parent or guardian.');
    setProblems(p);
    if (p.length) return;
    onAdd({
      id: `child-${Date.now()}`, name: f.name.trim(), username: f.username.trim().toLowerCase(), birthdate, avatar: f.avatar,
      home: parent.home, parentId: parent.id, parentConsent: true, approved: false, since: new Date(), posts: [],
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
      <label className="check"><input type="checkbox" checked={f.agree} onChange={set('agree')} /> <span>I am this child's parent or legal guardian. I agree to the <a href="#/terms" target="_blank" rel="noopener">terms and agreements</a> for them, including the guardian's agreement, and I consent to them joining {parish.chat.youth.name}.</span></label>
      {problems.length > 0 && <ul className="notice warn">{problems.map((p) => <li key={p}>{p}</li>)}</ul>}
      <button className="btn gold" type="submit">Create youth account</button>
      <p className="small">Your child signs in with this username and password. The account is linked to yours, and {parent.home} approves it before your child can chat. Demo: the password is not saved anywhere; on a real site only a scrambled (hashed) copy is kept.</p>
    </form>
  );
}

export default function Members() {
  const [accounts, setAccounts] = useState(loadAccounts);
  const changes = loadMemberChanges(); // titles and badges set by the parish office
  const people = [...SAMPLE, ...accounts].map((x) => withChanges(x, changes));
  const [who, setWho] = useState('maria');
  const [site, setSite] = useState(SITES[0]);
  const [tab, setTab] = useState('signin');
  const [room, setRoom] = useState('network');
  const [msgs, setMsgs] = useState(START);
  const [draft, setDraft] = useState('');
  const [verdict, setVerdict] = useState(null);
  const [reports, setReports] = useState([]);
  const [greeted, setGreeted] = useState({});
  const [privateRequests, setPrivateRequests] = useState([]);
  const [dailyDone, setDailyDone] = useState({});
  const [justCreated, setJustCreated] = useState<string | null>(null); // the home parish of an account just sent for approval
  const [concerns, setConcerns] = useState([]); // /concern: seen only by the safeguarding team
  const [alerts, setAlerts] = useState([]); // messages about self-harm, for the clergy (and a youth member's parent)

  const person = people.find((p) => p.id === who) || SAMPLE[0];
  const age = ageOn(person.birthdate);
  const can = access(room, person);
  const everyone = { ...Object.fromEntries(Object.values(OTHERS).map((o) => [o.id, withChanges(o, changes)])), ...Object.fromEntries(people.map((p) => [p.id, p])) };

  const update = (id, change) => {
    const next = accounts.map((a) => (a.id === id ? { ...a, ...change } : a));
    setAccounts(next);
    saveAccounts(next);
  };

  // Once a day in each room, Leaf posts the day's prayer and saint, and reminders of services and feasts coming up.
  useEffect(() => {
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
    if (can !== 'post' || greeted[key]) return;
    setGreeted((g) => ({ ...g, [key]: true }));
    const title = person.title ? `, ${person.title},` : '';
    const text = person.posts.length === 0
      ? `🌿 Please welcome our new member, **${person.name}**${title} from ${person.home}! ${person.name}, I'm Leaf. I help keep this room kind and Christ-centered. Say hello and share your first message to earn your Mustard Seed badge 🌱. Type /help to see what I can do.`
      : `Welcome back, ${person.name}${title} from ${person.home}! Type /help to see what I can do.`;
    setMsgs((m) => ({ ...m, [room]: [...m[room], { by: 'leaf', text }] }));
  }, [who, room, can]);

  // Leaf shares a prayer request with the room without the person's name, and offers a prayer with it.
  const anonymousPost = (request: string) => ({ by: 'leaf', text: `🙏 **A member asks for your prayers:** ${request}\n\n${intercessionFor(request)}` });
  const shareAnonymously = (request: string, inRoom = room) => {
    setMsgs((m) => ({ ...m, [inRoom]: [...m[inRoom], anonymousPost(request)] }));
  };

  const send = (e) => {
    e.preventDefault();
    if (!draft.trim()) return;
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
          setReports([{ room, who: person.name, category: 'reported by a member', about: last ? `${everyone[last.by]?.name}: "${last.text}"` : '' }, ...reports]);
          added = [{ by: 'leaf', text: reply.text }];
        } else if (reply.command === '/concern') {
          // Confidential: only the safeguarding team sees it. Not the room, other members or the person's parents.
          if (reply.rest) setConcerns([{ who: person.name, home: person.home, room, text: reply.rest, at: new Date() }, ...concerns]);
          added = [{ by: 'leaf', only: who, text: reply.rest ? reply.text : 'Type what worried you after the command, for example: /concern someone asked me to talk on another app. Only the safeguarding team will see it.' }];
        } else if (reply.command === '/private') {
          // Private requests never appear in the room: only the clergy see them, and only the sender sees Leaf's reply.
          if (reply.rest) setPrivateRequests([{ who: person.name, home: person.home, text: reply.rest }, ...privateRequests]);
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
        if (accounts.some((a) => a.id === who)) update(who, { posts });
        else SAMPLE.find((s) => s.id === who).posts = posts;
        if (!hadIt) {
          const b = badge(year);
          added.push({ by: 'leaf', text: `${b.icon} ${person.name} earned the **${b.name}** badge for year ${year} in the chat! *${b.verse}*` });
        }
      }
      setMsgs({ ...msgs, [room]: [...msgs[room], ...added] });
    } else if (v.action !== 'block') {
      setReports([{ room, who: person.name, category: v.category }, ...reports]);
      const youth = age < parish.chat.adultMinAge;
      const parent = person.parentId && people.find((x) => x.id === person.parentId);
      const to = alertRecipients(v.category, youth, Boolean(parent));
      if (to.length) setAlerts([{ who: person.name, home: person.home, room, text: draft.trim(), to, parentId: parent?.id, parentName: parent?.name, at: new Date() }, ...alerts]);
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
    setWho(account.id);
    setTab('signin');
    setJustCreated(account.home);
  };

  return (
    <>
      <PageHead title="Members" lead="One account for every parish in the network: members-only, moderated chat rooms where parishioners get to know Orthodox Christians at neighboring parishes." icon="boris-gleb" symbol="people" />
      {justCreated && <p className="notice" role="status">Thank you! Your account was created and sent to the clergy of {justCreated} for approval. You can look around now, and you can chat once they approve it.</p>}

      <section className="card">
        <div className="site-bar">
          <span>Demo: you are on the website of</span>
          <select value={site} onChange={(e) => setSite(e.target.value)} aria-label="Parish site">{SITES.map((s) => <option key={s}>{s}</option>)}</select>
          <span className="small">Switch parishes: you stay signed in, because one account works on every parish site.</span>
        </div>
        <div className="switch" role="tablist">
          <button type="button" className={tab === 'signin' ? 'on' : ''} onClick={() => setTab('signin')}>Sign in</button>
          <button type="button" className={tab === 'create' ? 'on' : ''} onClick={() => setTab('create')}>Create an account</button>
        </div>
        {tab === 'create' ? (termsApproved() ? <CreateAccount onCreate={create} /> : (
          <p className="notice">New accounts open once the clergy have reviewed and approved the <a href="#/terms">terms and agreements</a> on the parish office page.</p>
        )) : (
          <>
            <p className="small">Choose an account to sign in as (demo):</p>
            <div className="switch" role="group" aria-label="Demo account">
              {people.map((p) => (
                <button key={p.id} type="button" className={who === p.id ? 'on' : ''} onClick={() => { setWho(p.id); setVerdict(null); }}>
                  {p.name}{p.title ? ` (${p.title.toLowerCase()})` : ''}{p.id.startsWith('new-') ? ' (yours)' : ''}{p.username ? ` (@${p.username})` : ''}
                </button>
              ))}
            </div>
            <div className="profile">
              <div className="profile-head">
                <Avatar id={person.avatar} size={84} />
                <div>
                <h2>{person.name}{person.title && <span className={`title-tag t-${person.title.toLowerCase().replace(/ /g, '-')}`}>{person.title}</span>}</h2>
                <p>Home parish: <strong>{person.home}</strong>{site !== person.home && <span className="small"> · signed in on the {site} website</span>}</p>
                <p>{memberFor(person.since)} · joined {formatDate(person.since, { month: 'long', year: 'numeric' })} · age {age}</p>
                <Badges person={person} />
                </div>
              </div>
              {person.approved && age >= parish.chat.adultMinAge && !person.youthLeader && (
                <div className="family">
                  <h3>Your family</h3>
                  {alerts.filter((a) => a.parentId === person.id && a.to.includes('parent')).map((a, i) => (
                    <p key={i} className="notice support" role="alert">
                      <strong>Leaf:</strong> {a.who} wrote something in the chat that sounds like they may be going through something very hard: "{a.text}". The clergy have been told too. Please check on {a.who} now. If they are in danger, call 911, or call or text 988 (Suicide &amp; Crisis Lifeline).
                    </p>
                  ))}
                  {people.filter((c) => c.parentId === person.id).length === 0 && <p className="small">No youth accounts yet.</p>}
                  {people.filter((c) => c.parentId === person.id).map((c) => (
                    <GuardianCard key={c.id} child={c} reports={reports.filter((r) => r.who === c.name)} sent={msgs.youth.filter((m) => m.by === c.id).length}
                      onChange={(change) => update(c.id, change)} />
                  ))}
                  {!youthOpen() && <p className="small">{parish.chat.youth.name}, the youth chat for ages {parish.chat.youth.minAge} to {parish.chat.youth.maxAge}, is closed for now by the clergy. Youth accounts are kept, and the room opens again when the clergy turn it back on.</p>}
                  {youthOpen() && <AddChild parent={person} taken={new Set(people.map((p) => p.username).filter(Boolean))} onAdd={(child) => { const next = [...accounts, child]; setAccounts(next); saveAccounts(next); }} />}
                </div>
              )}
              {!person.approved && (
                <div className="notice">
                  {/* Youth (Seedlings) accounts are approved by a youth leader; adult accounts by the clergy. */}
                  {person.parentId
                    ? <>Waiting for a youth leader at {person.home} to approve this account. <button className="btn outline-dark" type="button" onClick={() => update(person.id, { approved: true, approvedBy: 'youth leader' })}>Approve as a youth leader (demo)</button></>
                    : <>Waiting for the clergy of {person.home} to approve this account. <button className="btn outline-dark" type="button" onClick={() => update(person.id, { approved: true, approvedBy: 'clergy' })}>Approve as the clergy (demo)</button></>}
                </div>
              )}
            </div>
          </>
        )}
      </section>

      <div className="chat-layout">
        <aside className="card rooms">
          <h2>Rooms</h2>
          {roomsOpen().map((r) => {
            const a = access(r.id, person);
            return (
              <button key={r.id} type="button" className={`room ${room === r.id ? 'on' : ''}`} onClick={() => { setRoom(r.id); setVerdict(null); }}>
                <strong>{r.name}</strong>
                <span className="small">{r.who}</span>
                <span className={`tag ${a}`}>{a === 'post' ? 'You can chat' : a === 'monitor' ? 'You can monitor' : 'No access'}</span>
              </button>
            );
          })}
        </aside>

        <section className="card chat-box">
          <h2>{ALL_ROOMS.find((r) => r.id === room).name}</h2>
          {can === 'none' ? (
            <p className="notice">
              {!person.approved ? (person.parentId ? 'Your account is waiting for a youth leader to approve it.' : 'Your account is waiting for the clergy to approve it.')
                : room === 'network' ? `This room is for adults ${parish.chat.adultMinAge} and older.`
                : `This room is for members ${parish.chat.youth.minAge} to ${parish.chat.youth.maxAge} with a parent's consent. No one ${parish.chat.adultMinAge} or older can join.`}
            </p>
          ) : (
            <>
              {can === 'monitor' && <p className="notice">You are a youth leader: you can read this room and remove messages, but you cannot post here.</p>}
              <ul className="chat">
                {msgs[room].map((m, i) => {
                  if (m.only && m.only !== who) return null;
                  const p = everyone[m.by];
                  return (
                    <li key={i} className={m.by === 'leaf' ? 'leaf-line' : ''}>
                      {m.by === 'leaf'
                        ? <strong className="who"><LeafAvatar size={26} />Leaf <span className="from">· parish helper</span></strong>
                        : <strong className="who"><Avatar id={p?.avatar} size={26} />{p?.name}{p?.title && <span className={`title-tag t-${p.title.toLowerCase().replace(/ /g, '-')}`}>{p.title}</span>} <span className="from">· {p?.home} · {p && memberFor(p.since).replace('Member for ', '')}</span> {p && <Tenure person={p} />}</strong>}
                      {m.by === 'leaf' ? <div><LeafText text={m.text} /></div> : <span>{m.text}</span>}
                      {can === 'monitor' && m.by !== 'leaf' && <button className="remove" type="button" onClick={() => remove(i)}>Remove</button>}
                    </li>
                  );
                })}
              </ul>
              {can === 'post' && (
                <form className="inline-form" onSubmit={send}>
                  <label className="sr-only" htmlFor="chat-msg">Message</label>
                  <input id="chat-msg" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder='Write a message, or ask "@Leaf when is confession?"' />
                  <button className="btn gold" type="submit">Send</button>
                </form>
              )}
              {can === 'post' && room === 'youth' && <p className="small">Something worrying you, or someone made you uncomfortable? Type <strong>/concern</strong> and what happened. Only the safeguarding team sees it: not the room, and not your parents.</p>}
              {verdict && <p className={`notice ${verdict.action === 'support' ? 'support' : 'warn'}`}><strong>Leaf:</strong> {verdict.message}</p>}
            </>
          )}
        </section>
      </div>

      <section className="card">
        <h2>How membership works</h2>
        <ul className="list">
          <li><strong>One account for the whole network:</strong> create it once, choose your home parish, and sign in on any parish's site.</li>
          <li><strong>Approved by your parish:</strong> your home parish approves each account and confirms the member's age. Youth accounts ({parish.chat.youth.minAge} to {parish.chat.youth.maxAge}) are created by a parent or guardian from their own account, with a username and password for the child, and are linked to the parent's account. Teens can't sign themselves up, and there are no accounts under {parish.chat.youth.minAge}.</li>
          <li><strong>Titles:</strong> clergy and parish roles show beside the name in the chat ({parish.chat.titles.join(', ')}). Only the parish office can give a title, so no one can pose as a priest or bishop.</li>
          <li><strong>Membership and badges:</strong> your profile and your name in the chat show how long you have been a member. Each year you share in the chat earns that year's badge, from 🌱 Mustard Seed in year one to 🏕️ Oak of Mamre in year ten.</li>
        </ul>
        <h2>How the chat is kept safe</h2>
        <ul className="list">
          <li><strong>Leaf, the automatic moderator:</strong> every message is checked before it is posted. Curse words are blocked. Hurtful messages (insults, bullying, mocking someone's faith) and threats are blocked and reported to a moderator. Disguised spellings like "sh1t" or "f u c k" are caught too.</li>
          <li><strong>No private messages, no contact details:</strong> every conversation is in a room its members and moderators can see. Phone numbers, email addresses and invitations to other apps are blocked and reported; in {parish.chat.youth.name} the safeguarding team is told.</li>
          <li><strong>Someone who seems at risk:</strong> a message about self-harm is never posted and never punished. Leaf sends the writer crisis resources and a prayer, and the clergy are told so someone can reach out (for a {parish.chat.youth.name} member, the parent too).</li>
          <li><strong>Adults {parish.chat.adultMinAge}+ only</strong> in {parish.chat.networkName}, the network chat; <strong>{parish.chat.youth.minAge} to {parish.chat.youth.maxAge} only</strong> in the {parish.chat.youth.name}, where no adult can post.</li>
          <li><strong>Youth leaders</strong> appointed by the priest and screened under the diocese's safe-environment policy can read the {parish.chat.youth.name} and remove messages.</li>
          <li><strong>People the parish chooses</strong> review every report.</li>
          <li><strong>Ask Leaf:</strong> start a message with "@Leaf" to ask about service times, directions, fasting and more. Leaf also introduces new members, posts a prayer and the saint of the day each morning, and reminds the room of services and feasts coming up.</li>
          <li><strong>Commands:</strong> /help, /resources, /study, /rules, /new, /report (flag the last message for a moderator), /prayer (share a prayer request with the room), /anonymous (Leaf shares your prayer request without your name, with a prayer), /private (send a prayer request to the clergy only), /concern (tell the safeguarding team about something that worried you, in confidence) and /language (show the site in another language).</li>
        </ul>
        {privateRequests.length > 0 && (
          <>
            <h3>Private prayer requests (seen only by the clergy)</h3>
            <ul className="list">
              {privateRequests.map((r, i) => (
                <li key={i}>
                  {r.who} ({r.home}): {r.text}{' '}
                  {r.shared ? <span className="small">· shared in the room without the name</span> : (
                    <button type="button" className="btn outline-dark small-btn" onClick={() => {
                      shareAnonymously(r.text, 'network');
                      setPrivateRequests(privateRequests.map((x, j) => (j === i ? { ...x, shared: true } : x)));
                    }}>Have Leaf share it without the name</button>
                  )}
                </li>
              ))}
            </ul>
            <p className="small">With the person's blessing, the clergy can have Leaf share a request in {parish.chat.networkName} without the name, followed by a prayer.</p>
          </>
        )}
        {concerns.length > 0 && (
          <>
            <h3>Safeguarding team: concerns (confidential)</h3>
            <p className="small">Only the independent safeguarding team ({parish.safeguarding.name}) sees these. Not the room, other members, clergy or parents.</p>
            <ul className="list alerts">{concerns.map((c, i) => <li key={i}><strong>{c.who}</strong> ({c.home}, in {c.room === 'youth' ? parish.chat.youth.name : parish.chat.networkName}): "{c.text}"</li>)}</ul>
          </>
        )}
        {alerts.some((a) => a.to.includes('safeguarding')) && (
          <>
            <h3>Safeguarding team: blocked attempts to share contact details in {parish.chat.youth.name}</h3>
            <ul className="list alerts">{alerts.filter((a) => a.to.includes('safeguarding')).map((a, i) => <li key={i}><strong>{a.who}</strong>: "{a.text}"</li>)}</ul>
          </>
        )}
        {alerts.some((a) => a.to.includes('clergy')) && (
          <>
            <h3>Safety alerts for the clergy</h3>
            <p className="small">Every message about self-harm comes here, never to the room. Please reach out first; for a {parish.chat.youth.name} member, the parent is told too.</p>
            <ul className="list alerts">
              {alerts.filter((a) => a.to.includes('clergy')).map((a, i) => (
                <li key={i}>
                  <strong>{a.who}</strong> ({a.home}, in {a.room === 'youth' ? parish.chat.youth.name : parish.chat.networkName}): "{a.text}"
                  <span className="small"> · told: {a.to.map((t) => (t === 'parent' ? `parent (${a.parentName})` : t)).join(', ')}</span>
                </li>
              ))}
            </ul>
          </>
        )}
        {reports.length > 0 && (
          <>
            <h3>Moderator reports in this demo</h3>
            <p className="small">Leaf's summary for moderators: {reports.length} {reports.length === 1 ? 'item' : 'items'} to review{reports.some((r) => r.category === 'selfHarm') ? ', including someone who may need support: please reach out first' : ''}.</p>
            <ul className="list">{reports.map((r, i) => <li key={i}>{r.who} in the {r.room === 'youth' ? parish.chat.youth.name : parish.chat.networkName}: {r.category === 'selfHarm' ? 'may need support' : r.category}{r.about ? `, about ${r.about}` : ''}</li>)}</ul>
          </>
        )}
      </section>
    </>
  );
}
