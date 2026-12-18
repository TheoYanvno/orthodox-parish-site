// Protections against a concern being covered up, the same as tools/safeguarding.py (tests/safeguarding_cases.json):
// - People named in an open concern are frozen: no one, the rector and the bishop included, can change their role
//   or account, or close it, until the safeguarding person closes the concern.
// - People named in an open concern can't open the chat archive (a conflict of interest).
// - The safeguarding person can't be replaced while any concern is open.
// - A concern from the youth room, or one that names a member of the clergy, is copied to the outside
//   safeguarding contact (the diocese), so it never rests with the parish alone.
import data from '../data/roles.json';

export type Concern = { id?: string; kind: string; done?: boolean; closed?: boolean; room?: string; named?: string[]; copiedTo?: string };
type Person = { id?: string; role?: string; parentId?: string };

const CLERGY = new Set(data.roles.filter((r: any) => r.clergy).map((r: any) => r.id).concat(Object.keys(data.aliases)));

/** Concerns still being looked into. */
export const openConcerns = (items: Concern[]) => items.filter((i) => i.kind === 'concern' && !i.closed);

/** Everyone named in an open concern. */
export const frozenIds = (items: Concern[]) => new Set(openConcerns(items).flatMap((c) => c.named || []));

/** Whether this person's account and role are frozen by an open concern. */
export const isFrozen = (person: Person | null | undefined, items: Concern[]) => Boolean(person?.id) && frozenIds(items).has(person.id);

/** Whether this person may open the chat archive, given what else allows it: not while named in an open concern. */
export const mayOpenArchive = (person: Person | null | undefined, allowed: boolean, items: Concern[]) => allowed && !isFrozen(person, items);

/** The safeguarding person can be replaced only when no concern is open. */
export const mayReplaceSafeguarding = (items: Concern[]) => openConcerns(items).length === 0;

/** Whether a concern goes to the outside contact too: from the youth room, or naming any member of the clergy. */
export function needsOutsideCopy(c: Concern, people: Person[]): boolean {
  if (c.room === 'youth') return true;
  return (c.named || []).some((id) => {
    const p = people.find((x) => x.id === id);
    return Boolean(p) && !p.parentId && CLERGY.has(p.role || '');
  });
}
