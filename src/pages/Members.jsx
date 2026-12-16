import PageHead from './PageHead.jsx';

const SAMPLE_CHAT = [
  ['Maria (St. Example)', 'Is anyone driving to the Vespers at Holy Apostles on Saturday? I could use a ride.'],
  ['John (Holy Apostles)', 'I can pick you up at 4:15. Message me your address privately.'],
  ['Moderator', 'A reminder: please keep addresses and phone numbers to private messages.'],
];

export default function Members() {
  return (
    <>
      <PageHead title="Members" lead="A private, moderated space for parishioners to get to know Orthodox Christians at neighboring parishes." image="pentecost" />
      <div className="grid-2">
        <section className="card">
          <h2>Sign in</h2>
          <form className="stack-form" onSubmit={(e) => e.preventDefault()}>
            <label>Email<input type="email" disabled placeholder="Members only" /></label>
            <button className="btn gold" type="submit" disabled>Sign in (demo)</button>
          </form>
          <p className="small">Accounts are approved by each parish. The chat is for adults, and an automated moderator works alongside people the parish chooses.</p>
        </section>
        <section className="card">
          <h2>Network chat (preview)</h2>
          <ul className="chat">
            {SAMPLE_CHAT.map(([who, text]) => (<li key={text} className={who === 'Moderator' ? 'mod' : ''}><strong>{who}</strong><span>{text}</span></li>))}
          </ul>
          <p className="small">Sample messages for the demo.</p>
        </section>
      </div>
    </>
  );
}
