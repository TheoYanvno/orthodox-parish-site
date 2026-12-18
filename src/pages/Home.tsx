import { currentTheme } from '../lib/seasons';
import icons from '../data/icons.json';
import { useState } from 'react';
import parish from '../data/parish.json';
import Icon from '../Icons';
import { addToInbox } from '../lib/inbox';
import { AddToCalendar, Countdown } from '../AddToCalendar';
import {
  currentFast, fastingOn, formatDate, readingsLink, formatTime, fullAddress, liveNow, mapsLink, nextService, nextStream, saintOfTheWeek, upcomingEvents, upcomingFeasts,
} from '../lib/church';

export function BulletinSignup() {
  const [sent, setSent] = useState(false);
  return (
    <section className="card dark">
      <h2><Icon name="mail" /> Get the Weekly Bulletin</h2>
      <p>The weekly bulletin, announcements and feast-day reminders by email.</p>
      {sent ? (
        <p className="notice">Thank you! You're signed up. The next bulletin comes to your inbox this week.</p>
      ) : (
        <form className="inline-form" onSubmit={(e) => {
          e.preventDefault();
          addToInbox({ kind: 'bulletin', from: String(new FormData(e.currentTarget).get('email')), text: '' });
          setSent(true);
        }}>
          <label className="sr-only" htmlFor="bulletin-email">Email address</label>
          <input id="bulletin-email" name="email" type="email" placeholder="Your email address" required />
          <button className="btn gold" type="submit">Sign Up</button>
        </form>
      )}
    </section>
  );
}

export default function Home() {
  // On the parish's patronal feast its own patron saint takes the place of honor (see src/lib/seasons.ts).
  const patron = (parish as any).about?.patron || {};
  const patronIcon = patron.icon && (icons as any)[patron.icon];
  const patronDay = typeof window !== 'undefined' && currentTheme(parish) === 'patronal';
  const next = nextService();
  const live = liveNow();
  const stream = nextStream();
  const fast = currentFast();
  const feasts = upcomingFeasts(new Date(), 1);
  const saint = saintOfTheWeek();

  return (
    <>
      <div className="hero-grid">
        <section className="hero">
          <figure className="hero-icon">
            {patronDay && patronIcon
              ? <><img src={`img/icons/${patron.icon}.webp`} alt={`Icon of ${patronIcon.name}`} width={patronIcon.w} height={patronIcon.h} /><figcaption>Today is our patronal feast: {patron.name || patronIcon.name}</figcaption></>
              : <img src="img/icons/gregory-palamas.webp" alt="Icon of St. Gregory Palamas, 15th century" width="300" height="394" />}
          </figure>
          <div className="hero-text">
            <h1>{parish.name}</h1>
            <p className="hero-sub">{parish.jurisdiction}</p>
            <p className="tagline">{parish.tagline}</p>
            <p>An Orthodox Christian parish in {parish.address.city}. Everyone is welcome to come and pray with us.</p>
            <div className="hero-buttons">
              <a className="btn gold" href="#/visit">Plan a Visit</a>
              <a className="btn light" href="#/about">Our Faith</a>
            </div>
          </div>
        </section>

        <aside className="hero-side">
          <a className={`live-card ${live ? 'on' : ''}`} href="#/live">
            <span className="live-badge"><Icon name="play" size={16} /> {live ? 'LIVE NOW' : 'LIVESTREAM'}</span>
            <span className="live-name">{live ? live.name : stream ? `${stream.name}, ${formatDate(stream.start, { weekday: 'long' })} at ${formatTime(stream.time)}` : 'Watch our services'}</span>
          </a>
          <section className="card next">
            <h2><Icon name="calendar" /> Next Service</h2>
            {next && (
              <>
                <p className="big">{next.name}</p>
                <p className="when">{formatDate(next.start)} at {formatTime(next.time)}</p>
                <Countdown start={next.start} minutes={next.minutes} />
                {next.note && <p className="small">{next.note}</p>}
              </>
            )}
            <p className="addr"><Icon name="pin" size={18} /> <span>{parish.address.street}<br />{parish.address.city}, {parish.address.state} {parish.address.zip}</span></p>
            <div className="two-btns">
              <a className="btn wine" href={mapsLink()} target="_blank" rel="noopener">Get Directions</a>
              <a className="btn outline-dark" href="#/services">All Services</a>
            </div>
          </section>
        </aside>
      </div>

      <div className="grid-2">
        <section className="card">
          <h2><Icon name="news" /> This Week's Announcements</h2>
          <ul className="list">
            {fast && <li><strong>{fast.name}</strong> through {formatDate(fast.endDate, { month: 'long', day: 'numeric' })}</li>}
            {feasts[0] && <li>Next Great Feast: <strong>{feasts[0].name}</strong>, {formatDate(feasts[0].day)}</li>}
            {parish.announcements.slice(0, 3).map((a) => <li key={a}>{a}</li>)}
          </ul>
          {upcomingEvents().length > 0 && (
            <>
              <h3>Coming up</h3>
              <ul className="list events">
                {upcomingEvents().map((e) => {
                  const [h, m] = (e.time || '00:00').split(':').map(Number);
                  const start = new Date(e.day.getFullYear(), e.day.getMonth(), e.day.getDate(), h, m);
                  return <li key={e.date + e.title}><strong>{formatDate(e.day, { weekday: 'short', month: 'short', day: 'numeric' })}{e.time ? `, ${formatTime(e.time)}` : ''}</strong> · {e.title}{e.where ? ` (${e.where})` : ''} <AddToCalendar name={e.title} items={[{ title: e.title, start, allDay: !e.time, minutes: 120, where: e.where || fullAddress() }]} /></li>;
                })}
              </ul>
            </>
          )}
          <a className="link" href="#/life">View all announcements →</a>
        </section>
        <BulletinSignup />
      </div>

      <section className="card today">
        <div>
          <p className="eyebrow">Today · {formatDate(new Date(), { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}</p>
          <p className={`fast-line ${fastingOn().fast ? 'is-fast' : ''}`}>{fastingOn().text}</p>
          <p className="small">General guidance for the {parish.calendar === 'old' ? 'Julian' : 'Revised Julian'} calendar. Ask the priest how to keep the fast in your situation.</p>
        </div>
        <a className="btn outline-dark" href={readingsLink()} target="_blank" rel="noopener">Today's readings and saints</a>
      </section>

      <div>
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
      </div>

      <section className="quick">
        {[
          ['#/services', 'Service Schedule', 'Every service and feast day'],
          ['#/services', 'Church Calendar', 'Feasts and fasting seasons'],
          ['#/about', 'Our Faith', 'What is Orthodoxy?'],
          ['#/life', 'Get Involved', 'Ministries, choir and church school'],
        ].map(([href, title, text], i) => (
          <a key={title} href={href} className="quick-link"><Icon name={['chalice', 'calendar', 'book', 'people'][i]} size={34} /><strong>{title}</strong><span>{text}</span></a>
        ))}
      </section>
    </>
  );
}
