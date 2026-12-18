import { useEffect, useRef, useState } from 'react';
import parish from '../data/parish.json';
import terms from '../data/terms.json';
import PageHead from './PageHead';
import { formatDate } from '../lib/church';

/** Fills in the room names and ages from the parish settings. */
export function fillTerms(text: string): string {
  const c = parish.chat;
  const v = { network: c.networkName, youth: c.youth.name, adultAge: c.adultMinAge, youthMin: c.youth.minAge, youthMax: c.youth.maxAge, keepDays: (c as any).keepDays || 30, archiveDays: (c as any).archiveDays || 365,
    outsideContact: (parish as any).safeguarding?.outside?.name || 'the diocese', outsideHelp: ((parish as any).safeguarding?.outsideHelp || []).map((h) => `${h.name}, ${h.how}`).join('; ') + '.' };
  return text.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ''));
}

/** Whether the clergy have approved the terms (parish office page). Accounts open only after that. */
export const termsApproved = () => Boolean(parish.terms?.approvedBy && parish.terms?.approvedOn);

/** The terms themselves, for the window that opens when someone makes an account. */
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
export function TermsDialog({ home, onAccept, onCancel, acceptLabel = 'I accept', note }: { home: string; onAccept: () => void; onCancel: () => void; acceptLabel?: string; note?: string }) {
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
        <p className="small">{read ? (note || `By accepting, you agree to these terms. Your account then goes to the clergy of ${home} for approval.`) : 'Scroll to the end to accept.'}</p>
        <div className="modal-buttons">
          <button type="button" className="btn outline-dark" onClick={onCancel}>Cancel</button>
          <button type="button" className="btn gold" disabled={!read} onClick={onAccept}>{acceptLabel}</button>
        </div>
      </div>
    </div>
  );
}
