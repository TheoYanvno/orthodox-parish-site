import { useState } from 'react';
import parish from '../data/parish.json';
import Icon from '../Icons';
import { loadArchive } from '../lib/archive';
import { call, live } from '../lib/api';
import { loadActivity, logActivity } from '../lib/activity';
import { archiveDays } from '../lib/retention';
import { OTHERS, SAMPLE, loadAccounts } from './Members';

// The private chat archive, for a safety or legal matter. Open to the rector, the bishop and the safeguarding
// person only. Read-only: nothing here can be changed or deleted by anyone; messages leave by themselves after a
// year. Every opening needs a reason and is recorded, and each side sees when the other opened it, so no one can
// look, or look away, unnoticed.
export default function OfficeArchive({ me }: { me: any }) {
  const [reason, setReason] = useState('');
  const [open, setOpen] = useState(false);
  const [room, setRoom] = useState('');
  const [search, setSearch] = useState('');
  const names = Object.fromEntries([...SAMPLE, ...loadAccounts(), ...Object.values(OTHERS)].map((p: any) => [p.id, p.name]));
  const openings = loadActivity().filter((a) => a.kind === 'archive');
  const [fromServer, setFromServer] = useState<any[] | null>(null); // the real site: the server sends the archive
  const [error, setError] = useState('');
  const items = open ? (fromServer || loadArchive()).filter((m) => (!room || m.room === room) && (!search || `${names[m.by] || m.by} ${m.text}`.toLowerCase().includes(search.toLowerCase())))
    .sort((a, b) => (a.at < b.at ? 1 : -1)) : [];
  const start = async () => {
    if (reason.trim().length < 10) return;
    if (live) { // the server records the opening and its reason itself
      try {
        const r = await call('POST', '/api/archive', { reason: reason.trim() });
        setFromServer(r.messages.map((m) => ({ ...m, by: m.by })));
        r.messages.forEach((m) => { names[m.by] = names[m.by] || m.name; });
      } catch (e: any) { setError(e.message); return; }
    } else logActivity(me.name, `Opened the chat archive. Reason: "${reason.trim()}"`, 'archive');
    setOpen(true);
  };
  return (
    <section className="card">
      <h2><Icon name="shield" size={22} /> Chat archive</h2>
      <p className="small">Messages that have left the chat, kept for {archiveDays()} days for a safety or legal matter, then deleted by themselves. Only the rector, the bishop and the safeguarding person ({(parish.safeguarding as any).person || parish.safeguarding.name}) can open it. Nothing here can be changed or deleted. Each opening is recorded with its reason, and the others can see it.</p>
      {openings.length > 0 && (
        <details className="drop"><summary><Icon name="activity" size={18} /> Who has opened the archive ({openings.length})</summary>
          <ul className="activity log">{openings.map((a, i) => <li key={i}><span><strong>{a.who}</strong> · {a.what.replace('Opened the chat archive. ', '')}</span><time>{new Date(a.at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</time></li>)}</ul>
        </details>
      )}
      {!open ? (
        <div className="stack-form archive-gate">
          <label>Why are you opening the archive?<input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="For example: a parent's complaint about a message in Seedlings in November" /></label>
          <button type="button" className="btn wine" disabled={reason.trim().length < 10} onClick={start}>Open the archive</button>
          {error && <p className="notice warn">{error}</p>}
          <span className="small">Your name, the time and this reason are recorded where the others can see them.</span>
        </div>
      ) : (
        <>
          <div className="review-filters">
            <select value={room} onChange={(e) => setRoom(e.target.value)} aria-label="Room"><option value="">All rooms</option><option value="network">{parish.chat.networkName}</option><option value="youth">{parish.chat.youth.name}</option><option value="trunk">{(parish.chat as any).trunkName || 'The Trunk'}</option></select>
            <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search names and words" aria-label="Search the archive" />
          </div>
          {items.length === 0 ? <p className="small">No archived messages{search || room ? ' match' : ' yet: messages move here 30 days after they are posted'}.</p> : (
            <ul className="activity log">
              {items.map((m, i) => <li key={i}><Icon name={m.room === 'youth' ? 'sprout' : 'chat'} size={18} /><span><strong>{m.by === 'leaf' ? 'Leaf' : names[m.by] || m.by}</strong> · {m.text}</span><time>{new Date(m.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</time></li>)}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
