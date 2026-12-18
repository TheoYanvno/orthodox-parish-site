// Parish accounts: how long someone has been a member and the badges they have earned
// (the same rules as tools/membership.py, from src/data/badges.json).
import data from '../data/badges.json';
import { call, live } from './api';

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

/**
 * The one icon shown beside a member's name: the badge for the membership year they are in now.
 * The parish office can set the year by hand (`badgeYear`), for example for someone who was a member
 * of the parish long before the website had accounts.
 */
export function tenureBadge(since: Date, today = new Date(), badgeYear?: number | null): Badge {
  return badge(badgeYear && badgeYear > 0 ? Math.floor(badgeYear) : Math.max(membershipYear(since, today), 1));
}

// Changes the parish office makes to a person: { [id]: { title?, badgeYear?, role?, name?, … } }. Who may make
// them follows the parish's order (src/lib/permissions.ts).
export type MemberChange = {
  title?: string; badgeYear?: number | null; role?: string; name?: string; avatar?: string; home?: string;
  approved?: boolean; paused?: boolean; deactivated?: boolean; changedBy?: string; changedOn?: string; movedFrom?: string; movedOn?: string;
};
const FIELDS = ['role', 'name', 'avatar', 'home', 'approved', 'paused', 'deactivated', 'movedFrom', 'movedOn'] as const;
const CHANGES = 'parish-demo-member-changes';

export function loadMemberChanges(): Record<string, MemberChange> {
  try {
    return JSON.parse(localStorage.getItem(CHANGES) || '{}');
  } catch {
    return {};
  }
}

export function saveMemberChanges(changes: Record<string, MemberChange>): void {
  if (live) {
    // The real site: each changed person is sent to the server, which checks the change is the sender's to make.
    const before = loadMemberChanges();
    for (const [id, c] of Object.entries(changes)) {
      const diff = Object.fromEntries(['role', 'name', 'title', 'avatar', 'approved', 'paused', 'deactivated']
        .filter((k) => k in c && (c as any)[k] !== (before[id] as any)?.[k]).map((k) => [k, (c as any)[k]]));
      if (Object.keys(diff).length && !('home' in c && c.home !== (before[id] as any)?.home)) {
        call('PATCH', `/api/people/${id}`, diff).catch((e) => window.dispatchEvent(new CustomEvent('parish-error', { detail: e.message })));
      }
    }
  }
  try {
    localStorage.setItem(CHANGES, JSON.stringify(changes));
  } catch {
    /* storage can be off in a private window */
  }
}

/** A member with the parish office's changes applied. An empty title removes the title. */
export function withChanges<T extends { id: string; title?: string }>(person: T, changes: Record<string, MemberChange>): T & { badgeYear?: number | null } {
  const c = changes[person.id];
  if (!c) return person;
  const out: any = { ...person };
  if (c.title !== undefined) out.title = c.title || undefined;
  if (c.badgeYear !== undefined) out.badgeYear = c.badgeYear;
  for (const k of FIELDS) if (c[k] !== undefined) out[k] = c[k];
  if (c.role === 'youthLeader') out.youthLeader = true; // the Seedlings room reads this
  else if (c.role !== undefined) out.youthLeader = false;
  return out;
}

export function badgesEarned(since: Date, postDates: Date[], today = new Date()): Badge[] {
  const years = [...new Set<number>(postDates.filter((d) => d >= since && d <= today).map((d) => membershipYear(since, d)))]
    .filter((y) => y > 0)
    .sort((a, b) => a - b);
  return years.map(badge);
}
