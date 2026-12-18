import { useEffect, useState } from 'react';
import Icon from '../Icons';
import { loadInbox, onInboxChange, updateInbox, type InboxItem } from '../lib/inbox';
import { loadActivity } from '../lib/activity';
import { needsOutsideCopy, openConcerns } from '../lib/safeguarding';
import { SAMPLE, loadAccounts, roleName } from './Members';

// The safeguarding person's own part of the parish office. Only they can open it: not the rector and not the
// bishop. Confidential concerns, the people each one names (frozen while it's open), notes, closing a concern
// with what was done, and who has opened the chat archive. Concerns can't be deleted by anyone.
export default function OfficeSafeguarding({ s, me }: { s: any; me: any }) {
  const [items, setItems] = useState<InboxItem[]>(() => loadInbox());
  useEffect(() => onInboxChange(() => setItems(loadInbox())), []);
  const [note, setNote] = useState<Record<string, string>>({});
  const [pick, setPick] = useState<Record<string, string>>({});
  const [closing, setClosing] = useState<string | null>(null);
  const people = [...SAMPLE, ...loadAccounts()].filter((p: any) => p.home === me.home && !p.deactivated);
  const nameOf = (id: string) => people.find((p: any) => p.id === id)?.name || 'Someone';
  const outside = s.safeguarding?.outside;
  const concerns = items.filter((i) => i.kind === 'concern');
  const youthAlerts = items.filter((i) => (i.kind === 'contact' || i.kind === 'alert') && i.room === 'youth');
  const openings = loadActivity().filter((a: any) => a.kind === 'archive').slice(0, 10);
  const today = () => new Date().toISOString().slice(0, 10);

  // Every change is written into the concern's own history, never the parish office's activity log, which the
  // clergy can read.
  const change = (c: InboxItem, next: Partial<InboxItem>, what?: string) => {
    const merged = { ...c, ...next };
    const copy = outside?.name && needsOutsideCopy(merged as any, people as any) ? { copiedTo: outside.name } : {};
    const notes = what ? [...(merged.notes || []), { by: me.name, on: today(), text: what, auto: true }] : merged.notes;
    updateInbox(c.id, { ...next, ...copy, notes });
  };
  const addNote = (c: InboxItem, text: string) => change(c, { notes: [...(c.notes || []), { by: me.name, on: today(), text }] });

  return (
    <>
      <section className="card">
        <h2><Icon name="shield" size={22} /> Safeguarding</h2>
        <p className="small">Only you can open this page, {me.name}: not the clergy, not the council and not the bishop. While a concern is open, the people you name in it can't be changed, closed or given a new role by anyone, and they can't open the chat archive. You can't be replaced as safeguarding person while a concern is open. Concerns from {s.chat.youth.name}, and any that name a member of the clergy, are copied to {outside?.name || 'the outside safeguarding contact'}{outside?.email ? ` (${outside.email})` : ''}.</p>
        <p className="review-counts"><span><strong>{openConcerns(items as any).length}</strong> open</span><span><strong>{concerns.length}</strong> in all</span><span><strong>{youthAlerts.length}</strong> {s.chat.youth.name} alerts</span></p>
        {s.safeguarding?.reportingDuty && <p className="notice">{s.safeguarding.reportingDuty} {(s.safeguarding.outsideHelp || []).filter((h: any) => /abuse/i.test(h.name)).map((h: any) => `${h.name}: ${h.how}.`).join(' ')}</p>}
      </section>

      {concerns.length === 0 && <section className="card"><p>No concerns have come in.</p></section>}
      {concerns.map((c) => {
        const open = !c.closed;
        const named: string[] = c.named || [];
        return (
          <section key={c.id} className={`card concern ${open ? 'open' : 'closed'}`}>
            <div className="review-head">
              <strong>Concern from {c.from || 'a member'}</strong>
              <span className="small">{new Date(c.at).toLocaleString()} · {c.room === 'youth' ? s.chat.youth.name : c.room === 'branches' ? 'Branches' : c.room || 'the chat'}</span>
              <span className={`status ${open ? 's-pending' : 's-approved'}`}>{open ? 'Open' : `Closed ${c.closed.on} by ${c.closed.by}`}</span>
            </div>
            <blockquote>{c.text}</blockquote>
            {c.copiedTo && <p className="small"><Icon name="send" size={14} /> Copied to {c.copiedTo}, outside the parish.</p>}
            <div className="concern-named">
              <strong className="small">People named</strong>
              {named.length === 0 && <span className="small"> None yet.</span>}
              {named.map((id) => (
                <span key={id} className="cat-chip">🔒 {nameOf(id)} · {roleName(people.find((p: any) => p.id === id) || {})}
                  {open && <button type="button" className="chip-x" aria-label={`Remove ${nameOf(id)}`} onClick={() => change(c, { named: named.filter((x) => x !== id) }, `Removed ${nameOf(id)} from a concern`)}>✕</button>}
                </span>
              ))}
              {open && (
                <span className="row-inline">
                  <select value={pick[c.id] || ''} onChange={(e) => setPick({ ...pick, [c.id]: e.target.value })} aria-label="Name someone in this concern">
                    <option value="">Name someone involved…</option>
                    {people.filter((p: any) => !named.includes(p.id) && p.id !== me.id).map((p: any) => <option key={p.id} value={p.id}>{p.name} ({roleName(p)})</option>)}
                  </select>
                  <button type="button" className="btn outline-dark small-btn" disabled={!pick[c.id]} onClick={() => { change(c, { named: [...named, pick[c.id]] }, `Named ${nameOf(pick[c.id])} in a concern; their account is frozen`); setPick({ ...pick, [c.id]: '' }); }}>Name them</button>
                </span>
              )}
            </div>
            {(c.notes || []).length > 0 && <ul className="concern-notes">{c.notes.map((n: any, i: number) => <li key={i} className={n.auto ? 'auto' : ''}><span className="small">{n.on} · {n.by}</span> {n.text}</li>)}</ul>}
            {open && (closing === c.id ? (
              <form className="stack-form" onSubmit={(e) => { e.preventDefault(); const t = (note[c.id] || '').trim(); if (t.length < 10) return; change(c, { closed: { by: me.name, on: today(), outcome: t }, notes: [...(c.notes || []), { by: me.name, on: today(), text: `Closed: ${t}` }] }); setClosing(null); setNote({ ...note, [c.id]: '' }); }}>
                <label>What was done (kept with the concern)<textarea rows={3} value={note[c.id] || ''} onChange={(e) => setNote({ ...note, [c.id]: e.target.value })} placeholder="Spoke with the family; reported to the Florida Abuse Hotline on…; the diocese was told." /></label>
                <span className="admin-actions"><button className="btn gold small-btn" type="submit" disabled={(note[c.id] || '').trim().length < 10}>Close the concern</button><button type="button" className="btn outline-dark small-btn" onClick={() => setClosing(null)}>Cancel</button></span>
              </form>
            ) : (
              <form className="row-inline" onSubmit={(e) => { e.preventDefault(); const t = (note[c.id] || '').trim(); if (!t) return; addNote(c, t); setNote({ ...note, [c.id]: '' }); }}>
                <input value={note[c.id] || ''} onChange={(e) => setNote({ ...note, [c.id]: e.target.value })} placeholder="Add a note (who you spoke with, what happens next)" aria-label="Add a note" />
                <button className="btn outline-dark small-btn" type="submit">Add note</button>
                <button type="button" className="btn gold small-btn" onClick={() => setClosing(c.id)}>Close…</button>
              </form>
            ))}
          </section>
        );
      })}

      <section className="card">
        <h2><Icon name="activity" size={22} /> Who has opened the chat archive</h2>
        {openings.length === 0 ? <p className="small">No one yet.</p> : <ul className="concern-notes">{openings.map((a: any, i: number) => <li key={i}><span className="small">{new Date(a.at).toLocaleString()} · {a.who}</span> {a.what}</li>)}</ul>}
      </section>
    </>
  );
}
