import { useState } from 'react';
import parish from '../data/parish.json';
import PageHead from './PageHead';
import Icon from '../Icons';
import { addToInbox } from '../lib/inbox';
import { formatDate, formatTime, fullAddress, mapsLink, nextService } from '../lib/church';

const EXPECT = [
  ['What to Expect', 'Orthodox worship is beautiful, prayerful and ancient: Scripture, hymns, incense and the Divine Liturgy, which usually lasts about an hour and a half. You are welcome to come, watch and pray with us.'],
  ['When to arrive', 'Come about 10 minutes early. Services begin on time, but people arrive throughout, especially during Matins. Slip in quietly and join wherever you feel comfortable.'],
  ['What happens in the service', 'Orthodox worship is sung almost from beginning to end. Most people stand, as Christians have since the early Church; there are seats for anyone who needs them. You will see people cross themselves, bow and light candles. Join in as much or as little as you like.'],
  ['What to Wear', 'Modest, comfortable clothes. Many women wear skirts or dresses and some cover their heads; men usually wear long trousers. No one will turn you away for what you wear.'],
  ['Holy Communion', 'Holy Communion is received by Orthodox Christians who have prepared for it. Everyone, Orthodox or not, is welcome to come forward at the end of the Liturgy to receive a blessing and the blessed bread (antidoron).'],
  ['Children', 'Children are welcome in the services. If a little one needs a break, the back of the church and the parish hall are always open.'],
  ['After the Liturgy', 'Stay for coffee hour in the parish hall. It is the easiest way to meet people, and the priest is glad to answer questions there.'],
];

export default function Visit() {
  const next = nextService();
  const [sent, setSent] = useState(false);
  const ICONS = ['info', 'clock', 'cross', 'shirt', 'chalice', 'people', 'cup'];
  const slug = (t) => t.toLowerCase().replace(/[^a-z]+/g, '-');
  const go = (id) => (e) => { e.preventDefault(); document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' }); };
  return (
    <>
      <PageHead title="Plan a Visit" lead="New to Orthodoxy? We're glad you're here. Whether you are curious, moving to the area or coming home to the Church, you are welcome." icon="raphael" symbol="door" />
      <div className="with-side">
        <nav className="side card" aria-label="On this page">
          <p className="eyebrow">On this page</p>
          {EXPECT.map(([q]) => <a key={q} href={`#${slug(q)}`} onClick={go(slug(q))}>{q}</a>)}
          <a href="#directions" onClick={go('directions')}>Directions and parking</a>
          <a href="#im-new" onClick={go('im-new')}>I'm new: say hello</a>
        </nav>
        <div>
          <section className="card">
            {EXPECT.map(([q, a], i) => (
              <div key={q} id={slug(q)} className="expect">
                <Icon name={ICONS[i]} size={30} />
                <div><h2>{q}</h2><p>{a}</p></div>
              </div>
            ))}
            <p className="small">More questions? <a href="#/about/questions">Common questions about the Orthodox Church</a>, <a href="#/about/words">words you'll hear</a> and <a href="#/about/faith">what Orthodox Christians believe</a>.</p>
          </section>
          <div className="grid-2">
            <section className="card dark" id="directions">
              <h2>Your first visit</h2>
              {next && <p className="big">{next.name}</p>}
              {next && <p className="when">{formatDate(next.start)} at {formatTime(next.time)}</p>}
              <p className="addr">{fullAddress()}</p>
              <a className="link-gold" href={mapsLink()} target="_blank" rel="noopener">Get Directions</a>
              <p className="small">Parking is free in the lot beside the church. The entrance has no steps.</p>
            </section>
            <section className="card" id="im-new">
              <h2>I'm new: say hello</h2>
              {sent ? (
                <p className="notice">Thank you! The priest will be glad to meet you and will be in touch before your visit.</p>
              ) : (
                <form className="stack-form" onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  addToInbox({ kind: 'newcomer', from: String(f.get('name')), contact: String(f.get('contact')), text: String(f.get('note') || '') });
                  setSent(true);
                }}>
                  <label>Your name<input name="name" required /></label>
                  <label>Email or phone<input name="contact" required /></label>
                  <label>Anything we should know? <textarea name="note" rows={3} /></label>
                  <button className="btn gold" type="submit">Send</button>
                </form>
              )}
            </section>
          </div>
          <p className="center"><a className="btn gold" href="#/services">See all service times</a> <a className="btn outline-dark" href="#/live">Watch a service first</a></p>
          <p className="center small">Questions? Call {parish.phone} or write to {parish.email}.</p>
        </div>
      </div>
    </>
  );
}
