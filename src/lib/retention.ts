// Chat messages are deleted automatically a month after they are posted (parish.json chat.keepDays, 30).
// Reports, safety alerts and concerns are evidence and follow their own, longer rule (chat.reportKeepDays, 365):
// a reported message stays in the parish office's records after it has gone from the chat.
// Every message that leaves the chat goes to a private archive kept for a year (chat.archiveDays, 365) in case it
// is needed for a safety or legal matter, then is deleted. Only the rector, the bishop and the safeguarding
// person can open the archive, and each time is recorded.
// The same rule as tools/retention.py, which the live server runs every night; the sample site applies it when
// the chat opens.
import parish from '../data/parish.json';

export const keepDays = (): number => (parish.chat as any).keepDays || 30;

/** The messages to keep: those posted within the last `days` days (a message with no date is kept). */
export function keepRecent<T extends { at?: string }>(messages: T[], now = new Date(), days = keepDays()): T[] {
  const cutoff = now.getTime() - days * 86400000;
  return messages.filter((m) => !m.at || new Date(m.at).getTime() >= cutoff);
}

/** Inbox items that are evidence: reports, safety alerts, blocked contact details and safeguarding concerns. */
export const EVIDENCE = ['report', 'alert', 'contact', 'concern'];
export const reportKeepDays = (): number => (parish.chat as any).reportKeepDays || 365;

/** The parish office's items to keep: evidence for `days` days (a year); everything else is left as it is. */
export function keepEvidence<T extends { kind: string; at?: string }>(items: T[], now = new Date(), days = reportKeepDays()): T[] {
  const cutoff = now.getTime() - days * 86400000;
  return items.filter((i) => !EVIDENCE.includes(i.kind) || !i.at || new Date(i.at).getTime() >= cutoff);
}

export const archiveDays = (): number => (parish.chat as any).archiveDays || 365;

/** Splits a room's messages into those that stay in the chat and those that go to the archive (past keepDays). */
export function toArchive<T extends { at?: string }>(messages: T[], now = new Date(), days = keepDays()): { keep: T[]; archive: T[] } {
  const keep = keepRecent(messages, now, days);
  return { keep, archive: messages.filter((m) => !keep.includes(m)) };
}

/** The archive after its own clean-up: messages posted within the last `days` days (a year) stay; older ones go. */
export const keepArchive = <T extends { at?: string }>(archived: T[], now = new Date(), days = archiveDays()): T[] => keepRecent(archived, now, days);
