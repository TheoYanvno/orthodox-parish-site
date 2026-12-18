import { useState } from 'react';
import parish from '../data/parish.json';
import PageHead from './PageHead';
import Tabs from './Tabs';
import { dayName, fastingSeasons, formatDate, formatTime, fullAddress, upcomingFeasts } from '../lib/church';
import { AddToCalendar } from '../AddToCalendar';
import { nextWeekly } from '../lib/ics';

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
      <PageHead title="Services" lead="Our weekly services, feasts, fasting seasons and sacraments." icon="gregory-nyssa" symbol="calendar" />
      <Tabs id="services" tabs={[['week', 'Weekly Schedule'], ['feasts', 'Feast Calendar'], ['confession', 'Confession'], ['sacraments', 'Sacraments']]}>{(tab) => (<>
      {tab === 'week' && (
      <section className="card">
        <h2>Weekly schedule</h2>
        {parish.languages?.length > 0 && <p className="small">Services are sung in {parish.languages.length > 1 ? `${parish.languages.slice(0, -1).join(', ')} and ${parish.languages.at(-1)}` : parish.languages[0]}.</p>}
        <table className="table">
          <thead><tr><th>Day</th><th>Time</th><th>Service</th><th className="no-print"><span className="sr-only">Add to calendar</span></th></tr></thead>
          <tbody>
            {byDay.map((s) => (
              <tr key={s.day + s.time}>
                <td>{dayName(s.day)}</td>
                <td>{formatTime(s.time)}</td>
                <td>{s.name}{s.streamed && <span className="tag live-tag">● Live</span>}{s.note && <span className="small block">{s.note}</span>}</td>
                <td className="no-print"><AddToCalendar name={s.name} items={[{ title: `${s.name} at ${parish.shortName}`, start: nextWeekly(s.day, s.time), minutes: s.minutes, weekly: true, where: fullAddress() }]} /></td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="no-print"><AddToCalendar name={`${parish.shortName} services`} label="Add every weekly service to my calendar" small={false}
          items={parish.schedule.map((s) => ({ title: `${s.name} at ${parish.shortName}`, start: nextWeekly(s.day, s.time), minutes: s.minutes, weekly: true, where: fullAddress() }))} /></p>
        <p className="small">Feast days have their own services, listed in the bulletin.</p>
      </section>
      )}
      {tab === 'feasts' && (<>

      <div className="switch" role="group" aria-label="Church calendar">
        <span>Calendar:</span>
        <button type="button" className={style === 'new' ? 'on' : ''} onClick={() => setStyle('new')}>Revised Julian calendar</button>
        <button type="button" className={style === 'old' ? 'on' : ''} onClick={() => setStyle('old')}>Julian calendar</button>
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

      </>)}
      {tab === 'confession' && (
        <section className="card">
          <h2>Confession</h2>
          <p>Confession is heard after Saturday Great Vespers, and at other times by appointment with the priest. It is offered to Orthodox Christians as part of preparing for Holy Communion and whenever the soul needs healing.</p>
          <p>If you have never been to confession, or it has been a long time, simply tell the priest. He will guide you.</p>
          <p className="small">To make an appointment, call {parish.phone} or write to {parish.email}.</p>
        </section>
      )}
      {tab === 'sacraments' && (
      <section className="card">
        <h2>Sacraments and special services</h2>
        <dl className="defs">
          {SACRAMENTS.map(([t, d]) => (<div key={t}><dt>{t}</dt><dd>{d}</dd></div>))}
        </dl>
      </section>
      )}
      </>)}</Tabs>
    </>
  );
}
