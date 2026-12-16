import { useState } from 'react';
import parish from '../data/parish.json';
import {
  currentFast, fastingOn, formatDate, readingsLink, formatTime, fullAddress, liveNow, mapsLink, nextService, nextStream, saintOfTheWeek, upcomingFeasts,
} from '../lib/church.js';

export function BulletinSignup() {
  const [sent, setSent] = useState(false);
  return (
    <section className="card dark">
      <h2>Get the Parish Bulletin</h2>
      <p>The weekly bulletin, announcements and feast-day reminders by email.</p>
      {sent ? (
        <p className="notice">Demo only: no address was saved. On a parish's real site, this signs you up for the bulletin.</p>
      ) : (
        <form className="inline-form" onSubmit={(e) => { e.preventDefault(); setSent(true); }}>
          <label className="sr-only" htmlFor="bulletin-email">Email address</label>
          <input id="bulletin-email" type="email" placeholder="Your email address" required />
          <button className="btn gold" type="submit">Sign Up</button>
        </form>
      )}
    </section>
  );
}

export default function Home() {
  const next = nextService();
  const live = liveNow();
  const stream = nextStream();
  const fast = currentFast();
  const feasts = upcomingFeasts(new Date(), 1);
  const saint = saintOfTheWeek();

  return (
    <>
      <section className="hero">
        <div className="hero-text">
          <h1>Welcome to {parish.shortName}</h1>
          <p className="tagline">{parish.tagline}</p>
          <p>An Orthodox Christian parish in {parish.address.city}. Everyone is welcome to come and pray with us.</p>
          <div className="hero-buttons">
            <a className="btn gold" href="#/visit">Plan a Visit</a>
            <a className="btn light" href="#/services">Service Times</a>
          </div>
        </div>
        <figure className="hero-art">
          <img src="img/transfiguration.jpg" alt="The Transfiguration, engraving by Gustave Doré" width="520" height="702" />
          <figcaption>The Transfiguration · Gustave Doré</figcaption>
        </figure>
      </section>

      <div className="grid-3">
        <section className="card dark">
          <h2>Next Service</h2>
          {next && (
            <>
              <p className="big">{next.name}</p>
              <p className="when">{formatDate(next.start)} at {formatTime(next.time)}</p>
              {next.note && <p className="small">{next.note}</p>}
            </>
          )}
          <p className="addr">{fullAddress()}</p>
          <a className="link-gold" href={mapsLink()} target="_blank" rel="noopener">Get Directions</a>
        </section>

        <section className={`card live-card ${live ? 'on' : ''}`}>
          {live ? (
            <>
              <span className="live-badge">● LIVE NOW</span>
              <p className="big">{live.name}</p>
              <a className="btn gold" href="#/live">Watch now</a>
            </>
          ) : (
            <>
              <span className="live-badge off">Livestream</span>
              {stream && <p className="big">{stream.name}</p>}
              {stream && <p className="when">{formatDate(stream.start)} at {formatTime(stream.time)}</p>}
              <a className="btn outline-dark" href="#/live">Watch Live page</a>
            </>
          )}
        </section>

        <section className="card">
          <h2>This Week</h2>
          <ul className="list">
            {fast && <li><strong>{fast.name}</strong> through {formatDate(fast.endDate, { month: 'long', day: 'numeric' })}</li>}
            {feasts[0] && <li>Next Great Feast: <strong>{feasts[0].name}</strong>, {formatDate(feasts[0].day)}</li>}
            {parish.announcements.slice(0, 3).map((a) => <li key={a}>{a}</li>)}
          </ul>
          <a className="link" href="#/life">All announcements →</a>
        </section>
      </div>

      <section className="card today">
        <div>
          <p className="eyebrow">Today · {formatDate(new Date(), { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}</p>
          <p className={`fast-line ${fastingOn().fast ? 'is-fast' : ''}`}>{fastingOn().text}</p>
          <p className="small">General guidance for the {parish.calendar === 'old' ? 'Old' : 'New'} Calendar. Ask the priest how to keep the fast in your situation.</p>
        </div>
        <a className="btn outline-dark" href={readingsLink()} target="_blank" rel="noopener">Today's readings and saints</a>
      </section>

      <div className="grid-2">
        {saint && (
          <section className="card saint">
            <img src={`img/saints/${saint.id}.webp`} alt={`${saint.name}, by ${saint.artist}`} loading="lazy" />
            <div>
              <p className="eyebrow">Saint of the week · {formatDate(saint.next, { month: 'long', day: 'numeric' })}</p>
              <h2>{saint.name}</h2>
              <p className="small">{saint.title} · {saint.lived}</p>
              <p>{saint.blurb}</p>
            </div>
          </section>
        )}
        <BulletinSignup />
      </div>

      <section className="quick">
        {[
          ['#/services', 'Service Schedule', 'Every service and feast day'],
          ['#/services', 'Church Calendar', 'Feasts and fasting seasons'],
          ['#/about', 'Our Faith', 'What is Orthodoxy?'],
          ['#/life', 'Get Involved', 'Ministries, choir and church school'],
        ].map(([href, title, text]) => (
          <a key={title} href={href} className="quick-link"><strong>{title}</strong><span>{text}</span></a>
        ))}
      </section>
    </>
  );
}
