import { useState } from 'react';
import parish from '../data/parish.json';
import PageHead from './PageHead.jsx';
import { dayName, fastingSeasons, formatDate, formatTime, upcomingFeasts } from '../lib/church.js';

const SACRAMENTS = [
  ['Confession', 'After Saturday Vespers, or by appointment with the priest.'],
  ['Baptisms and chrismations', 'Speak with the priest; adults are welcomed through a time of learning called the catechumenate.'],
  ['Weddings', 'Talk with the priest at least six months ahead. Weddings are not held during fasting seasons or on the eve of a feast.'],
  ['Funerals and memorials', 'Call the parish office at any hour. Memorial services are served on Saturdays and after the Liturgy.'],
  ['House blessings', 'Homes are blessed with holy water after Theophany each winter. Sign up at the candle desk.'],
];

export default function Services() {
  const [style, setStyle] = useState(parish.calendar);
  const feasts = upcomingFeasts(new Date(), 8, style);
  const fasts = fastingSeasons(new Date(), style);
  const byDay = [...parish.schedule].sort((a, b) => ((a.day + 6) % 7) - ((b.day + 6) % 7) || a.time.localeCompare(b.time));

  return (
    <>
      <PageHead title="Services" lead="Our weekly services, the coming feasts and the fasting seasons." image="last-supper" />
      <section className="card">
        <h2>Weekly schedule</h2>
        <table className="table">
          <thead><tr><th>Day</th><th>Time</th><th>Service</th></tr></thead>
          <tbody>
            {byDay.map((s) => (
              <tr key={s.day + s.time}>
                <td>{dayName(s.day)}</td>
                <td>{formatTime(s.time)}</td>
                <td>{s.name}{s.streamed && <span className="tag">streamed</span>}{s.note && <span className="small block">{s.note}</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="small">Feast days have their own services, listed in the bulletin.</p>
      </section>

      <div className="switch" role="group" aria-label="Church calendar">
        <span>Calendar:</span>
        <button type="button" className={style === 'new' ? 'on' : ''} onClick={() => setStyle('new')}>New Calendar</button>
        <button type="button" className={style === 'old' ? 'on' : ''} onClick={() => setStyle('old')}>Old Calendar</button>
        <span className="small">Each parish site uses its own calendar. Shown here to compare.</span>
      </div>

      <div className="grid-2">
        <section className="card">
          <h2>Coming Great Feasts</h2>
          <ul className="dated">
            {feasts.map((f) => (
              <li key={f.date + f.name}><span>{formatDate(f.day, { month: 'short', day: 'numeric', year: 'numeric' })}</span>{f.name}</li>
            ))}
          </ul>
        </section>
        <section className="card">
          <h2>Fasting seasons</h2>
          <ul className="dated">
            {fasts.map((f) => (
              <li key={f.start}>
                <span>{formatDate(f.from, { month: 'short', day: 'numeric' })} – {formatDate(f.to, { month: 'short', day: 'numeric', year: 'numeric' })}</span>{f.name}
              </li>
            ))}
          </ul>
          <p className="small">Most Wednesdays and Fridays are also fast days. Ask the priest how to keep the fast in your situation.</p>
        </section>
      </div>

      <section className="card">
        <h2>Sacraments and special services</h2>
        <dl className="defs">
          {SACRAMENTS.map(([t, d]) => (<div key={t}><dt>{t}</dt><dd>{d}</dd></div>))}
        </dl>
      </section>
    </>
  );
}
