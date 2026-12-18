import { useState } from 'react';
import parish from '../data/parish.json';
import Icon from '../Icons';
import { badge, loadMemberChanges, memberFor, saveMemberChanges, tenureBadge, withChanges, type MemberChange } from '../lib/membership';
import { assignable, canEdit, isTop, roleOf, ROLES } from '../lib/permissions';
import { isFrozen } from '../lib/safeguarding';
import { loadInbox } from '../lib/inbox';
import { logActivity } from '../lib/activity';
import { OTHERS, SAMPLE, loadAccounts, loadSampleState } from './Members';

// People and roles, in the parish's order. Everyone in the parish is listed from the top down; each person can
// change only those below them (the rector anyone in the parish, the bishop anyone in the diocese). A change shows
// on the site at once: a new role opens or closes parts of the parish office the next time that person looks.
const AVATARS = ['tree-1', 'tree-2', 'tree-3', 'tree-4', 'tree-5'];
const years = Array.from({ length: 15 }, (_, i) => i + 1);

export default function OfficePeople({ me, home }: { me: any; home: string }) {
  const [changes, setChanges] = useState<Record<string, MemberChange>>(loadMemberChanges);
  const [editing, setEditing] = useState<any>(null);
  const [note, setNote] = useState('');
  const sample = loadSampleState();
  const everyone = [...SAMPLE.map((x) => ({ ...x, ...(sample[x.id] || {}) })), ...loadAccounts(), ...Object.values(OTHERS)]
    .map((p: any) => withChanges(p, changes));
  const bishop = roleOf(me).id === 'bishop';
  const shown = everyone
    .filter((p: any) => p.home === home || (bishop && roleOf(p).id === 'bishop'))
    .sort((a: any, b: any) => roleOf(b).rank - roleOf(a).rank || a.name.localeCompare(b.name));
  const roles = assignable(me);

  // What a save would change, in words, and whether any of it needs a second "yes".
  const differences = () => {
    const was: any = everyone.find((x: any) => x.id === editing.id);
    const out: { text: string; sensitive: boolean }[] = [];
    const yes = (v) => v !== false && v !== undefined;
    if (roleOf(editing).id !== roleOf(was).id) out.push({ text: `role from ${roleOf(was).name} to ${roleOf(editing).name}`, sensitive: true });
    if (editing.name !== was.name) out.push({ text: `name from ${was.name} to ${editing.name}`, sensitive: false });
    if ((editing.title || '') !== (was.title || '')) out.push({ text: `title to ${editing.title || 'none'}`, sensitive: false });
    if (editing.avatar !== was.avatar) out.push({ text: 'profile picture', sensitive: false });
    if ((editing.badgeYear ?? null) !== (was.badgeYear ?? null)) out.push({ text: 'membership badge', sensitive: false });
    if (yes(editing.approved) !== yes(was.approved)) out.push({ text: editing.approved === false ? 'took back their approval' : 'approved their account', sensitive: editing.approved === false });
    if (Boolean(editing.paused) !== Boolean(was.paused)) out.push({ text: editing.paused ? 'paused their chat' : 'let them chat again', sensitive: false });
    if (Boolean(editing.deactivated) !== Boolean(was.deactivated)) out.push({ text: editing.deactivated ? 'closed their account' : 'opened their account again', sensitive: Boolean(editing.deactivated) });
    return out;
  };
  const [confirming, setConfirming] = useState(false);
  const trySave = () => {
    const d = differences();
    if (d.length === 0) { setEditing(null); return; }
    if (d.some((x) => x.sensitive) && !confirming) { setConfirming(true); return; } // a role or account change: ask once more
    save(d);
  };
  const save = (d: { text: string }[]) => {
    const p = everyone.find((x: any) => x.id === editing.id);
    const was: any = p;
    const change: MemberChange = { ...changes[p.id] };
    for (const k of ['name', 'role', 'title', 'avatar', 'home', 'approved', 'paused', 'deactivated', 'badgeYear'] as const) {
      if (editing[k] !== was[k]) (change as any)[k] = editing[k];
    }
    change.changedBy = me.name;
    change.changedOn = new Date().toISOString().slice(0, 10);
    const next = { ...changes, [p.id]: change };
    setChanges(next);
    saveMemberChanges(next);
    window.dispatchEvent(new Event('profile-change'));
    logActivity(me.name, `Changed ${was.name}: ${d.map((x) => x.text).join('; ')}`, 'people');
    setNote(`Saved ${editing.name}. The change shows on the site right away.`);
    setConfirming(false);
    setEditing(null);
  };
  const undo = (p: any) => {
    const next = { ...changes };
    delete next[p.id];
    setChanges(next);
    saveMemberChanges(next);
    window.dispatchEvent(new Event('profile-change'));
    logActivity(me.name, `Undid all changes to ${p.name}`, 'people');
    setNote(`${p.name} is back as they were.`);
    setEditing(null);
  };
  const why = (p: any) => (roleOf(p).id === 'bishop' && !bishop ? 'The bishop' : p.home !== me.home && !bishop ? 'Another parish' : 'Above you');

  return (
    <section className="card people-card">
      <h2><Icon name="people" size={22} /> People and roles</h2>
      <p className="small">Everyone at {home}, in the parish's order. {isTop(me)
        ? `As ${roleOf(me).name.toLowerCase()}, you can change everything about anyone in the parish: name, role, title, picture, badge, and whether their account is open.`
        : `You can change the people below you (${roleOf(me).name.toLowerCase()}), and give them roles below your own.`}</p>
      <ul className="people-list">
        {shown.map((p: any) => {
          const r = roleOf(p);
          const frozen = isFrozen(p, loadInbox() as any);
          const ok = canEdit(me, p) && !frozen;
          const status = p.deactivated ? 'Closed' : p.approved === false ? 'Waiting' : p.paused ? 'Chat paused' : '';
          return (
            <li key={p.id} className={`${r.clergy ? 'is-clergy' : ''} ${p.id === me.id ? 'is-me' : ''}`}>
              <img className="avatar" src={`img/avatars/${p.avatar || 'tree-1'}.webp`} alt="" width={40} height={40} />
              <span className="who-line">
                <strong>{p.name}</strong>{p.id === me.id && <span className="small"> (you)</span>}
                <span className="small">{r.name}{p.title && p.title !== r.title ? ` · ${p.title}` : ''} · {p.home} · {memberFor(p.since)}</span>
              </span>
              <span className="rank-chip" title={r.about}>{r.name}</span>
              {status && <span className={`status s-${status === 'Closed' ? 'removed' : 'waiting'}`}>{status}</span>}
              {ok
                ? <button type="button" className="btn outline-dark small-btn" onClick={() => setEditing({ ...p, title: p.title || '', badgeYear: p.badgeYear ?? null })}>Edit</button>
                : <span className="small locked"><Icon name="shield" size={14} /> {frozen && canEdit(me, p) ? "Paused by the safeguarding person" : why(p)}</span>}
            </li>
          );
        })}
      </ul>
      {note && <p className="notice" role="status">{note}</p>}

      {editing && (
        <div className="modal-back" role="dialog" aria-modal="true" aria-label={`Edit ${editing.name}`} onClick={(e) => e.target === e.currentTarget && setEditing(null)}>
          <div className="modal person-editor">
            <h3>Edit {editing.name}</h3>
            <div className="stack-form">
              <label>Name<input value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} /></label>
              <label>Role in the parish
                <select value={roleOf(editing).id} onChange={(e) => setEditing({ ...editing, role: e.target.value, title: ROLES.find((r) => r.id === e.target.value)?.title || '' })}>
                  {!roles.some((r) => r.id === roleOf(editing).id) && <option value={roleOf(editing).id} disabled>{roleOf(editing).name}</option>}
                  {roles.filter((r) => r.id !== 'youth' || editing.parentId).map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                </select>
                <span className="small">{roleOf(editing).about}</span>
              </label>
              <label>Title beside their name in the chat
                <input list="titles" value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} placeholder="No title" />
                <datalist id="titles">{[...new Set([...parish.chat.titles, ...ROLES.map((r) => r.title).filter(Boolean)])].map((t) => <option key={t} value={t} />)}</datalist>
              </label>
              <fieldset className="avatars small-avatars">
                <legend>Profile picture</legend>
                {AVATARS.map((a) => (
                  <label key={a} className={editing.avatar === a ? 'on' : ''}>
                    <input type="radio" name="edit-avatar" checked={editing.avatar === a} onChange={() => setEditing({ ...editing, avatar: a })} />
                    <img className="avatar" src={`img/avatars/${a}.webp`} alt="" width={44} height={44} /><span className="sr-only">{a}</span>
                  </label>
                ))}
              </fieldset>
              <label>Membership badge
                <select value={editing.badgeYear || ''} onChange={(e) => setEditing({ ...editing, badgeYear: e.target.value ? Number(e.target.value) : null })}>
                  <option value="">Automatic: {tenureBadge(editing.since).icon} {tenureBadge(editing.since).name}</option>
                  {years.map((y) => { const b = badge(y); return <option key={y} value={y}>Year {y}: {b.icon} {b.name}</option>; })}
                </select>
              </label>
              <label className="check"><input type="checkbox" checked={editing.approved !== false} onChange={(e) => setEditing({ ...editing, approved: e.target.checked })} /> <span>Account approved</span></label>
              <label className="check"><input type="checkbox" checked={Boolean(editing.paused)} onChange={(e) => setEditing({ ...editing, paused: e.target.checked })} /> <span>Pause their chat</span></label>
              <label className="check"><input type="checkbox" checked={Boolean(editing.deactivated)} onChange={(e) => setEditing({ ...editing, deactivated: e.target.checked })} /> <span>Close their account (they can't sign in)</span></label>
            </div>
            {editing.id === me.id && roleOf(editing).id !== roleOf(me).id && <p className="notice warn">You are changing your own role. You may lose parts of the parish office.</p>}
            {changes[editing.id]?.changedBy && <p className="small">Last changed by {changes[editing.id].changedBy} on {changes[editing.id].changedOn}.</p>}
            <div className="admin-actions">
              {confirming
                ? <>
                    <p className="notice warn confirm-line" role="alert">Please confirm: {differences().filter((x) => x.sensitive).map((x) => x.text).join('; ')} for {editing.name}. This is recorded in the activity log.</p>
                    <button type="button" className="btn wine" onClick={trySave}>Yes, make this change</button>
                    <button type="button" className="btn outline-dark" onClick={() => setConfirming(false)}>Go back</button>
                  </>
                : <button type="button" className="btn gold" disabled={!editing.name.trim()} onClick={trySave}>Save</button>}
              {changes[editing.id] && <button type="button" className="btn outline-dark" onClick={() => undo(editing)}>Undo all changes to {editing.name}</button>}
              <button type="button" className="btn outline-dark" onClick={() => { setConfirming(false); setEditing(null); }}>Cancel</button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
