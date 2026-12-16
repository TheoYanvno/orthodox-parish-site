import parish from '../data/parish.json';
import PageHead from './PageHead.jsx';
import { BulletinSignup } from './Home.jsx';
import Icon from '../Icons.jsx';


export default function ParishLife() {
  return (
    <>
      <PageHead title="Parish Life" lead="Worship is the heart of the parish, and from it grows a family that learns, sings, serves and eats together." icon="sophia-daughters" symbol="people" />
      <div className="tiles">
        {[['people', 'Ministries', 'Serve and grow with the parish', '#ministries'], ['book', 'Church School', 'Faith formation for all ages', '#ministries'],
          ['music', 'Choir', 'Lift your voice in worship', '#ministries'], ['cup', 'Fellowship', 'Meals, coffee hour and community', '#ministries'],
          ['star', 'Events and Feasts', 'Feast days and parish events', '#/services'], ['news', 'Weekly Bulletin', 'News, schedules and updates', '#bulletin']]
          .map(([icon, title, text, href]) => (
            <a key={title} className="tile" href={href.startsWith('#/') ? href : undefined} onClick={href.startsWith('#/') ? undefined : (e) => { e.preventDefault(); document.getElementById(href.slice(1))?.scrollIntoView({ behavior: 'smooth' }); }} role={href.startsWith('#/') ? undefined : 'button'} tabIndex={0}>
              <Icon name={icon} size={36} /><strong>{title}</strong><span>{text}</span>
            </a>
          ))}
      </div>
      <section className="card">
        <h2>Announcements</h2>
        <ul className="list">{parish.announcements.map((a) => <li key={a}>{a}</li>)}</ul>
      </section>
      <div className="ministries" id="ministries">
        {parish.ministries.map((m) => (
          <article key={m.name} className="card ministry">
            {m.image && <img src={`img/${m.image}.jpg`} alt="" loading="lazy" />}
            <h3>{m.name}</h3>
            <p>{m.text}</p>
          </article>
        ))}
      </div>
      <div className="grid-2">
        <section className="card">
          <h2><Icon name="book" /> Resources</h2>
          <p>Books, prayers and study tools for learning the faith, including the AbrahamsTree Study Bible.</p>
          <a className="btn outline-dark" href="#/resources">Browse resources</a>
        </section>
        <div id="bulletin"><BulletinSignup /></div>
      </div>
    </>
  );
}
