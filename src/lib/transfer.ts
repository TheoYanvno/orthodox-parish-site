// Moving to another parish, the same as tools/transfer.py (tests/transfer_cases.json). One account works on every
// parish website built from the template, but a person belongs to one parish at a time: its chat is theirs, and no
// other parish's is. Signed in on another parish's site they are a visitor and can ask to join. Once that parish
// approves, it becomes their parish: they get its chat and leave their old parish's. Their Seedlings children move
// with them, and a youth leader at the new parish approves them again. Roles stay behind (a rector who moves is a
// member at his new parish until it gives him a role), except the bishop's. Someone named in an open safeguarding
// concern can't move until it is closed, and everything the old parish keeps (reports, concerns, the archive) stays.
import { isFrozen, type Concern } from './safeguarding';

type Person = { id: string; home?: string; role?: string; parentId?: string; approved?: boolean; deactivated?: boolean };
type JoinRequest = { kind: string; who?: string; home?: string; done?: boolean };

export type JoinCheck = 'ok' | 'signed-out' | 'member' | 'child' | 'waiting-approval' | 'pending' | 'frozen';

/** Whether a person signed in on `site` is a visitor there (their parish is another one). */
export const isVisitor = (p: Person | null | undefined, site: string) => Boolean(p) && Boolean(p.home) && p.home !== site;

/** Whether this person may ask to join `site`, and if not, why. */
export function joinCheck(p: Person | null | undefined, site: string, items: (JoinRequest & Concern)[]): JoinCheck {
  if (!p || p.deactivated) return 'signed-out';
  if (!isVisitor(p, site)) return 'member';
  if (p.parentId) return 'child';
  if (p.approved === false) return 'waiting-approval';
  if (items.some((i) => i.kind === 'join' && i.who === p.id && i.home === site && !i.done)) return 'pending';
  if (isFrozen(p, items as Concern[])) return 'frozen';
  return 'ok';
}

/** The changes that move a person (and their Seedlings children) to `site`, keyed by account. */
export function transferChanges(p: Person, site: string, children: Person[], on: string): Record<string, Record<string, any>> {
  const out: Record<string, Record<string, any>> = {
    [p.id]: { home: site, role: p.role === 'bishop' ? 'bishop' : 'member', approved: true, paused: false, movedFrom: p.home, movedOn: on },
  };
  for (const c of children.filter((x) => x.parentId === p.id && !x.deactivated)) out[c.id] = { home: site, approved: false, movedFrom: c.home, movedOn: on };
  return out;
}

/**
 * A person as this parish's website sees them. Someone whose parish is another one is a visitor here: their role
 * at home (rector, youth leader, council) gives them nothing on this site, so they are a plain member with no
 * part of the parish office, and the chat is closed to them (src/lib/access.ts). The bishop keeps his role.
 */
export function asSeenHere<T extends Person>(p: T | null, site: string): (T & { visiting?: boolean; homeRole?: string }) | null {
  if (!p || !isVisitor(p, site) || p.role === 'bishop') return p;
  return { ...p, role: 'member', homeRole: p.role, youthLeader: false, visiting: true } as any;
}
