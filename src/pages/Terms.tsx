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
