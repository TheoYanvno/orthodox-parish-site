import { useEffect, useRef, useState } from 'react';
import parish from '../data/parish.json';
import terms from '../data/terms.json';
import PageHead from './PageHead';
import { formatDate } from '../lib/church';

/** Fills in the room names and ages from the parish settings. */
export function fillTerms(text: string): string {
  const c = parish.chat;
  const v = { network: c.networkName, youth: c.youth.name, adultAge: c.adultMinAge, youthMin: c.youth.minAge, youthMax: c.youth.maxAge };
  return text.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ''));
}

/** Whether the clergy have approved the terms (parish office page). Accounts open only after that. */
export const termsApproved = () => Boolean(parish.terms?.approvedBy && parish.terms?.approvedOn);

// The terms and agreements every member accepts when making an account.
export default function Terms() {
  const approved = termsApproved();
  return (
    <>
      <PageHead title={terms.title} lead={`What every member of ${parish.chat.networkName} agrees to, and what parents and guardians agree to for a youth account.`} symbol="book" />
      {approved
        ? <p className="notice">Version {parish.terms.version}, approved by {parish.terms.approvedBy} on {formatDate(new Date(`${parish.terms.approvedOn}T12:00`), { month: 'long', day: 'numeric', year: 'numeric' })}.</p>
        : <p className="notice warn"><strong>Draft for clergy review.</strong> These terms are waiting for the clergy to review and approve them on the parish office page. New accounts open once they are approved.</p>}
      <div className="with-side">
        <nav className="side card" aria-label="Sections">
          {terms.sections.map((s) => <a key={s.id} href={`#/terms?${s.id}`} onClick={(e) => { e.preventDefault(); document.getElementById(`terms-${s.id}`)?.scrollIntoView({ behavior: 'smooth' }); }}>{s.heading}</a>)}
        </nav>
        <div>
          {terms.sections.map((s) => (
            <section key={s.id} id={`terms-${s.id}`} className="card terms-section">
              <h2>{s.heading}</h2>
              <ul className="list">{s.points.map((p) => <li key={p}>{fillTerms(p)}</li>)}</ul>
            </section>
          ))}
          <section className="card terms-section">
            <h2>Safeguarding contact</h2>
            <p>{parish.safeguarding.name}: {parish.safeguarding.email} · {parish.safeguarding.phone}</p>
            <p className="small">{parish.safeguarding.about}</p>
          </section>
        </div>
      </div>
    </>
  );
}

/** The terms themselves, for the page and for the sign-up window. */
function TermsSections() {
  return (
    <>
      {terms.sections.map((s) => (
        <section key={s.id} className="terms-section">
          <h3>{s.heading}</h3>
          <ul className="list">{s.points.map((p) => <li key={p}>{fillTerms(p)}</li>)}</ul>
        </section>
      ))}
      <section className="terms-section">
        <h3>Safeguarding contact</h3>
        <p>{parish.safeguarding.name}: {parish.safeguarding.email} · {parish.safeguarding.phone}</p>
      </section>
    </>
  );
}

/**
 * The terms in a window that opens when someone presses "Create account". "I accept" works only once they
 * have scrolled to the end; accepting creates the account and sends it to the clergy for approval.
 */
export function TermsDialog({ home, onAccept, onCancel }: { home: string; onAccept: () => void; onCancel: () => void }) {
  const [read, setRead] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const check = () => {
    const el = box.current;
    if (el && el.scrollTop + el.clientHeight >= el.scrollHeight - 24) setRead(true);
  };
  useEffect(() => {
    check(); // a very tall screen may show it all at once
    box.current?.focus();
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onCancel(); };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);
  return (
    <div className="modal-back" onClick={onCancel}>
      <div className="modal terms-modal" role="dialog" aria-modal="true" aria-labelledby="terms-title" onClick={(e) => e.stopPropagation()}>
        <h2 id="terms-title">{terms.title}</h2>
        <p className="small">Please read these to the end. {termsApproved() ? `Version ${parish.terms.version}, approved by ${parish.terms.approvedBy}.` : ''}</p>
        <div className="terms-scroll" ref={box} onScroll={check} tabIndex={0} aria-label="Terms and agreements">
          <TermsSections />
        </div>
        <p className="small">{read ? `By accepting, you agree to these terms. Your account then goes to the clergy of ${home} for approval.` : 'Scroll to the end to accept.'}</p>
        <div className="modal-buttons">
          <button type="button" className="btn outline-dark" onClick={onCancel}>Cancel</button>
          <button type="button" className="btn gold" disabled={!read} onClick={onAccept}>I accept</button>
        </div>
      </div>
    </div>
  );
}
