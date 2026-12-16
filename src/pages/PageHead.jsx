import engravings from '../data/engravings.json';

// The title band at the top of each page, with one of Gustave Doré's Bible engravings.
export default function PageHead({ title, lead, image }) {
  const art = engravings[image];
  return (
    <section className="page-head">
      <div>
        <h1>{title}</h1>
        {lead && <p className="lead">{lead}</p>}
      </div>
      {art && (
        <figure>
          <img src={`img/${image}.jpg`} alt={`${art.title}, engraving by Gustave Doré`} width={art.w} height={art.h} />
          <figcaption>{art.title} ({art.ref})</figcaption>
        </figure>
      )}
    </section>
  );
}
