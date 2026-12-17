import parish from '../data/parish.json';
import engravings from '../data/engravings.json';
import saints from '../data/saints.json';
import icons from '../data/icons.json';
import PageHead from './PageHead';

export default function Credits() {
  return (
    <>
      <PageHead title="Image credits" />
      <section className="card">
        <h2>Prayers</h2>
        <p>The prayers Leaf offers for prayer requests come from <em>Abraham's Tree</em>, a collection of 500 original devotional prayers by Theo Yanvno: a personal prayer and an intercession for each of 250 occasions, in 25 categories. They are not official liturgical texts. The daily prayers are traditional prayers of the Church. When someone writes about hurting themselves, Leaf sends one of the ten prayers from <em>Abraham's Tree: 10 Prayers for Those Struggling With Self-Harm</em>.</p>
        <h2>Music</h2>
        <p>When a visitor asks Leaf for music, the site plays recordings from {parish.music?.name || 'the parish'} through YouTube's own player. The recordings belong to their owners and stay on YouTube.</p>
        <h2>Scripture</h2>
        <p>Leaf answers questions about Scripture with the book introductions, people of the Bible and summary of Orthodox belief from <em>Abraham's Tree</em> by Theo Yanvno, and quotes the World English Bible, which is in the public domain.</p>
      </section>
      <section className="card">
        <h2>Engravings</h2>
        <p>Bible engravings by Gustave Doré from <em>La Grande Bible de Tours</em> (1866), public domain.</p>
        <ul className="list">{Object.values(engravings).map((e) => <li key={e.title}>{e.title} ({e.ref})</li>)}</ul>
      </section>
      <section className="card">
        <h2>Icons</h2>
        <p>Classic icons, all public domain, from Wikimedia Commons (the same set used in AbrahamsTree).</p>
        <ul className="list">
          {Object.values(icons).map((s) => (
            <li key={s.name}>{s.name}: {s.artist}{s.date ? `, ${s.date}` : ''}, {s.license}. {s.source && <a className="link" href={s.source} target="_blank" rel="noopener">Source</a>}</li>
          ))}
        </ul>
      </section>
      <section className="card">
        <h2>Saints</h2>
        <ul className="list">
          {saints.map((s) => (
            <li key={s.id}>{s.name}: {s.artist || 'Unknown'}, {s.license}. <a className="link" href={s.source} target="_blank" rel="noopener">Source</a></li>
          ))}
        </ul>
      </section>
    </>
  );
}
