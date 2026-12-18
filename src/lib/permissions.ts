// Who can do what, following the order of an Orthodox parish (src/data/roles.json), the same as
// tools/permissions.py. A person can change only the people below them in their own parish. The rector (the
// parish priest) can change everything about anyone in his parish, himself included; the bishop, anyone in his
// diocese. Confidential safeguarding concerns are never opened this way: they go only to the safeguarding person.
import data from '../data/roles.json';

export type Role = (typeof data.roles)[number];
export type Person = { id?: string; role?: string; home?: string; approved?: boolean; deactivated?: boolean; parentId?: string };
export const ROLES: Role[] = data.roles;
export const SECTIONS: Record<string, string> = data.sections;

/** The role a person holds (old accounts said "clergy" for the parish priest; a child's account is Seedlings). */
export function roleOf(p: Person | null | undefined): Role {
  const id = p?.parentId ? 'youth' : (data.aliases as Record<string, string>)[p?.role || ''] || p?.role || 'member';
  return ROLES.find((r) => r.id === id) || ROLES.find((r) => r.id === 'member');
}
export const rankOf = (p: Person) => roleOf(p).rank;
export const isClergy = (p: Person | null | undefined) => Boolean(p) && roleOf(p).clergy;
/** The top of this person's parish: the bishop anywhere, the rector in his own parish. */
export const isTop = (p: Person | null | undefined) => Boolean(p) && ['bishop', 'rector'].includes(roleOf(p).id);
const active = (p: Person) => Boolean(p) && p.approved !== false && !p.deactivated;

/** The head clergy, who can write privately to the head clergy of other parishes: the bishop, each parish's rector,
 * and the deacon each parish names as its head deacon (headDeacon: that parish's setting). Same as tools/permissions.py. */
export function isHeadClergy(p: (Person & { id?: string }) | null | undefined, headDeacon?: string | null): boolean {
  if (!active(p)) return false;
  const id = roleOf(p).id;
  return id === 'bishop' || id === 'rector' || (id === 'deacon' && Boolean(headDeacon) && p.id === headDeacon);
}

/** Whether this person may open this part of the parish office. */
export function canOpen(p: Person | null | undefined, section: string): boolean {
  if (!active(p)) return false;
  const office = roleOf(p).office;
  return office.includes('*') || office.includes(section);
}
/** Whether this person has any part of the parish office. */
export const hasOffice = (p: Person | null | undefined) => active(p) && roleOf(p).office.length > 0;
/** The parish's appointed safeguarding person (a member chosen in the parish office): they open the chat archive. */
export const isSafeguardingPerson = (p: Person | null | undefined, safeguarding: { memberId?: string }) =>
  active(p) && Boolean(safeguarding?.memberId) && safeguarding.memberId === p.id;

/**
 * Whether `actor` may change `target`: the bishop anyone; the rector anyone in his parish but the bishop;
 * anyone else with "People" in the office, only people of lower rank in their own parish.
 */
export function canEdit(actor: Person | null | undefined, target: Person | null | undefined): boolean {
  if (!active(actor) || !target) return false;
  const a = roleOf(actor);
  if (a.id === 'bishop') return true;
  if (actor.home !== target.home || roleOf(target).id === 'bishop') return false;
  if (a.id === 'rector') return true;
  return canOpen(actor, 'people') && a.rank > rankOf(target);
}

/** The roles this person may give someone: the bishop any; the rector any below bishop; others only roles below their own. */
export function assignable(actor: Person | null | undefined): Role[] {
  if (!active(actor)) return [];
  const a = roleOf(actor);
  if (a.id === 'bishop') return ROLES;
  if (a.id === 'rector') return ROLES.filter((r) => r.id !== 'bishop');
  if (!canOpen(actor, 'people')) return [];
  return ROLES.filter((r) => r.rank < a.rank);
}

/** The parish a person works on in the parish office: their own, or for the bishop the parish whose site this is. */
export const officeHome = (p: Person | null | undefined, site: string) => (roleOf(p).id === 'bishop' ? site : p?.home);
