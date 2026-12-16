import { useState } from 'react';
import parish from '../data/parish.json';
import PageHead from './PageHead.jsx';
import { formatDate, formatTime, fullAddress, mapsLink, nextService } from '../lib/church.js';

const EXPECT = [
  ['When to arrive', 'Come about 10 minutes early. Services begin on time, but people arrive throughout, especially during Matins. Slip in quietly and join wherever you feel comfortable.'],
  ['What happens', 'Orthodox worship is sung almost from beginning to end. Most people stand, as Christians have since the early Church; there are seats for anyone who needs them. You will see people cross themselves, bow and light candles. Join in as much or as little as you like.'],
  ['What to wear', 'Modest, comfortable clothes. Many women wear skirts or dresses and some cover their heads; men usually wear long trousers. No one will turn you away for what you wear.'],
  ['Holy Communion', 'Holy Communion is received by Orthodox Christians who have prepared for it. Everyone, Orthodox or not, is welcome to come forward at the end of the Liturgy to receive a blessing and the blessed bread (antidoron).'],
  ['Children', 'Children are welcome in the services. If a little one needs a break, the back of the church and the parish hall are always open.'],
  ['After the Liturgy', 'Stay for coffee hour in the parish hall. It is the easiest way to meet people, and the priest is glad to answer questions there.'],
];

export default function Visit() {
  const next = nextService();
  const [sent, setSent] = useState(false);
  return (
    <>
      <PageHead
        title="Plan a Visit"
        lead="Whether you are curious about Orthodoxy, moving to the area or coming home to the Church, you are welcome here."
        image="hospitality"
      />
      <div className="grid-2">
        <section className="card dark">
          <h2>Your first visit</h2>
          {next && <p className="big">{next.name}</p>}
          {next && <p className="when">{formatDate(next.start)} at {formatTime(next.time)}</p>}
          <p className="addr">{fullAddress()}</p>
          <a className="link-gold" href={mapsLink()} target="_blank" rel="noopener">Get Directions</a>
          <p className="small">Parking is free in the lot beside the church. The entrance has no steps.</p>
        </section>
        <section className="card">
          <h2>I'm new: say hello</h2>
          {sent ? (
            <p className="notice">Demo only: nothing was sent. On a parish's real site, this goes to the priest and the parish office.</p>
          ) : (
            <form className="stack-form" onSubmit={(e) => { e.preventDefault(); setSent(true); }}>
              <label>Your name<input required /></label>
              <label>Email or phone<input required /></label>
              <label>Anything we should know? <textarea rows="3" /></label>
              <button className="btn gold" type="submit">Send</button>
            </form>
          )}
        </section>
      </div>
      <section className="card">
        <h2>What to expect</h2>
        <div className="faq">
          {EXPECT.map(([q, a]) => (
            <details key={q}>
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </section>
      <p className="center"><a className="btn gold" href="#/services">See all service times</a> <a className="btn outline-dark" href="#/live">Watch a service first</a></p>
      <p className="center small">Questions? Call {parish.phone} or write to {parish.email}.</p>
    </>
  );
}
