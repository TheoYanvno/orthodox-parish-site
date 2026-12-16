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

export type Badge = { year: number; name: string; icon: string; verse: string };

export function badge(year: number): Badge {
  const b = data.badges.find((x) => x.year === year);
  if (b) return b;
  return { year, name: data.after.name.replace('{n}', String(year)), icon: data.after.icon, verse: data.after.verse };
}

/** The one icon shown beside a member's name: the badge for the membership year they are in now. */
export function tenureBadge(since: Date, today = new Date()): Badge {
  return badge(Math.max(membershipYear(since, today), 1));
}

export function badgesEarned(since: Date, postDates: Date[], today = new Date()): Badge[] {
  const years = [...new Set<number>(postDates.filter((d) => d >= since && d <= today).map((d) => membershipYear(since, d)))]
    .filter((y) => y > 0)
    .sort((a, b) => a - b);
  return years.map(badge);
}
