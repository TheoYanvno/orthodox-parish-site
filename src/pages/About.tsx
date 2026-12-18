import parish from '../data/parish.json';
import PageHead from './PageHead';
import Tabs from './Tabs';
import Icon from '../Icons';
import icons from '../data/icons.json';
import faith from '../data/orthodoxy.json';

// The About page: the parish's own story, clergy and patron saint (from parish.json, which the parish office can
// edit), and an introduction to the Orthodox faith for newcomers that is the same on every parish's site
// (src/data/orthodoxy.json). The Plan a Visit page covers the practical side of a first Sunday.
const JURISDICTIONS = 'Greek, Antiochian, Russian, Serbian, Romanian, Bulgarian, Carpatho-Russian, Ukrainian and the Orthodox Church in America among them';
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const feastDay = (mmdd?: string) => {
  const [m, d] = String(mmdd || '').split('-').map(Number);
  return m && d ? `${MONTHS[m - 1]} ${d}` : '';
};

function NewHere() {
  return (
    <section className="card about-next">
      <div>
        <h2>New here?</h2>
        <p>You're welcome just as you are. Come to a service, stay for coffee hour, and ask anything.</p>
      </div>
      <div className="about-next-links">
        <a className="btn gold" href="#/visit">Plan a visit</a>
        <a className="btn outline-dark" href="#/services">Service times</a>
      </div>
    </section>
  );
}

export default function About() {
  const a = ((parish as any).about || {}) as { founded?: string; story?: string[]; today?: string[]; patron?: { icon?: string; name?: string; feast?: string; life?: string }; inquirers?: string };
  const patron = a.patron || {};
  const img = patron.icon && (icons as any)[patron.icon] ? { file: patron.icon, ...(icons as any)[patron.icon] } : null;
  const calendarName = parish.calendar === 'old' ? 'Julian' : 'Revised Julian';
  const weekly = (parish.schedule || []).length;

  return (
    <>
      <PageHead title="About" lead={`Who we are, what Orthodox Christians believe, and how to find your way in. ${parish.name} is a parish of the ${parish.jurisdiction}.`} icon="cyril-methodius" symbol="info" />
      <Tabs id="about" tabs={[['parish', 'Our Parish'], ['clergy', 'Clergy & Diocese'], ['faith', 'The Orthodox Faith'], ['questions', 'Common Questions'], ['words', "Words You'll Hear"], ['becoming', 'Becoming Orthodox']]}>{(tab) => (<>

        {tab === 'parish' && (
          <>
            <section className="card patron">
              <div>
                <h2>Our story</h2>
                {(a.story && a.story.some((x) => x.trim()) ? a.story.filter((x) => x.trim()) : ['This is where the parish tells its story: when it was founded and by whom, how it grew, and the buildings it has worshiped in.']).map((p, i) => (
                  <p key={i} className={i === 0 && /^Sample/.test(p) ? 'small' : ''}>{p}</p>
                ))}
              </div>
              {img && (
                <figure className="head-icon">
                  <img src={`img/icons/${img.file}.webp`} alt={`Icon of ${img.name}`} width={img.w} height={img.h} />
                  <figcaption>{patron.name || img.name}</figcaption>
                </figure>
              )}
            </section>

            <div className="grid-2">
              {patron.name && (
                <section className="card">
                  <h2><Icon name="star" size={20} /> Our patron saint</h2>
                  <p><strong>{patron.name}</strong>{patron.feast ? `, remembered on ${feastDay(patron.feast)}` : ''}.</p>
                  {patron.life && <p>{patron.life}</p>}
                  <p className="small">Every Orthodox church is dedicated to a saint or a feast. The parish keeps its patron's day as its own feast, with a festal Liturgy and usually a meal together.</p>
                </section>
              )}
              <section className="card">
                <h2><Icon name="info" size={20} /> At a glance</h2>
                <dl className="facts">
                  {a.founded && <><dt>Founded</dt><dd>{a.founded}</dd></>}
                  <dt>Part of</dt><dd>{parish.jurisdiction}</dd>
                  <dt>Calendar</dt><dd>{calendarName}{parish.calendar === 'old' ? ' (Christmas on January 7)' : ' (Christmas on December 25)'}</dd>
                  <dt>Services in</dt><dd>{(parish.languages || ['English']).join(' and ')}</dd>
                  {weekly > 0 && <><dt>Each week</dt><dd>{weekly} {weekly === 1 ? 'service' : 'services'} (<a href="#/services">times</a>)</dd></>}
                  <dt>Where</dt><dd>{parish.address.street}, {parish.address.city}</dd>
                </dl>
                {a.today && a.today.some((x) => x.trim()) && (
                  <>
                    <h3>Parish life today</h3>
                    <ul className="list">{a.today.filter((x) => x.trim()).map((t) => <li key={t}>{t}</li>)}</ul>
                  </>
                )}
              </section>
            </div>
            <NewHere />
          </>
        )}

        {tab === 'clergy' && (
          <>
            <section className="card">
              <h2>Our clergy</h2>
              <div className="clergy-list">
                {parish.clergy.map((c: any) => (
                  <article key={c.name} className="clergy-card">
                    <h3>{c.name}</h3>
                    <p className="role">{c.role}</p>
                    {c.bio && <p>{c.bio}</p>}
                  </article>
                ))}
              </div>
              <p className="small">To reach the priest, call <a href={`tel:${String(parish.phone).replace(/[^0-9+]/g, '')}`}>{parish.phone}</a> or write to <a href={`mailto:${parish.email}`}>{parish.email}</a>. For a sick call or a death in the family, call at any hour.</p>
            </section>
            <div className="grid-2">
              <section className="card">
                <h2><Icon name="people" size={20} /> Who's who</h2>
                <dl className="facts wide">
                  <dt>Bishop</dt><dd>The chief shepherd of a diocese. Every parish belongs to a bishop, and the priest serves in his name.</dd>
                  <dt>Priest</dt><dd>Leads the services, hears confessions, teaches and cares for the parish. Call him "Father".</dd>
                  <dt>Deacon</dt><dd>Serves with the priest at the altar, leads petitions and reads the Gospel. Call him "Father Deacon" or "Deacon".</dd>
                  <dt>Readers and servers</dt><dd>Laymen and boys who read in the services and help in the altar.</dd>
                  <dt>Choir</dt><dd>Leads the singing; in Orthodox worship nearly everything is sung.</dd>
                  <dt>Parish council</dt><dd>Members elected to help the priest with the parish's buildings and finances.</dd>
                </dl>
              </section>
              <section className="card">
                <h2><Icon name="hand" size={20} /> Greeting the clergy</h2>
                <p>A handshake and "Good morning, Father" is always fine.</p>
                <p>You'll see Orthodox Christians greet a priest by asking his blessing: they cup their hands, right over left, and say "Father, bless". He makes the sign of the cross over them and they kiss his right hand, honoring Christ, whom he serves. You're welcome to do the same whenever you feel comfortable, but no one expects it.</p>
                <p className="small">A bishop is greeted as "Your Grace" or "Master" (in Greek, "Despota").</p>
              </section>
            </div>
            <section className="card">
              <h2><Icon name="globe" size={20} /> Our diocese</h2>
              <p>{parish.name} belongs to the {parish.jurisdiction}. The Orthodox Church isn't run from one headquarters: it is a family of self-governing churches, each led by its bishops, all sharing one faith and one Holy Communion.</p>
              <p>In America, Orthodox parishes belong to several jurisdictions ({JURISDICTIONS}), mostly because of the immigrants who founded them. Their bishops meet together in the Assembly of Canonical Orthodox Bishops of the United States of America. An Orthodox Christian of any jurisdiction is at home, and can receive Communion, in any of them.</p>
              <p><a className="link" href="#/nearby">Nearby Orthodox parishes →</a></p>
            </section>
          </>
        )}

        {tab === 'faith' && (
          <>
            <section className="card">
              <h2>What is Orthodoxy?</h2>
              <p className="lead-para">{faith.intro}</p>
              <ol className="timeline">
                {faith.timeline.map(([when, title, text]) => (
                  <li key={when}><span className="when">{when}</span><div><h3>{title}</h3><p>{text}</p></div></li>
                ))}
              </ol>
            </section>
            <section className="card">
              <h2>What we believe</h2>
              <div className="grid-2 tight">
                {faith.beliefs.map(([t, d]) => (<div key={t}><h3>{t}</h3><p>{d}</p></div>))}
              </div>
              <p className="small">The whole faith is summed up in the Nicene Creed, which the people say together at every Divine Liturgy.</p>
            </section>
            <section className="card">
              <h2>How we worship</h2>
              <div className="grid-2 tight">
                {faith.worship.map(([t, d]) => (<div key={t}><h3>{t}</h3><p>{d}</p></div>))}
              </div>
              <p className="small">This parish keeps the {calendarName} calendar. <a href="#/services">See the services and feasts →</a></p>
            </section>
            <p><a className="link" href="#/resources">Recommended reading →</a></p>
          </>
        )}

        {tab === 'questions' && (
          <section className="card">
            <h2>Common questions</h2>
            <div className="faq">
              {faith.questions.map(([q, ans]) => (
                <details key={q}><summary>{q}</summary><p>{ans}</p></details>
              ))}
            </div>
            <p className="small">Something else? Ask Leaf, the helper at the bottom of the page, or ask the priest at coffee hour. <a href="#/visit">What to expect on your first visit →</a></p>
          </section>
        )}

        {tab === 'words' && (
          <section className="card">
            <h2>Words you'll hear</h2>
            <p>Orthodox services and conversation use a few words from Greek and Slavonic. Here are the ones newcomers ask about most.</p>
            <dl className="glossary">
              {faith.words.map(([w, d]) => (<div key={w}><dt>{w}</dt><dd>{d}</dd></div>))}
            </dl>
          </section>
        )}

        {tab === 'becoming' && (
          <>
            <section className="card">
              <h2>Becoming Orthodox</h2>
              <p>Many people in Orthodox parishes found the Church as adults. There is no rush: the path is walked together with the priest, at your own pace.</p>
              <ol className="steps-list">
                {faith.becoming.map(([t, d]) => (<li key={t}><h3>{t}</h3><p>{d}</p></li>))}
              </ol>
              {a.inquirers && <p className="notice">{a.inquirers}</p>}
            </section>
            <NewHere />
          </>
        )}
      </>)}</Tabs>
    </>
  );
}
