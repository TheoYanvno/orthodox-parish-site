import { useEffect, useState } from 'react';
import Icon from './Icons';
import { atParish, downloadIcs, googleLink, type CalendarItem } from './lib/ics';

/**
 * "Add to calendar": Google Calendar opens with the service filled in (one item), and Apple or Outlook Calendar
 * gets a calendar file (any number of items). Weekly services repeat every week.
 */
export function AddToCalendar({ name, items, label = 'Add to calendar', small = true }: { name: string; items: CalendarItem[]; label?: string; small?: boolean }) {
  const size = small ? 'small-btn' : '';
  return (
    <span className="add-cal-group">
      {items.length === 1 && (
        <a className={`btn outline-dark ${size} add-cal`} href={googleLink(items[0])} target="_blank" rel="noopener" title="Open Google Calendar with this filled in">
          <span className="g-mark" aria-hidden="true">G</span> {small ? 'Google' : 'Add to Google Calendar'}
        </a>
      )}
      <button type="button" className={`btn outline-dark ${size} add-cal`} onClick={() => downloadIcs(name, items)} title="Saves a calendar file that Apple Calendar and Outlook open">
        <Icon name="calendar" size={16} /> {items.length === 1 ? (small ? 'Apple / Outlook' : 'Add to Apple or Outlook Calendar') : label}
      </button>
    </span>
  );
}

/** "Starts in 2 days, 3 hours", counting down each minute; "Happening now" while the service is on. */
export function Countdown({ start: wall, minutes = 60 }: { start: Date; minutes?: number }) {
  const start = atParish(wall); // the moment it begins at the parish, wherever the visitor is
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 30000); return () => clearInterval(t); }, []);
  const left = start.getTime() - now.getTime();
  if (left <= 0) return now.getTime() < start.getTime() + minutes * 60000 ? <p className="countdown-now">● Happening now</p> : null;
  const mins = Math.ceil(left / 60000);
  const d = Math.floor(mins / 1440);
  const h = Math.floor((mins % 1440) / 60);
  const m = mins % 60;
  const said = [d && `${d} ${d === 1 ? 'day' : 'days'}`, h && `${h} ${h === 1 ? 'hour' : 'hours'}`, `${m} ${m === 1 ? 'minute' : 'minutes'}`].filter(Boolean).join(', ');
  return (
    <div className="countdown" role="timer" aria-label={`Starts in ${said}`}>
      {[[d, d === 1 ? 'Day' : 'Days'], [h, h === 1 ? 'Hour' : 'Hours'], [m, m === 1 ? 'Minute' : 'Minutes']].map(([n, unit]) => (
        <span key={unit as string} aria-hidden="true"><b>{n}</b><small>{unit}</small></span>
      ))}
    </div>
  );
}
