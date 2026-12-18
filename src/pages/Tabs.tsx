import { useEffect, useState } from 'react';

// Tabs inside a page (Services, About). Every tab's content is still one tap away on a phone.
// With an `id` (the page's route), the open tab is kept in the address, so #/about/questions opens that tab and
// can be shared or linked from another page.
const fromHash = (id?: string) => {
  if (!id || typeof window === 'undefined') return '';
  const [page, sub] = window.location.hash.replace(/^#\/?/, '').split('?')[0].split('/');
  return page === id ? sub || '' : '';
};

export default function Tabs({ tabs, children, id }: { tabs: [string, string][]; children: (tab: string) => any; id?: string }) {
  const valid = (t: string) => tabs.some(([k]) => k === t);
  const [tab, setTab] = useState(() => (valid(fromHash(id)) ? fromHash(id) : tabs[0][0]));
  useEffect(() => {
    if (!id) return;
    const onHash = () => { const t = fromHash(id); setTab(valid(t) ? t : tabs[0][0]); };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [id]);
  const pick = (t: string) => {
    setTab(t);
    if (id) { try { history.replaceState(null, '', `#/${id}/${t}`); } catch { /* the tab still changes */ } }
  };
  return (
    <>
      <div className="page-tabs" role="tablist">
        {tabs.map(([key, label]) => (
          <button key={key} type="button" role="tab" aria-selected={tab === key} className={tab === key ? 'on' : ''} onClick={() => pick(key)}>{label}</button>
        ))}
      </div>
      <div role="tabpanel">{children(tab)}</div>
    </>
  );
}
