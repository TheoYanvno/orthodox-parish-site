// On a real parish's site (src/lib/api.ts), what the server knows is copied into the same places in the browser
// the site already reads: the settings, the signed-in person, the people of the parish, the chat, the inbox and
// the activity log. It runs when the page opens, after signing in, and every 20 seconds while the page is open.
// Changes go the other way through inbox.ts, membership.ts and settings.ts, and the server checks each one.
import parish from './settings';
import { call, live, setToken, token } from './api';
import { saveInbox, loadInbox } from './inbox';
import { sessionId, setSession } from './session';
import { isClergy } from './permissions';

const ACCOUNTS = 'parish-demo-accounts';
const CHAT = 'parish-demo-chat';
const CHANGES = 'parish-demo-member-changes';
const ACTIVITY = 'parish-demo-activity';
const SETTINGS = 'parish-demo-settings';
const FLAGS = 'parish-me-flags';
export const MY_REPORTS = 'parish-my-reports';

/** What the server says about the signed-in person's two-step sign-in. */
export function meFlags(): { twoStep: boolean; needsTwoStep: boolean } {
  try { return JSON.parse(localStorage.getItem(FLAGS) || '{}'); } catch { return { twoStep: false, needsTwoStep: false }; }
}

const put = (key: string, value: unknown) => {
  const text = JSON.stringify(value);
  try {
    if (localStorage.getItem(key) === text) return false;
    localStorage.setItem(key, text);
  } catch { /* private window */ }
  return true;
};

// An account from the server in the shape the site's pages use.
const asAccount = (a: any) => ({
  id: a.id, username: a.username, name: a.name, role: a.homeRole || a.role, title: a.title || '', avatar: a.avatar, home: a.home,
  birthdate: a.birthdate || '1970-01-01', since: a.since, approved: a.approved, paused: a.paused, deactivated: a.deactivated,
  parentId: a.parentId || undefined, parentConsent: a.parentConsent, youthLeader: (a.homeRole || a.role) === 'youthLeader',
  movedFrom: a.movedFrom, movedOn: a.movedOn, email: a.email, posts: [],
});

let running: Promise<void> | null = null;

/** Copies the server's view into the browser. Safe to call often; only one runs at a time. */
export function pull(): Promise<void> {
  if (!live) return Promise.resolve();
  running ||= doPull().finally(() => { running = null; });
  return running;
}

async function doPull() {
  const s = await call('GET', '/api/parish').catch(() => null);
  if (s && put(SETTINGS, s)) {
    Object.assign(parish, s);
    window.dispatchEvent(new Event('settings-change'));
  }
  if (!token()) {
    if (sessionId()) setSession(null);
    return;
  }
  let me: any;
  try {
    me = await call('GET', '/api/me');
  } catch (e: any) {
    if (e.status === 401) { setToken(null); setSession(null); }
    return;
  }
  // Only what this person may see is asked for (the server would refuse the rest anyway).
  const office = me.office || [];
  const leader = me.role === 'youthLeader';
  const people = office.includes('people') || office.includes('approve') || leader ? await call('GET', '/api/people').then((r) => r.people).catch(() => []) : [];
  const rooms: Record<string, any[]> = { network: [], youth: [], trunk: [] };
  for (const room of ['network', 'youth', 'trunk']) {
    const allowed = room === 'network' ? !me.visiting && me.approved && !me.parentId
      : room === 'trunk' ? !me.visiting && me.approved && !me.needsTwoStep && isClergy({ role: me.homeRole || me.role }) // the clergy's own room
      : !me.visiting && me.approved && (Boolean(me.parentId) || leader || office.length > 0);
    rooms[room] = allowed ? await call('GET', `/api/chat/${room}`).then((r) => r.messages).catch(() => []) : [];
  }
  // Everyone the page may need a name for: the person, the parish's people, and whoever wrote in the chat.
  // Until two-step sign-in is on, an office account is a plain member on this site (the server says the same).
  const byId = new Map<string, any>([[me.id, asAccount(me.needsTwoStep ? { ...me, homeRole: 'member' } : me)], ...people.map((p) => [p.id, asAccount(p)] as [string, any])]);
  for (const m of [...rooms.network, ...rooms.youth, ...rooms.trunk]) {
    if (m.by !== 'leaf' && !byId.has(m.by)) byId.set(m.by, asAccount({ id: m.by, name: m.name, avatar: m.avatar, role: 'member', home: parish.shortName, approved: true }));
  }
  const changed = [put(ACCOUNTS, [...byId.values()]), put(CHANGES, {})].some(Boolean);
  // The chat: the server's messages, plus Leaf's notes that were shown only on this screen.
  let local: any = {};
  try { local = JSON.parse(localStorage.getItem(CHAT) || '{}'); } catch { /* none */ }
  const chat = Object.fromEntries(['network', 'youth', 'trunk'].map((room) => [room, [
    ...rooms[room].map((m) => ({ id: m.id, by: m.by, text: m.text, at: m.at, ...(m.only ? { only: m.only } : {}), ...(m.pinned ? { pinned: true } : {}) })),
    ...(local[room] || []).filter((m: any) => m.local && Date.now() - new Date(m.at || 0).getTime() < 864e5)
      .filter((m: any, i: number, all: any[]) => all.findIndex((x) => x.text === m.text) === i), // once each
  ].sort((a, b) => String(a.at).localeCompare(String(b.at)))]));
  const chatChanged = put(CHAT, chat);
  // The inbox, and the concerns for the safeguarding person.
  const box = office.includes('inbox') || leader ? await call('GET', '/api/inbox').catch(() => null) : null;
  const concerns = me.safeguardingPerson ? await call('GET', '/api/concerns').catch(() => null) : null;
  if (box || concerns) {
    const waiting = (box?.waiting || []).filter((w: any) => !byId.has(w.id));
    if (waiting.length) put(ACCOUNTS, [...byId.values(), ...waiting.map(asAccount)]);
    const mine = loadInbox().filter((i: any) => i.failed);
    saveInbox([...(box?.items || []), ...(concerns?.concerns || []), ...mine]);
  }
  if (office.includes('leaf')) { // questions Leaf couldn't answer, for the Leaf page
    const m = await call('GET', '/api/leaf/missed').catch(() => null);
    if (m && put('parish-leaf-missed', m.missed)) window.dispatchEvent(new Event('leaf-missed'));
  }
  if (me.office?.includes('activity')) {
    const a = await call('GET', '/api/activity').catch(() => null);
    if (a) put(ACTIVITY, a.activity);
  }
  put(FLAGS, { twoStep: Boolean(me.twoStep), needsTwoStep: Boolean(me.needsTwoStep) });
  const mine = await call('GET', '/api/me/reports').then((r) => r.reports).catch(() => null);
  if (mine && put(MY_REPORTS, mine)) window.dispatchEvent(new Event('my-reports'));
  if (sessionId() !== me.id) setSession(me.id);
  if (changed) window.dispatchEvent(new Event('profile-change'));
  if (chatChanged) window.dispatchEvent(new Event('parish-chat'));
}

/** Starts keeping the page up to date with the server (the real site only). */
export function startSync() {
  if (!live) return;
  pull();
  setInterval(() => { if (document.visibilityState !== 'hidden') pull(); }, 20000);
  window.addEventListener('parish-pull', () => pull());
  window.addEventListener('focus', () => pull());
}
