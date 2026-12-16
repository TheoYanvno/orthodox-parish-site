import engravings from '../data/engravings.json';
import icons from '../data/icons.json';
import Icon from '../Icons';

// The title band at the top of each page: a line icon, the title and lead, and a classic icon of a saint
// (or, for study pages, one of Gustave Doré's Bible engravings).
type PageHeadProps = {
  title: string;
  lead?: string;
  /** An icon id from src/data/icons.json, shown as a small picture beside the title. */
  icon?: string;
  /** A line icon name from src/Icons.tsx. */
  symbol?: string;
  /** A picture path, used instead of an icon. */
  image?: string;
};

export default function PageHead({ title, lead, icon, symbol, image }: PageHeadProps) {
  const saint = icon && icons[icon];
  const art = !saint && image && engravings[image];
  return (
    <section className="page-head">
      <div className="page-title">
        {symbol && <span className="page-symbol"><Icon name={symbol} size={30} /></span>}
        <div>
          <h1>{title}</h1>
          {lead && <p className="lead">{lead}</p>}
        </div>
      </div>
      {saint && (
        <figure className="head-icon">
          <img src={`img/icons/${icon}.webp`} alt={`Icon of ${saint.name}`} width={saint.w} height={saint.h} />
          <figcaption>{saint.name}</figcaption>
        </figure>
      )}
      {art && (
        <figure>
          <img src={`img/${image}.jpg`} alt={`${art.title}, engraving by Gustave Doré`} width={art.w} height={art.h} />
          <figcaption>{art.title} ({art.ref})</figcaption>
        </figure>
      )}
    </section>
  );
}
