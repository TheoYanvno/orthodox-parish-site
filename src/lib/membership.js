// Network accounts: how long someone has been a member and the badges they have earned
// (the same rules as tools/membership.py, from src/data/badges.json).
import data from '../data/badges.json';

function monthsBetween(start, end) {
  const months = (end.getFullYear() - start.getFullYear()) * 12 + (end.getMonth() - start.getMonth());
  return end.getDate() < start.getDate() ? months - 1 : months;
}

export function memberFor(since, today = new Date()) {
  const months = Math.max(0, monthsBetween(since, today));
  const years = Math.floor(months / 12);
  const rest = months % 12;
  const parts = [];
  if (years) parts.push(`${years} year${years !== 1 ? 's' : ''}`);
  if (rest) parts.push(`${rest} month${rest !== 1 ? 's' : ''}`);
  return parts.length ? `Member for ${parts.join(', ')}` : 'New member';
}

export function membershipYear(since, day) {
  if (day < since) return 0;
  return Math.floor(monthsBetween(since, day) / 12) + 1;
}

export function badge(year) {
  const b = data.badges.find((x) => x.year === year);
  if (b) return b;
  return { year, name: data.after.name.replace('{n}', year), icon: data.after.icon, verse: data.after.verse };
}

export function badgesEarned(since, postDates, today = new Date()) {
  const years = [...new Set(postDates.filter((d) => d >= since && d <= today).map((d) => membershipYear(since, d)))]
    .filter((y) => y > 0)
    .sort((a, b) => a - b);
  return years.map(badge);
}
