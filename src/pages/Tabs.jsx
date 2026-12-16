import { useState } from 'react';

// Tabs inside a page (Services, About). Every tab's content is still one tap away on a phone.
export default function Tabs({ tabs, children }) {
  const [tab, setTab] = useState(tabs[0][0]);
  return (
    <>
      <div className="page-tabs" role="tablist">
        {tabs.map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>{label}</button>
        ))}
      </div>
      <div role="tabpanel">{children(tab)}</div>
    </>
  );
}
