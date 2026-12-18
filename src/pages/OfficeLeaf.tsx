import { useState } from 'react';
import prayerData from '../data/prayers.json';
import { OCCASIONS, reviewed } from '../lib/prayers';
import { SUPPORT_PRAYERS } from '../lib/support';
import { allKnowledge, fillAnswer, previewAnswer } from '../lib/leaf';
import { ownEntry, responseStatus, type ResponseReview } from '../lib/leafKnowledge';
import { dismissMissed, loadMissed } from '../lib/missed';
import { useEffect } from 'react';
import { LeafAvatar, LeafText } from '../Leaf';
import parish from '../lib/settings';
import Icon from '../Icons';
import OfficeSeasons from './OfficeSeasons';

// The Leaf section of the parish office: turn Leaf on or off for the whole site, and review the prayers he
// uses. The clergy can approve each prayer, change its words, remove it, or add their own; and they can tell
// Leaf to use only the prayers they have approved. Changes take effect when they press Save changes.
const PAGE = 15;
const blank = { title: '', category: 1, prayer: '', keywords: '' };

export default function OfficeLeaf({ s, set, me }: { s: any; set: (path: (string | number)[], value: any) => void; me: any }) {
  const leaf = s.leaf || { on: true, onlyApproved: false, prayers: {}, support: {} };
  const review = { approved: [], removed: [], edited: {}, added: [], approvals: {}, ...(leaf.prayers || {}) };
  const supportReview = { approved: [], edited: {}, approvals: {}, ...(leaf.support || {}) };
  // Who approved each prayer, and when: kept with the approval so it's clear which priest answered for it.
  const stamp = () => ({ by: me.name, on: new Date().toISOString().slice(0, 10) });
  const withApproval = (approvals: object, numbers: number[], on: boolean) => {
    const next = { ...approvals };
    for (const n of numbers) { if (on) next[n] = stamp(); else delete next[n]; }
    return next;
  };
  const approvedNote = (approvals: object, n: number) => approvals[n] ? ` by ${approvals[n].by}, ${approvals[n].on}` : '';
  const put = (key: string, value: any) => set(['leaf'], { ...leaf, [key]: value });
  const putReview = (change: object) => put('prayers', { ...review, ...change });

  const [category, setCategory] = useState(0);
  const [status, setStatus] = useState('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [editing, setEditing] = useState<{ number: number; text: string; title: string } | null>(null);
  const [draft, setDraft] = useState(blank);
  const [added, setAdded] = useState('');

  const approved = new Set<number>(review.approved);
  const removed = new Set<number>(review.removed);
  const all = [...OCCASIONS, ...review.added.map((a) => ({ ...a, intercession: a.prayer, own: true }))];
  const edited = (n: number) => review.edited[String(n)];
  const words = (o: any) => edited(o.number)?.prayer || o.intercession;
  const stateOf = (o: any) => (removed.has(o.number) ? 'removed' : o.own ? 'own' : approved.has(o.number) ? 'approved' : 'waiting');
  const shown = all.filter((o) => (!category || o.category === category)
    && (status === 'all' || stateOf(o) === status)
    && (!search || `${o.title} ${words(o)}`.toLowerCase().includes(search.toLowerCase())));
  const pages = Math.max(1, Math.ceil(shown.length / PAGE));
  const at = Math.min(page, pages - 1);
  const inUse = reviewed(OCCASIONS, review, leaf.onlyApproved).length;
  const counts = { approved: OCCASIONS.filter((o) => approved.has(o.number) && !removed.has(o.number)).length, removed: removed.size, own: review.added.length };

  const toggle = (list: string, n: number, on: boolean) => putReview({
    [list]: on ? [...new Set([...review[list], n])] : review[list].filter((x: number) => x !== n),
    ...(list === 'approved' ? { approvals: withApproval(review.approvals, [n], on) } : {}),
  });
  const approveShown = () => {
    const numbers = shown.filter((o) => !o.own && !removed.has(o.number) && !approved.has(o.number)).map((o) => o.number);
    putReview({ approved: [...new Set([...review.approved, ...numbers])], approvals: withApproval(review.approvals, numbers, true) });
  };
  const saveEdit = () => {
    if (!editing) return;
    const o = all.find((x) => x.number === editing.number);
    if (o?.own) putReview({ added: review.added.map((a) => (a.number === editing.number ? { ...a, title: editing.title, prayer: editing.text } : a)) });
    else putReview({ edited: { ...review.edited, [editing.number]: { title: editing.title, prayer: editing.text, by: me.name } }, approved: [...new Set([...review.approved, editing.number])], approvals: withApproval(review.approvals, [editing.number], true) });
    setEditing(null);
  };
  const addOwn = (e) => {
    e.preventDefault();
    if (!draft.title.trim() || draft.prayer.trim().length < 20) return;
    const number = Math.max(999, ...review.added.map((a) => a.number)) + 1;
    const keywords = draft.keywords.split(',').map((k) => k.trim().toLowerCase()).filter(Boolean);
    putReview({ added: [...review.added, { number, title: draft.title.trim(), category: Number(draft.category), prayer: draft.prayer.trim(), keywords: keywords.length ? keywords : [draft.title.trim().toLowerCase()], by: me.name, on: new Date().toISOString().slice(0, 10) }] });
    setAdded(draft.title.trim());
    setDraft(blank);
  };


  // The answers Leaf gives (content/leaf_knowledge.md): the clergy approve, edit, turn off or add their own.
  const responses: ResponseReview & { approved: string[]; disabled: string[]; edited: Record<string, any>; added: any[]; approvals: Record<string, any> } =
    { approved: [], disabled: [], edited: {}, added: [], approvals: {}, ...(leaf.responses || {}) };
  const putResponses = (change: object) => put('responses', { ...responses, ...change });
  const [tab, setTab] = useState<'responses' | 'prayers' | 'safety' | 'add' | 'missed' | 'seasons'>('responses');
  const [missed, setMissed] = useState(loadMissed);
  useEffect(() => {
    const on = () => setMissed(loadMissed());
    window.addEventListener('leaf-missed', on);
    return () => window.removeEventListener('leaf-missed', on);
  }, []);
  const [rCategory, setRCategory] = useState('');
  const [rStatus, setRStatus] = useState('all');
  const [rSearch, setRSearch] = useState('');
  const [rPage, setRPage] = useState(0);
  const [rEditing, setREditing] = useState<{ id: string; text: string } | null>(null);
  const [confirmAll, setConfirmAll] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testQ, setTestQ] = useState('');
  const [testA, setTestA] = useState<{ text: string; source: string } | null>(null);
  const [ownDraft, setOwnDraft] = useState({ question: '', answer: '', words: '' });
  const [ownAdded, setOwnAdded] = useState('');
  const [importNote, setImportNote] = useState('');

  const knowledge: any[] = [...allKnowledge(), ...responses.added.map((e) => ({ ...e, own: true }))];
  const rStateOf = (e: any) => (e.own ? ((responses.disabled.includes(e.id)) ? 'disabled' : 'own') : responseStatus(e, responses));
  const rAnswer = (e: any) => responses.edited[e.id]?.answer || e.answer;
  const categories = [...new Set(knowledge.map((e) => e.category))];
  const rShown = knowledge.filter((e) => (!rCategory || e.category === rCategory)
    && (rStatus === 'all' || rStateOf(e) === rStatus)
    && (!rSearch || `${e.subject} ${e.examples.join(' ')} ${rAnswer(e)}`.toLowerCase().includes(rSearch.toLowerCase())));
  const R_PAGE = 10;
  const rPages = Math.max(1, Math.ceil(rShown.length / R_PAGE));
  const rAt = Math.min(rPage, rPages - 1);
  const rCount = (st: string) => knowledge.filter((e) => rStateOf(e) === st).length;
  const pendingIds = knowledge.filter((e) => rStateOf(e) === 'pending').map((e) => e.id);
  const approveIds = (ids: string[], on: boolean) => putResponses({
    approved: on ? [...new Set([...responses.approved, ...ids])] : responses.approved.filter((x) => !ids.includes(x)),
    disabled: on ? responses.disabled.filter((x) => !ids.includes(x)) : responses.disabled,
    approvals: Object.fromEntries(Object.entries({ ...responses.approvals, ...(on ? Object.fromEntries(ids.map((i) => [i, stamp()])) : {}) }).filter(([k]) => on || !ids.includes(k))),
  });
  const disableId = (id: string, on: boolean) => putResponses({
    disabled: on ? [...new Set([...responses.disabled, id])] : responses.disabled.filter((x) => x !== id),
    approved: on ? responses.approved.filter((x) => x !== id) : responses.approved,
  });
  const saveResponse = () => {
    if (!rEditing || !rEditing.text.trim()) return;
    const own = responses.added.find((e) => e.id === rEditing.id);
    if (own) putResponses({ added: responses.added.map((e) => (e.id === rEditing.id ? { ...e, answer: rEditing.text.trim() } : e)) });
    else putResponses({ edited: { ...responses.edited, [rEditing.id]: { answer: rEditing.text.trim(), ...stamp() } }, approved: [...new Set([...responses.approved, rEditing.id])], approvals: { ...responses.approvals, [rEditing.id]: stamp() } });
    setREditing(null);
  };
  const addOwnResponse = (e) => {
    e.preventDefault();
    if (ownDraft.question.trim().length < 4 || ownDraft.answer.trim().length < 10) return;
    const n = Math.max(0, ...responses.added.map((x) => Number(String(x.id).replace('own-', '')) || 0)) + 1;
    const entry = { ...ownEntry(`own-${n}`, ownDraft.question, ownDraft.answer, ownDraft.words.split(',')), by: me.name, on: new Date().toISOString().slice(0, 10) };
    putResponses({ added: [...responses.added, entry] });
    setOwnAdded(ownDraft.question.trim());
    setOwnDraft({ question: '', answer: '', words: '' });
  };
  const plain = (t: string) => fillAnswer(t).replace(/\*\*/g, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
  const exportReview = () => {
    const blob = new Blob([JSON.stringify({ parish: parish.name, saved: new Date().toISOString(), responses, prayers: leaf.prayers || {}, support: leaf.support || {} }, null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `leaf-review-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const importReview = async (file?: File) => {
    if (!file) return;
    try {
      const d = JSON.parse(await file.text());
      if (!d || typeof d !== 'object' || !d.responses || typeof d.responses !== 'object') throw new Error('not a Leaf review');
      set(['leaf'], { ...leaf, responses: d.responses, ...(d.prayers ? { prayers: d.prayers } : {}), ...(d.support ? { support: d.support } : {}) });
      setImportNote(`Loaded the review saved ${String(d.saved || '').slice(0, 10) || 'earlier'}. Press Save changes to keep it.`);
    } catch {
      setImportNote("That file isn't a Leaf review saved from this page.");
    }
  };
  const pageNumbers = (() => {
    const list: (number | '…')[] = [];
    for (let i = 0; i < rPages; i++) if (i < 3 || i === rPages - 1 || Math.abs(i - rAt) <= 1) list.push(i); else if (list[list.length - 1] !== '…') list.push('…');
    return list;
  })();
  const STATUS_LABEL = { pending: 'Pending', approved: 'Approved', disabled: 'Turned off', safety: 'Safety · locked', own: 'Our own' };

  return (
    <div className="leafy">
      <section className="card leafy-hero">
        <span className="leafy-avatar"><LeafAvatar size={88} mood={leaf.on !== false ? 'happy' : 'resting'} /></span>
        <div className="leafy-title">
          <h2>Leaf assistant</h2>
          <p className="small">Choose what Leaf says on {parish.name}'s website: his answers, his prayers and how he behaves.</p>
        </div>
        <label className={`leafy-status ${leaf.on !== false ? 'on' : 'off'}`}>
          <span><strong><span className="dot" aria-hidden="true" /> Leaf is {leaf.on !== false ? 'on' : 'off'}</strong>
            <span className="small">{leaf.on !== false ? 'Helping visitors and members on the website.' : 'Hidden for everyone. Safety checks still run.'}</span></span>
          <input type="checkbox" className="toggle" checked={leaf.on !== false} onChange={(e) => put('on', e.target.checked)} aria-label="Leaf on or off" />
        </label>
        <button type="button" className="btn outline-dark leafy-test" onClick={() => setTesting((t) => !t)}><Icon name="chat" size={18} /> Test Leaf</button>
      </section>

      <nav className="leafy-tabs" aria-label="Leaf sections">
        {[['responses', 'chat', 'Answers'], ['missed', 'flag', `Unanswered${missed.length ? ` (${missed.length})` : ''}`], ['prayers', 'hand', 'Prayers'], ['safety', 'shield', 'Safety answers'], ['add', 'edit', 'Add your own'], ['seasons', 'calendar', 'Seasons']].map(([id, icon, label]) => (
          <button key={id} type="button" className={tab === id ? 'active' : ''} aria-pressed={tab === id} onClick={() => setTab(id as any)}><Icon name={icon} size={18} /> {label}</button>
        ))}
      </nav>

      <div className="leafy-grid">
        <aside className="leafy-side">
          <section className="card">
            <h3><Icon name="sprout" size={18} /> Leaf controls</h3>
            <label className="check-line"><input type="checkbox" checked={leaf.on !== false} onChange={(e) => put('on', e.target.checked)} /> <span><strong>Leaf is on</strong><span className="small">For the whole website.</span></span></label>
            <label className="check-line"><input type="checkbox" checked={Boolean(leaf.onlyApproved)} onChange={(e) => put('onlyApproved', e.target.checked)} /> <span><strong>Use only what we've approved</strong><span className="small">Answers and prayers you haven't approved stay unused. Leaf can use {inUse} prayers now.</span></span></label>
            <label className="check-line locked" title="These can't be turned off, so someone at risk always gets help"><input type="checkbox" checked disabled /> <span><strong>Safety checks (always on)</strong><span className="small">Crisis help, safeguarding answers and the chat's safety checks keep running, even with Leaf off.</span></span></label>
            <label className="check-line"><input type="checkbox" checked={leaf.humor !== false} onChange={(e) => put('humor', e.target.checked)} /> <span><strong>Allow gentle humor</strong><span className="small">A joke when someone asks for one.</span></span></label>
            <p className="small">Visitors can also hide Leaf just for themselves, from his own window.</p>
          </section>
          <section className="card">
            <h3><Icon name="bolt" size={18} /> Quick actions</h3>
            <button type="button" className="btn outline-dark wide" onClick={() => setTesting(true)}><Icon name="chat" size={16} /> Test Leaf</button>
            <button type="button" className="btn outline-dark wide" onClick={exportReview}><Icon name="send" size={16} /> Save a copy of this review</button>
            <label className="btn outline-dark wide file-btn"><Icon name="inbox" size={16} /> Load a saved review<input type="file" accept="application/json,.json" onChange={(e) => importReview(e.target.files?.[0])} /></label>
            {importNote && <p className="small" role="status">{importNote}</p>}
          </section>
        </aside>

        <div className="leafy-main">
          {testing && (
            <section className="card leafy-tester">
              <h3><Icon name="chat" size={18} /> Test Leaf</h3>
              <form className="row" onSubmit={(e) => { e.preventDefault(); if (testQ.trim()) setTestA(previewAnswer(testQ, leaf)); }}>
                <input value={testQ} onChange={(e) => setTestQ(e.target.value)} placeholder="Ask what a visitor might ask, like &quot;Can I bring my kids?&quot;" aria-label="Question for Leaf" />
                <button className="btn gold" type="submit">Ask</button>
              </form>
              {testA && <div className="leafy-answer"><LeafText text={testA.text} /><p className="small">Answered from: {testA.source}. This uses your changes, even before you save them.</p></div>}
            </section>
          )}

          {tab === 'seasons' && <OfficeSeasons s={s} set={set} me={me} />}
          {tab === 'responses' && (
            <>
              <div className="stats leafy-stats">
                {[['pending', 'book', 'Pending review'], ['approved', 'check', 'Approved'], ['disabled', 'flag', 'Turned off'], ['all', 'tasks', 'Total answers']].map(([st, icon, label]) => (
                  <button key={st} type="button" className={`stat ${rStatus === st ? 'has' : ''}`} onClick={() => { setRStatus(st); setRPage(0); }}>
                    <Icon name={icon} size={30} /><span><span>{label}</span><strong>{st === 'all' ? knowledge.length : rCount(st)}</strong></span>
                  </button>
                ))}
              </div>
              <section className="card">
                <div className="leafy-head">
                  <div>
                    <h3><Icon name="chat" size={20} /> Leaf's answers ({knowledge.length})</h3>
                    <p className="small">Leaf answers everyday questions from this list. They were written as a draft for the clergy to review: approve them, change any words, or turn off the ones you'd rather Leaf didn't give. Safety answers are locked so no one can weaken them.</p>
                  </div>
                  {pendingIds.length > 0 && (confirmAll
                    ? <span className="confirm-line">Approve {pendingIds.length} answers you haven't read one by one? <button type="button" className="btn gold small-btn" onClick={() => { approveIds(pendingIds, true); setConfirmAll(false); }}>Yes, approve them</button> <button type="button" className="btn outline-dark small-btn" onClick={() => setConfirmAll(false)}>Cancel</button></span>
                    : <button type="button" className="btn green small-btn" onClick={() => setConfirmAll(true)}><Icon name="check" size={16} /> Approve all pending ({pendingIds.length})</button>)}
                </div>
                <div className="review-filters">
                  <input type="search" value={rSearch} onChange={(e) => { setRSearch(e.target.value); setRPage(0); }} placeholder="Search answers" aria-label="Search answers" />
                  <select value={rCategory} onChange={(e) => { setRCategory(e.target.value); setRPage(0); }} aria-label="Category">
                    <option value="">All categories</option>
                    {categories.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                  <select value={rStatus} onChange={(e) => { setRStatus(e.target.value); setRPage(0); }} aria-label="Status">
                    <option value="all">Every answer</option><option value="pending">Pending review</option><option value="approved">Approved</option><option value="disabled">Turned off</option><option value="safety">Safety (locked)</option><option value="own">Our own</option>
                  </select>
                </div>
                <div className="leafy-table" role="table" aria-label="Leaf's answers">
                  <div className="leafy-row head" role="row"><span role="columnheader">Question about</span><span role="columnheader">Leaf's answer</span></div>
                  {rShown.slice(rAt * R_PAGE, rAt * R_PAGE + R_PAGE).map((e) => {
                    const st = rStateOf(e);
                    const by = responses.approvals[e.id];
                    return (
                      <div key={e.id} className={`leafy-row s-${st}`} role="row">
                        <span role="cell" className="q">{e.subject.replace(/^./, (c) => c.toUpperCase())}</span>
                        <span role="cell" className="a">
                          {rEditing?.id === e.id ? (
                            <span className="review-edit">
                              <textarea rows={4} value={rEditing.text} onChange={(x) => setREditing({ ...rEditing, text: x.target.value })} aria-label="Leaf's answer" />
                              <span className="small">Placeholders like {'{phone}'} are filled in from the parish settings.</span>
                              <span className="admin-actions"><button type="button" className="btn gold small-btn" onClick={saveResponse}>Keep these words</button><button type="button" className="btn outline-dark small-btn" onClick={() => setREditing(null)}>Cancel</button></span>
                            </span>
                          ) : (
                            <details><summary>{plain(rAnswer(e)).slice(0, 140)}{plain(rAnswer(e)).length > 140 ? '…' : ''}</summary><LeafText text={fillAnswer(rAnswer(e))} />{responses.edited[e.id] && <em className="small">Changed by {responses.edited[e.id].by}, {responses.edited[e.id].on}</em>}</details>
                          )}
                        </span>
                        <span role="cell" className="meta">
                          <span className="cat-chip">{e.category}</span>
                          <span className={`status s-${st}`}>{STATUS_LABEL[st]}</span>{st === 'approved' && by && <span className="small by">by {by.by}, {by.on}</span>}
                          <span className="acts">
                          {st === 'safety' ? <span className="small">Can't be changed here</span> : (
                            <>
                              {st === 'pending' && <button type="button" className="btn green small-btn" onClick={() => approveIds([e.id], true)}><Icon name="check" size={14} /> Approve</button>}
                              {st === 'approved' && <button type="button" className="btn outline-dark small-btn" onClick={() => approveIds([e.id], false)}>Undo</button>}
                              {st === 'disabled'
                                ? <button type="button" className="btn outline-dark small-btn" onClick={() => disableId(e.id, false)}>Turn on</button>
                                : <button type="button" className="btn red-outline small-btn" onClick={() => disableId(e.id, true)}>Turn off</button>}
                              <button type="button" className="btn outline-dark small-btn icon-btn" aria-label="Change the words" title="Change the words" onClick={() => setREditing({ id: e.id, text: rAnswer(e) })}><Icon name="edit" size={14} /></button>
                              {e.own && <button type="button" className="btn outline-dark small-btn" onClick={() => putResponses({ added: responses.added.filter((x) => x.id !== e.id) })}>Remove</button>}
                            </>
                          )}
                          </span>
                        </span>
                      </div>
                    );
                  })}
                  {rShown.length === 0 && <p className="small">No answers match.</p>}
                </div>
                <div className="leafy-pager">
                  <span className="small">Showing {rShown.length ? rAt * R_PAGE + 1 : 0}–{Math.min(rShown.length, rAt * R_PAGE + R_PAGE)} of {rShown.length}</span>
                  <span className="pages">
                    <button type="button" disabled={rAt === 0} onClick={() => setRPage(rAt - 1)} aria-label="Previous page">‹</button>
                    {pageNumbers.map((n, i) => n === '…' ? <span key={`g${i}`}>…</span> : <button key={n} type="button" className={n === rAt ? 'active' : ''} aria-current={n === rAt ? 'page' : undefined} onClick={() => setRPage(n)}>{n + 1}</button>)}
                    <button type="button" disabled={rAt >= rPages - 1} onClick={() => setRPage(rAt + 1)} aria-label="Next page">›</button>
                  </span>
                </div>
              </section>
            </>
          )}

          {tab === 'prayers' && (
            <>
      <section className="card">
        <h2><Icon name="hand" size={22} /> Prayers Leaf uses</h2>
        <p className="small">Leaf prays one of these when someone shares a prayer request in the chat. They are newly written for this project, not traditional prayers of the Church, so please read them before the site goes live: approve the ones you're happy with, change any words, and remove any you'd rather Leaf didn't use.</p>
        <p className="review-counts"><span><strong>{counts.approved}</strong> of {OCCASIONS.length} approved</span><span><strong>{counts.removed}</strong> removed</span><span><strong>{counts.own}</strong> of your own</span></p>
        <div className="review-filters">
          <select value={category} onChange={(e) => { setCategory(Number(e.target.value)); setPage(0); }} aria-label="Category">
            <option value={0}>All categories</option>
            {prayerData.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(0); }} aria-label="Status">
            <option value="all">Every prayer</option><option value="waiting">Not yet reviewed</option><option value="approved">Approved</option><option value="own">Our own</option><option value="removed">Removed</option>
          </select>
          <input type="search" value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} placeholder="Search the prayers" aria-label="Search the prayers" />
          <button type="button" className="btn outline-dark small-btn" onClick={approveShown}>Approve these {shown.filter((o) => !o.own && !removed.has(o.number)).length}</button>
        </div>
        <ul className="review-list">
          {shown.slice(at * PAGE, at * PAGE + PAGE).map((o) => {
            const st = stateOf(o);
            const cat = prayerData.categories.find((c) => c.id === o.category)?.name;
            return (
              <li key={o.number} className={`review-${st}`}>
                <div className="review-head">
                  <strong>{edited(o.number)?.title || o.title}</strong>
                  <span className="small">{cat}</span>
                  <span className="source-tag">{o.own ? `Written by ${(o as any).by || 'the parish'}` : 'Written for this project'}</span>
                  <span className={`status s-${st}`}>{{ removed: 'Removed', own: 'Our own', approved: `Approved${approvedNote(review.approvals, o.number)}`, waiting: 'Not reviewed' }[st]}</span>
                </div>
                {editing?.number === o.number ? (
                  <div className="review-edit">
                    <label>Title<input value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} /></label>
                    <label>The words Leaf prays<textarea rows={4} value={editing.text} onChange={(e) => setEditing({ ...editing, text: e.target.value })} /></label>
                    <div className="admin-actions"><button type="button" className="btn gold small-btn" onClick={saveEdit}>Keep these words</button><button type="button" className="btn outline-dark small-btn" onClick={() => setEditing(null)}>Cancel</button></div>
                  </div>
                ) : <p>{words(o)}{edited(o.number) && <em className="small"> (changed by the clergy)</em>}</p>}
                {editing?.number !== o.number && (
                  <div className="review-actions">
                    {st === 'removed'
                      ? <button type="button" className="btn outline-dark small-btn" onClick={() => toggle('removed', o.number, false)}>Put it back</button>
                      : <>
                          {!o.own && <button type="button" className={`btn small-btn ${st === 'approved' ? 'outline-dark' : 'gold'}`} onClick={() => toggle('approved', o.number, st !== 'approved')}>{st === 'approved' ? 'Undo approval' : 'Approve'}</button>}
                          <button type="button" className="btn outline-dark small-btn" onClick={() => setEditing({ number: o.number, title: edited(o.number)?.title || o.title, text: words(o) })}>Change the words</button>
                          <button type="button" className="btn outline-dark small-btn" onClick={() => toggle('removed', o.number, true)}>Remove</button>
                        </>}
                  </div>
                )}
              </li>
            );
          })}
          {shown.length === 0 && <li className="small">No prayers match.</li>}
        </ul>
        {pages > 1 && (
          <div className="pager">
            <button type="button" className="btn outline-dark small-btn" disabled={at === 0} onClick={() => setPage(at - 1)}>‹ Previous</button>
            <span className="small">Page {at + 1} of {pages} · {shown.length} prayers</span>
            <button type="button" className="btn outline-dark small-btn" disabled={at >= pages - 1} onClick={() => setPage(at + 1)}>Next ›</button>
          </div>
        )}
      </section>

            </>
          )}

          {tab === 'missed' && (
            <section className="card">
              <h2><Icon name="flag" size={22} /> Questions Leaf couldn't answer</h2>
              <p className="small">Leaf keeps the words of each question he couldn't answer for 60 days, with no name or account, so you can teach him. Answer one and he'll know it next time; dismiss the ones that don't need an answer.</p>
              {missed.length === 0 ? <p>Nothing waiting. Leaf has answered everything he was asked.</p> : (
                <ul className="missed-list">
                  {missed.map((m) => (
                    <li key={m.q}>
                      <span className="q">"{m.q}"</span>
                      <span className="small">{m.count > 1 ? `asked ${m.count} times · ` : ''}{new Date(m.at).toLocaleDateString()}</span>
                      <span className="admin-actions">
                        <button type="button" className="btn gold small-btn" onClick={() => { setOwnDraft({ question: m.q.replace(/^./, (c) => c.toUpperCase()), answer: '', words: '' }); setOwnAdded(''); setTab('add'); }}>Answer it</button>
                        <button type="button" className="btn outline-dark small-btn" onClick={() => { dismissMissed(m.q); setMissed(loadMissed()); }}>Dismiss</button>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {tab === 'add' && (
            <>
              <section className="card">
                <h2><Icon name="chat" size={22} /> Add your own answer</h2>
                <p className="small">For something particular to this parish, like your festival, parking on feast days or the church school.</p>
                <form className="stack-form" onSubmit={addOwnResponse}>
                  <label>The question<input value={ownDraft.question} onChange={(e) => setOwnDraft({ ...ownDraft, question: e.target.value })} placeholder="When is the parish festival?" /></label>
                  <label>Other words people might use, separated by commas<input value={ownDraft.words} onChange={(e) => setOwnDraft({ ...ownDraft, words: e.target.value })} placeholder="festival, glendi, food fair" /></label>
                  <label>Leaf's answer<textarea rows={4} value={ownDraft.answer} onChange={(e) => setOwnDraft({ ...ownDraft, answer: e.target.value })} placeholder="Our festival is the first weekend of October, with food, music and church tours. Everyone is welcome!" /></label>
                  <button className="btn gold" type="submit">Add this answer</button>
                  {ownAdded && <p className="notice" role="status">Added "{ownAdded}". Press <strong>Save changes</strong> below, then try it with Test Leaf.</p>}
                </form>
              </section>
      <section className="card">
        <h2><Icon name="edit" size={22} /> Add your own prayer</h2>
        <form className="stack-form" onSubmit={addOwn}>
          <div className="row">
            <label>Title<input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="For our parish festival" /></label>
            <label>Category<select value={draft.category} onChange={(e) => setDraft({ ...draft, category: Number(e.target.value) })}>{prayerData.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
          </div>
          <label>Words that should bring it up, separated by commas<input value={draft.keywords} onChange={(e) => setDraft({ ...draft, keywords: e.target.value })} placeholder="festival, glendi, fundraiser" /></label>
          <label>The prayer<textarea rows={4} value={draft.prayer} onChange={(e) => setDraft({ ...draft, prayer: e.target.value })} placeholder="Lord, bless our festival and all who come to it…" /></label>
          <button className="btn gold" type="submit">Add this prayer</button>
          {added && <p className="notice" role="status">Added "{added}". Press <strong>Save changes</strong> below, and Leaf will pray it when someone asks for prayers about it.</p>}
        </form>
      </section>

            </>
          )}

          {tab === 'safety' && (
            <>
      <section className="card">
        <h2><Icon name="shield" size={22} /> Prayers for someone who may be at risk</h2>
        <p className="small">When someone writes about self-harm, Leaf blocks the message, sends crisis resources (988 and the parish's contacts), then one of these prayers, and tells the clergy. You can approve them and change their words. They can't be removed, so no one is ever left without one.</p>
        <ul className="review-list">
          {SUPPORT_PRAYERS.map((p) => {
            const ok = supportReview.approved.includes(p.number);
            const approvalNote = approvedNote(supportReview.approvals, p.number);
            const text = supportReview.edited[String(p.number)]?.text || p.text;
            const key = 1e6 + p.number; // keeps the editor separate from the prayer list above
            return (
              <li key={p.number} className={ok ? 'review-approved' : 'review-waiting'}>
                <div className="review-head"><strong>{p.title}</strong><span className="small">{p.scripture}</span><span className="source-tag">Written for this project</span><span className={`status s-${ok ? 'approved' : 'waiting'}`}>{ok ? `Approved${approvalNote}` : 'Not reviewed'}</span></div>
                {editing?.number === key ? (
                  <div className="review-edit">
                    <label>The words Leaf sends<textarea rows={5} value={editing.text} onChange={(e) => setEditing({ ...editing, text: e.target.value })} /></label>
                    <div className="admin-actions">
                      <button type="button" className="btn gold small-btn" onClick={() => { put('support', { ...supportReview, edited: { ...supportReview.edited, [p.number]: { text: editing.text, by: me.name } }, approved: [...new Set([...supportReview.approved, p.number])], approvals: withApproval(supportReview.approvals, [p.number], true) }); setEditing(null); }}>Keep these words</button>
                      <button type="button" className="btn outline-dark small-btn" onClick={() => setEditing(null)}>Cancel</button>
                    </div>
                  </div>
                ) : (
                  <>
                    <details><summary className="small">Read the prayer</summary><p>{text}</p></details>
                    <div className="review-actions">
                      <button type="button" className={`btn small-btn ${ok ? 'outline-dark' : 'gold'}`} onClick={() => put('support', { ...supportReview, approved: ok ? supportReview.approved.filter((n) => n !== p.number) : [...supportReview.approved, p.number], approvals: withApproval(supportReview.approvals, [p.number], !ok) })}>{ok ? 'Undo approval' : 'Approve'}</button>
                      <button type="button" className="btn outline-dark small-btn" onClick={() => setEditing({ number: key, title: p.title, text })}>Change the words</button>
                    </div>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      </section>
              <section className="card">
                <h2><Icon name="shield" size={22} /> Safety answers</h2>
                <p className="small">Leaf's answers about crisis, abuse and safeguarding are locked: no one at the parish, including the bishop, can change or turn them off. They point to 911, 988 and the outside hotlines as well as the parish's safeguarding person, so a concern about anyone at the parish can still be reported. Find them under Answers with the status "Safety · locked".</p>
                <button type="button" className="btn outline-dark small-btn" onClick={() => { setTab('responses'); setRStatus('safety'); setRPage(0); }}>Show the safety answers</button>
              </section>
            </>
          )}

          <div className="leafy-cards">
            <button type="button" className="leafy-card new" onClick={() => setTab('add')}><Icon name="edit" size={22} /><strong>Add your own answer</strong><span className="small">Questions particular to this parish.</span></button>
            <button type="button" className="leafy-card" onClick={() => setTab('prayers')}><Icon name="hand" size={22} /><strong>Prayers</strong><span className="small">The {OCCASIONS.length} prayers Leaf can share.</span></button>
            <button type="button" className="leafy-card" onClick={() => setTab('safety')}><Icon name="shield" size={22} /><strong>Safety and crisis</strong><span className="small">{SUPPORT_PRAYERS.length} crisis prayers and the locked safety answers.</span></button>
            <button type="button" className="leafy-card" onClick={() => setTesting(true)}><Icon name="chat" size={22} /><strong>Test Leaf</strong><span className="small">Ask a question and see his answer.</span></button>
          </div>
        </div>
      </div>
    </div>
  );
}
