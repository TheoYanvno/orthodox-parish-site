import { useState } from 'react';
import PageHead from './PageHead';
import { readingsLink } from '../lib/church';

// Books and study tools. The AbrahamsTree Study Bible is listed with the others, the same size as the rest.
/**
 * A book: title, author, note, where to buy it (a key of STORES, or plain text), and its cover: an ISBN (the
 * cover comes from Open Library) or an image in public/img. Without a cover, or if none loads, a plain card
 * with the title stands in.
 */
type Book = [title: string, author: string, note: string, buy: string, cover: string];
/** Anything else on the page: title, source, note and an optional link. */
type Item = [title: string, source: string, note: string, href?: string];

// Orthodox publishers and bookstores that sell these books, named without links so each parish can
// decide what it recommends. Most are also at Amazon and any bookseller.
export const STORES: Record<string, string> = {
  afs: 'Ancient Faith Store',
  svs: "St. Vladimir's Seminary Press",
  htp: 'Holy Trinity Publications',
  sh: 'St. Herman of Alaska Brotherhood',
};

export const BOOKS: Book[] = [
  ['AbrahamsTree Study Bible', 'Theo Yanvno', 'The whole Bible with every book of the Orthodox Old Testament, read week by week, with a saint, a prayer and a map for each week.', 'Amazon (paperback)', 'img/books-study-bible.webp'],
  ['The Orthodox Study Bible', 'St. Athanasius Academy', 'The Septuagint Old Testament and the New Testament with Orthodox notes and short articles.', 'afs', '9780718003593'],
  ['The Orthodox Church', 'Timothy (Kallistos) Ware', 'The classic introduction to Orthodox history and belief.', 'afs', '9780141980638'],
  ['The Orthodox Way', 'Kallistos Ware', 'A short, warm companion to the first book: God, prayer and the spiritual life.', 'svs', '9780913836583'],
  ['For the Life of the World', 'Fr. Alexander Schmemann', 'A short book on the sacraments and how worship shapes all of life.', 'svs', '9780913836088'],
  ['Great Lent', 'Fr. Alexander Schmemann', 'A guide to the services and spirit of the Lenten journey to Pascha.', 'svs', '9780913836040'],
  ['Beginning to Pray', 'Metropolitan Anthony Bloom', 'Simple, honest advice on how to start praying and keep going.', 'afs', '9780809115099'],
  ['The Way of a Pilgrim', 'Anonymous', 'A Russian pilgrim learns the Jesus Prayer.', 'afs', '9780385468145'],
  ['Facing East', 'Frederica Mathewes-Green', 'A year in the life of an Orthodox parish, told by a priest\'s wife.', 'afs', '9780060850005'],
  ['Becoming Orthodox', 'Fr. Peter Gillquist', 'How a group of evangelical Christians found their way into the Orthodox Church.', 'afs', '9781936270002'],
  ['The Mountain of Silence', 'Kyriacos Markides', 'Conversations with a monk of Mount Athos about the spiritual life.', 'afs', '9780385500920'],
  ['Everyday Saints and Other Stories', 'Archimandrite Tikhon (Shevkunov)', 'True stories of monks, elders and ordinary believers in Soviet and modern Russia.', 'afs', ''],
  ['Father Arseny, 1893-1973', 'Translated by Vera Bouteneff', 'A priest prisoner in the Soviet camps and the people whose lives he touched.', 'svs', '9780881411805'],
  ['Wounded by Love', 'St. Porphyrios', 'The life and sayings of a beloved twentieth-century Greek elder.', 'afs', ''],
  ['Our Thoughts Determine Our Lives', 'Elder Thaddeus of Vitovnica', 'A Serbian elder on peace of heart and guarding our thoughts.', 'sh', '9781887904193'],
  ['On the Incarnation', 'St. Athanasius the Great', 'Why God became man, from one of the great Fathers of the Church.', 'svs', '9780881414271'],
  ['The Ladder of Divine Ascent', 'St. John Climacus', 'Thirty steps of the spiritual life, read in monasteries every Lent.', 'htp', '9780809123308'],
  ['The Arena', 'St. Ignatius Brianchaninov', 'Practical counsel on prayer and the spiritual life, written for monks and useful to all.', 'htp', '9780884652878'],
  ['Unseen Warfare', 'St. Nicodemus of the Holy Mountain and St. Theophan the Recluse', 'A handbook on the inner struggle against sin and on prayer of the heart.', 'svs', ''],
  ['Orthodox Dogmatic Theology', 'Fr. Michael Pomazansky', 'A clear, concise summary of Orthodox teaching.', 'sh', '9780938635697'],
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

// The book's cover, or a plain card with its title when there is no cover or it doesn't load.
function Cover({ title, author, cover }: { title: string; author: string; cover: string }) {
  const [failed, setFailed] = useState(false);
  const src = !cover ? '' : /^\d{10,13}$/.test(cover) ? `https://covers.openlibrary.org/b/isbn/${cover}-M.jpg?default=false` : cover;
  if (!src || failed) {
    return <div className="cover plain" aria-hidden="true"><span>{title}</span><small>{author}</small></div>;
  }
  return <img className="cover" src={src} alt={`Cover of ${title}`} loading="lazy" width={150} height={225} onError={() => setFailed(true)} />;
}

function Buy({ where }: { where: string }) {
  const store = STORES[where];
  return <span className="buy">Where to buy: {store ? `${store}, or ask any bookseller` : where}</span>;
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
              <ol className="book-grid">
                {BOOKS.map(([t, a, d, buy, cover]) => (
                  <li key={t} className="book">
                    <Cover title={t} author={a} cover={cover} />
                    <strong>{t}</strong>
                    <span className="small">{a}</span>
                    <p>{d}</p>
                    <Buy where={buy} />
                  </li>
                ))}
              </ol>
              <p className="small">Orthodox bookstores: {Object.values(STORES).join(' · ')}</p>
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
