import { useState } from 'react';
import PageHead from './PageHead';
import { readingsLink } from '../lib/church';

// Books and study tools. The AbrahamsTree Study Bible is listed with the others, the same size as the rest.
/** A book: title, author, note and an optional link. */
type Book = [title: string, author: string, note: string, href?: string];

const SECTIONS: [id: string, heading: string, books: Book[]][] = [
  ['reading', 'Recommended Reading', [
    ['AbrahamsTree Study Bible', 'Theo Yanvno', 'The whole Bible with every book of the Orthodox Old Testament, read week by week, with a saint, a prayer and a map for each week.', 'https://theoyanvno.github.io/abrams-tree/'],
    ['The Orthodox Church', 'Timothy (Kallistos) Ware', 'The classic introduction to Orthodox history and belief.'],
    ['For the Life of the World', 'Fr. Alexander Schmemann', 'A short book on the sacraments and how worship shapes all of life.'],
    ['The Way of a Pilgrim', 'Anonymous', 'A Russian pilgrim learns the Jesus Prayer.'],
  ]],
  ['prayer', 'Prayer', [
    ['Morning and evening prayers', 'Your parish', 'Ask the priest for a prayer book; many parishes keep copies at the candle desk.'],
    ['The Jesus Prayer', 'Tradition', '"Lord Jesus Christ, Son of God, have mercy on me, a sinner." Said slowly, many times a day.'],
  ]],
  ['calendar', 'Fasting and Feasts', [
    ["Today's readings and saints", 'Daily calendar', 'The Epistle and Gospel for each day and the lives of the saints.', readingsLink()],
    ['Feasts and fasting seasons', 'This website', 'The Great Feasts and fasting seasons for our calendar.', '#/services'],
  ]],
  ['study', 'Bible Study Tools', [
    ['AbrahamsTree', 'Free study tools', 'Reading plans, a Bible map and timeline, prayers and the lives of the saints.', 'https://theoyanvno.github.io/abrams-tree/'],
  ]],
];

export default function Resources() {
  const [open, setOpen] = useState(SECTIONS[0][0]);
  const section = SECTIONS.find(([id]) => id === open);
  return (
    <>
      <PageHead title="Resources" lead="Books, prayers and study tools for learning the faith." image="sermon-mount" symbol="book" />
      <div className="with-side">
        <nav className="side card" aria-label="Resources">
          {SECTIONS.map(([id, label]) => (
            <button key={id} type="button" className={open === id ? 'on' : ''} onClick={() => setOpen(id)}>{label}</button>
          ))}
        </nav>
        <section className="card">
          <h2>{section[1]}</h2>
          <ul className="reading">
            {section[2].map(([t, a, d, href]) => (
              <li key={t}>
                <strong>{href ? <a href={href} {...(href.startsWith('http') ? { target: '_blank', rel: 'noopener' } : {})}>{t}</a> : t}</strong> <span className="small">· {a}</span>
                <p>{d}</p>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
