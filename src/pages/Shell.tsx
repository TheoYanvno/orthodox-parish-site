import Icon from '../Icons';
import { Cross } from '../App';
import { currentFast, upcomingFeasts } from '../lib/church';

// The layout of the signed-in pages (Account and Parish office): a dark menu down the left with an icon for
// each section, and the section beside it. On a phone the menu becomes a row of buttons you can swipe.
export type ShellItem = { id: string; label: string; icon: string; count?: number; href?: string };

export default function Shell({ title, lead, symbol, items, active, onPick, date = false, children }: {
  title: string; lead: string; symbol: string; items: ShellItem[]; active: string; onPick: (id: string) => void; date?: boolean; children: any;
}) {
  return (
    <div className={`shell ${items.length ? '' : 'solo'}`}>
      {items.length > 0 && <nav className="shell-side" aria-label={title}>
        <ul>
          {items.map((it) => (
            <li key={it.id}>
              {it.href
                ? <a href={it.href}><Icon name={it.icon} size={20} /><span>{it.label}</span>{it.count > 0 && <b className="shell-count">{it.count}</b>}</a>
                : <button type="button" className={active === it.id ? 'on' : ''} aria-current={active === it.id ? 'page' : undefined} onClick={() => onPick(it.id)}>
                    <Icon name={it.icon} size={20} /><span>{it.label}</span>{it.count > 0 && <b className="shell-count">{it.count}</b>}
                  </button>}
            </li>
          ))}
        </ul>
        <div className="shell-ornament" aria-hidden="true"><Cross size={70} /></div>
      </nav>}
      <div className="shell-main">
        {/* The menu says which section is open, so the title is for screen readers; the dashboard keeps its date card. */}
        <h1 className="sr-only">{title}</h1>
        {date && <div className="shell-head"><p className="shell-lead">{lead}</p><DateCard /></div>}
        {children}
      </div>
    </div>
  );
}

/** Today's date, with the fast or the feast it falls in. */
export function DateCard({ now = new Date() }: { now?: Date }) {
  const fast = currentFast(now);
  const feast = upcomingFeasts(now, 1)[0];
  const soon = feast && Math.round((feast.day.getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) / 86400000);
  const note = soon === 0 ? feast.name : fast ? fast.name : feast && soon <= 7 ? `${feast.name} in ${soon} ${soon === 1 ? 'day' : 'days'}` : '';
  return (
    <div className="date-card">
      <Icon name="calendar" size={30} />
      <div>
        <strong>{now.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' })}</strong>
        {note && <span>{note}</span>}
      </div>
    </div>
  );
}
