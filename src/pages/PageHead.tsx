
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

// The menu tab already says which page this is, so the page shows only a short line about it; the title is kept
// for screen readers and search engines. (`icon`, `symbol` and `image` are still accepted, for pages that pass them.)
export default function PageHead({ title, lead }: PageHeadProps) {
  return (
    <section className="page-intro">
      <h1 className="sr-only">{title}</h1>
      {lead && <p>{lead}</p>}
    </section>
  );
}
