// Works out what the site shows for "now": the next service, whether the parish is live,
// the fasting season, the coming feasts and the saint of the week.
import parish from '../data/parish.json';
import calendar from '../data/calendar.json';
import saints from '../data/saints.json';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const dayName = (n) => DAYS[n];

export function formatTime(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour = h % 12 || 12;
  return m ? `${hour}:${String(m).padStart(2, '0')} ${suffix}` : `${hour} ${suffix}`;
}

export function formatDate(d: Date, opts: Intl.DateTimeFormatOptions = { weekday: 'long', month: 'long', day: 'numeric' }) {
  return d.toLocaleDateString('en-US', opts);
}

const parseDay = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};

const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

// Every service in the coming two weeks, soonest first.
export function upcomingServices(now = new Date(), schedule = parish.schedule) {
  const out = [];
  for (let offset = -1; offset < 15; offset++) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
    for (const s of schedule) {
      if (s.day !== day.getDay()) continue;
      const [h, m] = s.time.split(':').map(Number);
      const start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m);
      const end = new Date(start.getTime() + (s.minutes || 60) * 60000);
      if (end > now) out.push({ ...s, start, end });
    }
  }
  return out.sort((a, b) => a.start - b.start);
}

export const nextService = (now = new Date()) => upcomingServices(now)[0];

// The streamed service happening right now, if any.
export function liveNow(now = new Date()) {
  return upcomingServices(now).find((s) => s.streamed && s.start <= now && now < s.end) || null;
}

export const nextStream = (now = new Date()) => upcomingServices(now).find((s) => s.streamed && s.start > now) || null;

function yearData(year, style) {
  return calendar[style]?.[String(year)] || null;
}

export function currentFast(now = new Date(), style = parish.calendar) {
  const today = startOfDay(now);
  for (const y of [now.getFullYear() - 1, now.getFullYear()]) {
    for (const f of yearData(y, style)?.fasts || []) {
      if (parseDay(f.start) <= today && today <= parseDay(f.end)) return { ...f, endDate: parseDay(f.end) };
    }
  }
  return null;
}

export function upcomingFeasts(now = new Date(), count = 6, style = parish.calendar) {
  const today = startOfDay(now);
  const all = [now.getFullYear(), now.getFullYear() + 1].flatMap((y) => yearData(y, style)?.feasts || []);
  return all
    .map((f) => ({ ...f, day: parseDay(f.date) }))
    .filter((f) => f.day >= today)
    .slice(0, count);
}

export function fastingSeasons(now = new Date(), style = parish.calendar) {
  const today = startOfDay(now);
  const all = [now.getFullYear(), now.getFullYear() + 1].flatMap((y) => yearData(y, style)?.fasts || []);
  return all.map((f) => ({ ...f, from: parseDay(f.start), to: parseDay(f.end) })).filter((f) => f.to >= today).slice(0, 4);
}

// The saint whose feast comes next (feasts are kept by their Revised Julian calendar day; the Julian calendar keeps them 13 days later).
export function saintOfTheWeek(now = new Date(), style = parish.calendar) {
  const today = startOfDay(now);
  const shift = style === 'old' ? 13 : 0;
  const withDates = saints.map((s) => {
    let d = new Date(today.getFullYear(), s.month - 1, s.day + shift);
    if (d < today) d = new Date(today.getFullYear() + 1, s.month - 1, s.day + shift);
    return { ...s, next: d };
  });
  return withDates.sort((a, b) => a.next.getTime() - b.next.getTime())[0];
}

export function fullAddress() {
  const a = parish.address;
  return `${a.street}, ${a.city}, ${a.state} ${a.zip}`;
}

export const mapsLink = () => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(fullAddress())}`;

// Today's fast, in the same order as fasting_on() in tools/build_calendar.py:
// fast-free weeks, then strict days, then the fasting seasons, then Wednesday and Friday.
export function fastingOn(now = new Date(), style = parish.calendar) {
  const iso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const y = yearData(now.getFullYear(), style);
  for (const f of y?.fastFree || []) if (f.start <= iso && iso <= f.end) return { fast: false, text: `No fast: ${f.name}` };
  for (const f of y?.strictDays || []) if (f.date === iso) return { fast: true, text: `Strict fast: ${f.name}` };
  const season = currentFast(now, style);
  if (season) return { fast: true, text: `Fast day: ${season.name}` };
  if (now.getDay() === 3 || now.getDay() === 5) return { fast: true, text: `Fast day: ${now.getDay() === 3 ? 'Wednesday' : 'Friday'}` };
  return { fast: false, text: 'No fast today' };
}

// Where to read today's Scripture readings and lives of the saints for the parish's calendar.
export function readingsLink(style = parish.calendar) {
  if (parish.readingsUrl) return parish.readingsUrl;
  return style === 'old' ? 'https://www.holytrinityorthodox.com/htc/orthodox-calendar/' : 'https://www.oca.org/readings';
}

/** The parish's coming events (parish.json "events", set on the parish office page), soonest first. */
export function upcomingEvents(now = new Date(), count = 3) {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return ((parish as any).events || [])
    .filter((e) => e.date && e.title)
    .map((e) => ({ ...e, day: new Date(`${e.date}T12:00`) }))
    .filter((e) => e.day >= today)
    .sort((a, b) => a.day - b.day)
    .slice(0, count);
}
