import parish from '../data/parish.json';
import PageHead from './PageHead';
import { BulletinSignup } from './Home';
import Icon from '../Icons';


type Ministry = { name: string; text: string; image?: string; outreach?: boolean };
type Volunteer = { name: string; what: string; where?: string; when?: string; url?: string; sample?: boolean };

export default function ParishLife() {
  // Outreach ministries the parish runs itself ("outreach": true in parish.json). When there are none,
  // the volunteer groups and events listed under "volunteer" are shown instead.
  const outreach = (parish.ministries as Ministry[]).filter((m) => m.outreach);
  const volunteer = ((parish as { volunteer?: Volunteer[] }).volunteer) || [];
  return (
    <>
      <PageHead title="Parish Life" lead="Worship is the heart of the parish, and from it grows a family that learns, sings, serves and eats together." icon="sophia-daughters" symbol="people" />
      <div className="tiles">
        {[['people', 'Ministries', 'Serve and grow with the parish', '#ministries'], ['book', 'Church School', 'Faith formation for all ages', '#ministries'],
          ['music', 'Choir', 'Lift your voice in worship', '#ministries'], ['cup', 'Fellowship', 'Meals, coffee hour and community', '#ministries'],
          ['hand', 'Serve', 'Volunteer and help those in need', '#serve'], ['news', 'Weekly Bulletin', 'News, schedules and updates', '#bulletin']]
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
      <section className="card" id="serve">
        <h2><Icon name="hand" /> Serve</h2>
        {outreach.length > 0 ? (
          <ul className="list">{outreach.map((m) => <li key={m.name}><strong>{m.name}:</strong> {m.text}</li>)}</ul>
        ) : (
          <>
            <p>"Inasmuch as you did it to one of the least of these My brethren, you did it to Me" (Matthew 25:40). Until the parish starts an outreach ministry of its own, here are groups nearby that serve in the spirit of the faith.</p>
            <ul className="volunteer">
              {volunteer.map((v) => (
                <li key={v.name}>
                  <strong>{v.url ? <a href={v.url} target="_blank" rel="noopener">{v.name}</a> : v.name}</strong>
                  <p>{v.what}</p>
                  <p className="small">{[v.where, v.when].filter(Boolean).join(' · ')}</p>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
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
