import { useEffect, useRef, useState } from 'react';
import Icon from '../Icons';
import icons from '../data/icons.json';
import { formatDate } from '../lib/church';
import { type Directory, type Mail, directory, homeOf, loadMail, markRead, otherSide, sendLetter, unread } from '../lib/letters';

// Letters between parishes. First a directory: every other parish on this website (and the diocese), each with
// its patron saint's icon and its head clergy. Opening one shows the conversation between the head clergy of the
// two parishes, which both sides' head clergy share.
const when = (iso: string) => {
  const d = new Date(iso);
  return d.toDateString() === new Date().toDateString()
    ? d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
    : formatDate(d, { month: 'short', day: 'numeric' });
};
const ROLE: Record<string, string> = { bishop: 'Bishop', rector: 'Rector', deacon: 'Head deacon' };

function ParishIcon({ d, size = 64 }: { d: Directory; size?: number }) {
  const icon = d.icon && (icons as any)[d.icon];
  if (icon) return <img className="parish-icon" src={`img/icons/${d.icon}.webp`} alt={`Icon of ${icon.name}`} width={size} height={Math.round(size * icon.h / icon.w)} />;
  return <span className="parish-icon none" style={{ width: size, height: Math.round(size * 1.3) }}><Icon name="cross" size={Math.round(size * 0.55)} /></span>;
}

export default function Letters({ me, local, onUnread }: { me: any; local: any[]; onUnread?: (n: number) => void }) {
  const [list, setList] = useState<Directory[]>([]);
  const [mail, setMail] = useState<Mail>({ letters: [], seen: {} });
  const [open, setOpen] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const end = useRef<HTMLDivElement>(null);
  const refresh = async () => {
    const [d, m] = await Promise.all([directory(me, local), loadMail(me)]);
    setList(d); setMail(m);
    onUnread?.(Object.values(unread(me, m)).reduce((a, b) => a + b, 0));
  };
  useEffect(() => {
    refresh();
    const t = window.setInterval(refresh, 20000);
    return () => window.clearInterval(t);
  }, [me.id]);
  useEffect(() => { if (open) markRead(me, open).then(refresh); }, [open]);
  useEffect(() => { const el = end.current; if (el) el.scrollTop = el.scrollHeight; }, [open, mail.letters.length]);

  const waiting = unread(me, mail);
  const last = (home: string) => mail.letters.filter((l) => otherSide(me, l) === home).slice(-1)[0];
  const shown = list.filter((d) => !search || `${d.name} ${d.city} ${d.heads.map((h) => h.name).join(' ')}`.toLowerCase().includes(search.toLowerCase()));
  const parish = list.find((d) => d.home === open);
  const thread = mail.letters.filter((l) => otherSide(me, l) === open);

  const send = async (e) => {
    e.preventDefault();
    if (!draft.trim() || !open) return;
    setError('');
    try { await sendLetter(me, open, draft.trim()); setDraft(''); refresh(); } catch (err: any) { setError(err.message || 'The letter could not be sent.'); }
  };

  if (parish) {
    return (
      <section className="card letters">
        <button type="button" className="linklike letters-back" onClick={() => setOpen(null)}>← All parishes</button>
        <header className="letters-head">
          <ParishIcon d={parish} size={56} />
          <div>
            <h2>{parish.name}</h2>
            <p className="small">{parish.heads.map((h) => `${h.name} (${ROLE[h.role] || h.role})`).join(', ')}</p>
            <p className="small">Between the head clergy of {homeOf(me)} and {parish.home}. No one else can read it.</p>
          </div>
        </header>
        <div className="letters-scroll" ref={end}>
          {thread.length === 0 && <p className="small">No letters yet. Write the first one.</p>}
          {thread.map((l) => {
            const ours = l.from === homeOf(me);
            return (
              <article key={l.id} className={`letter ${ours ? 'mine' : ''}`}>
                <span className="small letter-who"><strong>{l.by === me.id ? 'You' : l.byName}</strong> · {ours ? homeOf(me) : parish.home} · {when(l.at)}</span>
                <p>{l.text}</p>
              </article>
            );
          })}
        </div>
        <form className="composer" onSubmit={send}>
          <label className="sr-only" htmlFor="letter-text">Write to {parish.name}</label>
          <textarea id="letter-text" rows={2} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={`Write to the clergy of ${parish.home}`} maxLength={2000} />
          <button className="send" type="submit" aria-label="Send"><Icon name="send" size={20} /></button>
        </form>
        {error && <p className="notice warn">{error}</p>}
      </section>
    );
  }

  return (
    <section className="card letters">
      <header className="room-head">
        <span className="room-icon"><Icon name="mail" size={24} /></span>
        <div><h2>Letters between parishes</h2><p className="small">For the bishop, the rectors and the head deacons. Choose a parish to write to its head clergy; your parish's head clergy share the conversation. Letters are private and are kept for a year.</p></div>
      </header>
      <input className="letters-search" type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Find a parish, a town or a name" aria-label="Find a parish" />
      <ul className="parish-directory">
        {shown.map((d) => {
          const l = last(d.home);
          const n = waiting[d.home] || 0;
          return (
            <li key={d.home}>
              <button type="button" onClick={() => setOpen(d.home)} aria-label={`Open letters with ${d.name}${n ? `, ${n} unread` : ''}`}>
                <ParishIcon d={d} />
                {n > 0 && <b className="shell-count dir-count">{n}</b>}
                <strong>{d.name}</strong>
                {d.city && <span className="small">{d.city}</span>}
                <span className="small dir-heads">{d.heads.map((h) => h.name).join(' · ')}</span>
                {l && <span className="small dir-last">{when(l.at)}: {l.text}</span>}
              </button>
            </li>
          );
        })}
        {shown.length === 0 && <li className="small">No parish matches.</li>}
      </ul>
    </section>
  );
}
