import { useState } from 'react';
import parish from './lib/settings';
import { addToInbox } from './lib/inbox';
import Icon from './Icons';

// Asking the clergy for a sacrament or a visit: confession, baptism, a wedding, a funeral, a house blessing, a
// visit at home or in hospital, or a talk with the priest. It goes to the clergy only (not the council or the
// office staff), who mark it scheduled and done; the person sees that on their Account overview. It asks for no
// more than the clergy need to arrange it: never the content of a confession, never medical details.
export const PASTORAL = ['Confession', 'Baptism or chrismation', 'Wedding', 'Funeral or memorial', 'House blessing', 'Visit at home or in hospital', 'A talk with the priest'];

export default function PastoralRequest({ me }: { me?: any }) {
  const [f, setF] = useState({ type: PASTORAL[0], when: '', name: me?.name || '', contact: '', website: '' });
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const set = (k: string) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = (e) => {
    e.preventDefault();
    if (f.website) return; // a bot filled the hidden box
    if (!f.name.trim() || (!me && f.contact.trim().length < 5)) { setError('Add your name and a phone number or email so the clergy can reach you.'); return; }
    addToInbox({ kind: 'pastoral', who: f.name.trim(), from: f.name.trim(), account: me?.id, home: parish.shortName, type: f.type, when: f.when.trim().slice(0, 200), contact: f.contact.trim().slice(0, 120), text: `${f.type}${f.when.trim() ? ` · ${f.when.trim()}` : ''}`, status: 'new' } as any);
    setSent(true);
  };
  if (sent) return <p className="notice" role="status">Thank you. The clergy have your request for <strong>{f.type.toLowerCase()}</strong> and will be in touch{me ? '; you can see when it\'s scheduled on your Account overview' : ''}.</p>;
  return (
    <form className="stack-form pastoral-form" onSubmit={submit}>
      <label>What would you like to ask for?
        <select value={f.type} onChange={set('type')}>{PASTORAL.map((p) => <option key={p}>{p}</option>)}</select>
      </label>
      <label>Days and times that suit you (optional)<input value={f.when} onChange={set('when')} maxLength={200} placeholder="Weekday evenings, or after Liturgy on Sunday" /></label>
      {!me && <label>Your name<input value={f.name} onChange={set('name')} maxLength={60} required /></label>}
      <label>{me ? 'Phone or email, if the clergy should use a different one (optional)' : 'Phone or email'}<input value={f.contact} onChange={set('contact')} maxLength={120} /></label>
      <input className="hp" tabIndex={-1} autoComplete="off" value={f.website} onChange={set('website')} aria-hidden="true" />
      <p className="small">Only the clergy see this. Please don't write what you want to confess, or medical details; the priest will talk with you.</p>
      {error && <p className="notice warn">{error}</p>}
      <button className="btn gold" type="submit"><Icon name="send" size={16} /> Send to the clergy</button>
    </form>
  );
}
