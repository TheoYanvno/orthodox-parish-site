import { useState } from 'react';
import PageHead from './PageHead';
import { readingsLink } from '../lib/church';

// Books and study tools. The AbrahamsTree Study Bible is listed with the others, the same size as the rest.
/** A book: title, author, note, and where to buy it (a key of STORES, or plain text). */
type Book = [title: string, author: string, note: string, buy: string];
/** Anything else on the page: title, source, note and an optional link. */
type Item = [title: string, source: string, note: string, href?: string];

// Orthodox publishers and bookstores that sell these books. Most are also at Amazon and any bookseller.
export const STORES: Record<string, [name: string, url: string]> = {
  afs: ['Ancient Faith Store', 'https://store.ancientfaith.com/'],
  svs: ["St. Vladimir's Seminary Press", 'https://www.svspress.com/'],
  htp: ['Holy Trinity Publications', 'https://www.holytrinitypublications.com/'],
  sh: ['St. Herman of Alaska Brotherhood', 'https://www.sainthermanmonastery.com/'],
};

export const BOOKS: Book[] = [
  ['AbrahamsTree Study Bible', 'Theo Yanvno', 'The whole Bible with every book of the Orthodox Old Testament, read week by week, with a saint, a prayer and a map for each week.', 'Amazon (paperback)'],
  ['The Orthodox Study Bible', 'St. Athanasius Academy', 'The Septuagint Old Testament and the New Testament with Orthodox notes and short articles.', 'afs'],
  ['The Orthodox Church', 'Timothy (Kallistos) Ware', 'The classic introduction to Orthodox history and belief.', 'afs'],
  ['The Orthodox Way', 'Kallistos Ware', 'A short, warm companion to the first book: God, prayer and the spiritual life.', 'svs'],
  ['For the Life of the World', 'Fr. Alexander Schmemann', 'A short book on the sacraments and how worship shapes all of life.', 'svs'],
  ['Great Lent', 'Fr. Alexander Schmemann', 'A guide to the services and spirit of the Lenten journey to Pascha.', 'svs'],
  ['Beginning to Pray', 'Metropolitan Anthony Bloom', 'Simple, honest advice on how to start praying and keep going.', 'afs'],
  ['The Way of a Pilgrim', 'Anonymous', 'A Russian pilgrim learns the Jesus Prayer.', 'afs'],
  ['Facing East', 'Frederica Mathewes-Green', 'A year in the life of an Orthodox parish, told by a priest\'s wife.', 'afs'],
  ['Becoming Orthodox', 'Fr. Peter Gillquist', 'How a group of evangelical Christians found their way into the Orthodox Church.', 'afs'],
  ['The Mountain of Silence', 'Kyriacos Markides', 'Conversations with a monk of Mount Athos about the spiritual life.', 'afs'],
  ['Everyday Saints and Other Stories', 'Archimandrite Tikhon (Shevkunov)', 'True stories of monks, elders and ordinary believers in Soviet and modern Russia.', 'afs'],
  ['Father Arseny, 1893-1973', 'Translated by Vera Bouteneff', 'A priest prisoner in the Soviet camps and the people whose lives he touched.', 'svs'],
  ['Wounded by Love', 'St. Porphyrios', 'The life and sayings of a beloved twentieth-century Greek elder.', 'afs'],
  ['Our Thoughts Determine Our Lives', 'Elder Thaddeus of Vitovnica', 'A Serbian elder on peace of heart and guarding our thoughts.', 'sh'],
  ['On the Incarnation', 'St. Athanasius the Great', 'Why God became man, from one of the great Fathers of the Church.', 'svs'],
  ['The Ladder of Divine Ascent', 'St. John Climacus', 'Thirty steps of the spiritual life, read in monasteries every Lent.', 'htp'],
  ['The Arena', 'St. Ignatius Brianchaninov', 'Practical counsel on prayer and the spiritual life, written for monks and useful to all.', 'htp'],
  ['Unseen Warfare', 'St. Nicodemus of the Holy Mountain and St. Theophan the Recluse', 'A handbook on the inner struggle against sin and on prayer of the heart.', 'svs'],
  ['Orthodox Dogmatic Theology', 'Fr. Michael Pomazansky', 'A clear, concise summary of Orthodox teaching.', 'sh'],
];

const SECTIONS: [id: string, heading: string, items: Item[]][] = [
  ['reading', 'Recommended Reading', []],
  ['prayer', 'Prayer', [
    ['Morning and evening prayers', 'Your parish', 'Ask the priest for a prayer book; many parishes keep copies at the candle desk.'],
    ['The Jesus Prayer', 'Tradition', '"Lord Jesus Christ, Son of God, have mercy on me, a sinner." Said slowly, many times a day.'],
  ]],
  ['calendar', 'Fasting and Feasts', [
    ["Today's readings and saints", 'Daily calendar', 'The Epistle and Gospel for each day and the lives of the saints.', readingsLink()],
    ['Feasts and fasting seasons', 'This website', 'The Great Feasts and fasting seasons for our calendar.', '#/services'],
  ]],
  ['study', 'Bible Study', [
    ['Read along with the Church', 'Daily calendar', 'The Epistle and Gospel appointed for each day, a simple plan for reading the New Testament through the year.', readingsLink()],
    ['Parish Bible study', 'Your parish', 'Ask the priest when the parish Bible study or catechism class meets; newcomers are always welcome.', '#/contact'],
  ]],
];

function Buy({ where }: { where: string }) {
  const store = STORES[where];
  if (!store) return <span className="buy">Where to buy: {where}</span>;
  return <span className="buy">Where to buy: <a href={store[1]} target="_blank" rel="noopener">{store[0]}</a>, or ask any bookseller</span>;
}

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
          {open === 'reading' && (
            <>
              <p>Twenty books to grow in the faith. Ask at the parish bookstore or candle desk first: buying there supports the parish. Most of these are also sold by Orthodox publishers and bookstores, at Amazon, and by any bookseller, which can order them by title.</p>
              <ol className="reading books">
                {BOOKS.map(([t, a, d, buy]) => (
                  <li key={t}>
                    <strong>{t}</strong> <span className="small">· {a}</span>
                    <p>{d}</p>
                    <Buy where={buy} />
                  </li>
                ))}
              </ol>
              <p className="small">Orthodox bookstores: {Object.values(STORES).map(([n, u], i) => <span key={n}>{i ? ' · ' : ''}<a href={u} target="_blank" rel="noopener">{n}</a></span>)}</p>
            </>
          )}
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
