import { useState } from 'react';
import parish from '../data/parish.json';
import PageHead from './PageHead.jsx';
import { check, kinds, priorities, priority, ticketNumber } from '../lib/tickets.js';
import { formatDate } from '../lib/church.js';

const STORE = 'parish-demo-tickets';
const load = () => { try { return JSON.parse(localStorage.getItem(STORE) || '[]'); } catch { return []; } };
const save = (list) => { try { localStorage.setItem(STORE, JSON.stringify(list)); } catch { /* private window */ } };

const PAGES = ['Home', 'Plan a Visit', 'Services', 'Watch Live', 'About', 'Parish Life', 'Contact', 'Give', 'Nearby Parishes', 'Members and chat', 'Leaf', 'Parish email', 'Whole site'];

export default function Support() {
  const blank = { kind: '', page: 'Whole site', name: '', email: '', details: '' };
  const [form, setForm] = useState(blank);
  const [problems, setProblems] = useState([]);
  const [tickets, setTickets] = useState(load);
  const [sent, setSent] = useState(null);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const kind = kinds.find((k) => k.id === form.kind);

  const submit = (e) => {
    e.preventDefault();
    const p = check(form);
    setProblems(p);
    if (p.length) return;
    const t = { ...form, number: ticketNumber(tickets.length + 1), created: new Date().toISOString(), status: 'open', level: priority(form) };
    const next = [t, ...tickets];
    setTickets(next);
    save(next);
    setSent(t);
    setForm(blank);
  };

  return (
    <>
      <PageHead title="Support" lead="Report a problem with the website or ask for an update. Each request gets a ticket number so you can follow it." icon="kyriaki" symbol="info" />
      <div className="grid-2">
        <section className="card">
          <h2>Submit a ticket</h2>
          {sent && (
            <p className="notice">
              Ticket <strong>{sent.number}</strong> received ({priorities[sent.level].name.toLowerCase()} priority). You'll hear back {priorities[sent.level].answer}.
              <br /><span className="small">Demo only: nothing was sent. On a parish's real site, this goes to the site's maintainer and a copy is emailed to you.</span>
            </p>
          )}
          <form className="stack-form" onSubmit={submit}>
            <fieldset className="kinds">
              <legend>What do you need?</legend>
              {kinds.map((k) => (
                <label key={k.id} className={form.kind === k.id ? 'on' : ''}>
                  <input type="radio" name="kind" value={k.id} checked={form.kind === k.id} onChange={set('kind')} />
                  <strong>{k.name}</strong>
                  <span className="small">{k.hint}</span>
                </label>
              ))}
            </fieldset>
            <label>Which page?
              <select value={form.page} onChange={set('page')}>{PAGES.map((p) => <option key={p}>{p}</option>)}</select>
            </label>
            <label>Details<textarea rows="5" value={form.details} onChange={set('details')} placeholder="What's wrong, or what should change? Include the new text or times if you have them." /></label>
            <label>Your name<input value={form.name} onChange={set('name')} /></label>
            <label>Email for the reply<input type="email" value={form.email} onChange={set('email')} /></label>
            {kind && <p className="small">Expected answer: {priorities[priority(form)].answer}.</p>}
            {problems.length > 0 && <ul className="notice warn">{problems.map((p) => <li key={p}>{p}</li>)}</ul>}
            <button className="btn gold" type="submit">Submit ticket</button>
          </form>
        </section>
        <section className="card">
          <h2>Your tickets</h2>
          {tickets.length === 0 ? <p className="small">Tickets you submit from this browser are listed here.</p> : (
            <ul className="tickets">
              {tickets.map((t) => (
                <li key={t.number}>
                  <div><strong>{t.number}</strong> <span className={`tag p-${t.level}`}>{priorities[t.level].name}</span> <span className="tag status">{t.status}</span></div>
                  <div>{kinds.find((k) => k.id === t.kind)?.name} · {t.page}</div>
                  <div className="small">{formatDate(new Date(t.created), { month: 'short', day: 'numeric', year: 'numeric' })}: {t.details.slice(0, 120)}{t.details.length > 120 ? '…' : ''}</div>
                </li>
              ))}
            </ul>
          )}
          <h3>What's included</h3>
          <p className="small">Hosting, fixes and updates to service times, announcements, pictures and text are part of the parish's monthly plan. New features are quoted separately. Something urgent on a Sunday? Call the parish office at {parish.phone}.</p>
        </section>
      </div>
    </>
  );
}
