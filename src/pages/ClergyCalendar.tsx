import { useState } from 'react';
import Icon from '../Icons';
import { upcomingFeasts } from '../lib/church';

// The clergy calendar as a real month calendar: time off, sick days, holidays, travel and retreats, with the
// parish's events and the great feasts shown too, so the clergy can see at a glance who is away when. Tap a day
// to add time away starting that day; tap an entry to change or remove it. Only the top of the parish (the rector,
// the bishop) sees why someone is away and can change entries; everyone else sees "Away", so a sick day or a
// private reason stays private.
type Entry = { who: string; from: string; to: string; kind: string; note?: string };
const KINDS = ['Time off', 'Sick day', 'Holiday', 'Travel', 'Retreat'];
const KIND_CLASS: Record<string, string> = { 'Time off': 'k-off', 'Sick day': 'k-sick', Holiday: 'k-holiday', Travel: 'k-travel', Retreat: 'k-retreat' };
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function ClergyCalendar({ entries, clergy, events, onChange, full = true }: {
  entries: Entry[]; clergy: { name: string }[]; events: { date: string; title: string; time?: string }[]; onChange: (next: Entry[]) => void; full?: boolean;
}) {
  const today = new Date();
  const [month, setMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [editing, setEditing] = useState<{ index: number | null; entry: Entry } | null>(null);
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const start = new Date(first.getFullYear(), first.getMonth(), 1 - first.getDay()); // the Sunday on or before the 1st
  const days = Array.from({ length: 42 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
  const weeks = days[35].getMonth() !== month.getMonth() ? 5 : 6;
  const feasts = upcomingFeasts(new Date(month.getFullYear(), month.getMonth() - 1, 1), 20);

  const on = (d: string) => entries.map((e, i) => ({ e, i })).filter(({ e }) => e.from && e.from <= d && d <= (e.to || e.from));
  const startNew = (d: string) => full && setEditing({ index: null, entry: { who: clergy[0]?.name || '', from: d, to: d, kind: 'Time off', note: '' } });
  const save = () => {
    if (!editing) return;
    const e = { ...editing.entry, to: editing.entry.to && editing.entry.to >= editing.entry.from ? editing.entry.to : editing.entry.from };
    onChange(editing.index === null ? [...entries, e] : entries.map((x, i) => (i === editing.index ? e : x)));
    setEditing(null);
  };
  const remove = () => { if (editing?.index !== null) onChange(entries.filter((_, i) => i !== editing.index)); setEditing(null); };
  const set = (k: keyof Entry) => (ev) => setEditing({ ...editing, entry: { ...editing.entry, [k]: ev.target.value } });
  const shift = (n: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1));
  const inMonth = entries.filter((e) => e.from && e.from <= iso(new Date(month.getFullYear(), month.getMonth() + 1, 0)) && (e.to || e.from) >= iso(first));

  return (
    <div className="cal">
      <div className="cal-bar">
        <button type="button" className="btn outline-dark small-btn" onClick={() => shift(-1)} aria-label="Previous month">‹</button>
        <h3>{month.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</h3>
        <button type="button" className="btn outline-dark small-btn" onClick={() => shift(1)} aria-label="Next month">›</button>
        <button type="button" className="btn outline-dark small-btn" onClick={() => setMonth(new Date(today.getFullYear(), today.getMonth(), 1))}>Today</button>
        <span className="cal-key">{(full ? KINDS : ['Away']).map((k) => <span key={k} className={`chip ${KIND_CLASS[k] || 'k-off'}`}>{k}</span>)}<span className="chip k-event">Event</span><span className="chip k-feast">Feast</span></span>
      </div>
      <div className="cal-grid" role="grid" aria-label={`Clergy calendar, ${month.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}`}>
        {WEEKDAYS.map((w) => <div key={w} className="cal-head" role="columnheader">{w}</div>)}
        {days.slice(0, weeks * 7).map((d) => {
          const key = iso(d);
          const away = on(key);
          const evs = events.filter((e) => e.date === key);
          const fs = feasts.filter((f) => iso(f.day) === key);
          return (
            <div key={key} role="gridcell" className={`cal-day ${d.getMonth() !== month.getMonth() ? 'other' : ''} ${key === iso(today) ? 'today' : ''}`}
              onClick={() => startNew(key)} title={full ? `Add time away on ${d.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}` : undefined}>
              <span className="cal-num">{d.getDate()}</span>
              {fs.map((f) => <span key={f.name} className="chip k-feast" onClick={(e) => e.stopPropagation()}>✨ {f.name}</span>)}
              {evs.map((e) => <span key={e.title} className="chip k-event" onClick={(ev) => ev.stopPropagation()}>📅 {e.title}</span>)}
              {away.map(({ e, i }) => (
                full
                  ? <button key={i} type="button" className={`chip ${KIND_CLASS[e.kind] || 'k-off'}`} onClick={(ev) => { ev.stopPropagation(); setEditing({ index: i, entry: { ...e } }); }}>
                      {e.who.split(' ').slice(0, 2).join(' ')}: {e.kind}
                    </button>
                  : <span key={i} className="chip k-off">{e.who.split(' ').slice(0, 2).join(' ')}: Away</span>
              ))}
            </div>
          );
        })}
      </div>
      <p className="small">{full
        ? <>Tap a day to add time away. Tap an entry to change or remove it. Then press <strong>Save changes</strong> below. Only you{' '}and the bishop see why someone is away; everyone else sees "Away".</>
        : <>Shows who is away. Only the rector changes the clergy calendar and sees why someone is away.</>}</p>

      {editing && (
        <div className="cal-form card">
          <h3><Icon name="calendar" size={20} /> {editing.index === null ? 'Add time away' : 'Change time away'}</h3>
          <div className="row">
            <label>Who
              <input list="clergy-names" value={editing.entry.who} onChange={set('who')} />
              <datalist id="clergy-names">{clergy.map((c) => <option key={c.name} value={c.name} />)}</datalist>
            </label>
            <label>Kind<select value={editing.entry.kind} onChange={set('kind')}>{KINDS.map((k) => <option key={k}>{k}</option>)}</select></label>
            <label>From<input type="date" value={editing.entry.from} onChange={set('from')} /></label>
            <label>To<input type="date" value={editing.entry.to} onChange={set('to')} /></label>
          </div>
          <label>Note (who covers? when back?)<input value={editing.entry.note || ''} onChange={set('note')} /></label>
          <div className="admin-actions">
            <button type="button" className="btn gold" onClick={save}>{editing.index === null ? 'Add' : 'Done'}</button>
            {editing.index !== null && <button type="button" className="btn outline-dark" onClick={remove}>Remove</button>}
            <button type="button" className="btn outline-dark" onClick={() => setEditing(null)}>Cancel</button>
          </div>
        </div>
      )}

      <h3 className="cal-list-title">This month</h3>
      {inMonth.length === 0 ? <p className="small">No one is away this month.</p> : (
        <ul className="list">
          {inMonth.map((e, i) => <li key={i}><strong>{e.who}</strong>: {full ? e.kind : 'Away'}, {e.from}{e.to && e.to !== e.from ? ` to ${e.to}` : ''}{full && e.note ? ` (${e.note})` : ''}</li>)}
        </ul>
      )}
    </div>
  );
}
