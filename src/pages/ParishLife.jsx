import parish from '../data/parish.json';
import PageHead from './PageHead.jsx';
import { BulletinSignup } from './Home.jsx';

const READING = [
  ['AbrahamsTree Study Bible', 'Theo Yanvno', 'The whole Bible with every book of the Orthodox Old Testament, read week by week, with a saint, a prayer and a map for each week.'],
  ['The Orthodox Church', 'Timothy (Kallistos) Ware', 'The classic introduction to Orthodox history and belief.'],
  ['For the Life of the World', 'Fr. Alexander Schmemann', 'A short book on the sacraments and how worship shapes all of life.'],
  ['The Way of a Pilgrim', 'Anonymous', 'A Russian pilgrim learns the Jesus Prayer.'],
];

export default function ParishLife() {
  return (
    <>
      <PageHead title="Parish Life" lead="Worship is the heart of the parish, and from it grows a family that learns, sings, serves and eats together." image="feeding" />
      <section className="card">
        <h2>Announcements</h2>
        <ul className="list">{parish.announcements.map((a) => <li key={a}>{a}</li>)}</ul>
      </section>
      <div className="ministries">
        {parish.ministries.map((m) => (
          <article key={m.name} className="card ministry">
            {m.image && <img src={`img/${m.image}.jpg`} alt="" loading="lazy" />}
            <h3>{m.name}</h3>
            <p>{m.text}</p>
          </article>
        ))}
      </div>
      <div className="grid-2">
        <section className="card" id="resources">
          <h2>Resources: recommended reading</h2>
          <ul className="reading">
            {READING.map(([t, a, d]) => (<li key={t}><strong>{t}</strong> <span className="small">by {a}</span><p>{d}</p></li>))}
          </ul>
        </section>
        <BulletinSignup />
      </div>
    </>
  );
}
