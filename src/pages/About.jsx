import parish from '../data/parish.json';
import PageHead from './PageHead.jsx';

const FAITH = [
  ['The Church of the Apostles', 'The Orthodox Church traces its life without a break to Christ and the apostles. Its faith is summed up in the Nicene Creed, said at every Divine Liturgy.'],
  ['Worship at the center', 'Orthodox Christians come to know God above all in worship: the Divine Liturgy, the daily services and the sacraments, which the Church calls mysteries.'],
  ['Icons and the saints', 'Icons are windows to heaven. They show Christ, His Mother and the saints, who are alive in God and pray for us.'],
  ['One family of churches', 'Orthodox parishes in America belong to several jurisdictions, Greek, Antiochian, Russian, Romanian, Carpatho-Russian and the Orthodox Church in America among them, all sharing one faith and one Holy Communion.'],
];

export default function About() {
  return (
    <>
      <PageHead title="About Us" lead={`${parish.name} is a parish of the ${parish.jurisdiction}.`} image="pentecost" />
      <div className="grid-2">
        <section className="card">
          <h2>Our parish</h2>
          <p>This is where a parish tells its story: when it was founded and by whom, how it grew, its patron saint and the icon that hangs at the front of the church, and the buildings it has worshiped in.</p>
          <p className="small">Sample text for the demo. Each parish supplies its own history and photos.</p>
        </section>
        <section className="card">
          <h2>Our clergy</h2>
          <ul className="people">
            {parish.clergy.map((c) => (<li key={c.name}><strong>{c.name}</strong><span>{c.role}</span></li>))}
          </ul>
          <p className="small">To reach the priest, call {parish.phone} or write to {parish.email}.</p>
        </section>
      </div>
      <section className="card">
        <h2>What is Orthodoxy?</h2>
        <div className="grid-2 tight">
          {FAITH.map(([t, d]) => (<div key={t}><h3>{t}</h3><p>{d}</p></div>))}
        </div>
        <p><a className="link" href="#/life">Recommended reading →</a></p>
      </section>
    </>
  );
}
