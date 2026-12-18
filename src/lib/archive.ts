// The private chat archive: every message that leaves the chat after 30 days is kept here for a year, in case it
// is needed for a safety or legal matter, then deleted (src/lib/retention.ts). Only the rector, the bishop and the
// safeguarding person can open it, and each opening is recorded in the activity log with the reason given.
// The sample site keeps it in this browser; the live server keeps it in the parish's own records.
import { keepArchive, toArchive } from './retention';

export type Archived = { by: string; text: string; at: string; room: string; only?: string };
const KEY = 'parish-demo-chat-archive';

export function loadArchive(): Archived[] {
  try { return keepArchive(JSON.parse(localStorage.getItem(KEY) || '[]')); } catch { return []; }
}

/** Moves messages past 30 days from each room into the archive, and returns the rooms without them. */
export function archiveOld<T extends Record<string, any[]>>(rooms: T, now = new Date()): T {
  const moved: Archived[] = [];
  const out: any = {};
  for (const [room, list] of Object.entries(rooms)) {
    const { keep, archive } = toArchive(list, now);
    out[room] = keep;
    for (const m of archive) if (!m.only) moved.push({ by: m.by, text: m.text, at: m.at, room }); // private notes from Leaf aren't kept
  }
  if (moved.length) {
    const seen = new Set(loadArchive().map((a) => `${a.room}|${a.at}|${a.by}|${a.text}`));
    const add = moved.filter((a) => !seen.has(`${a.room}|${a.at}|${a.by}|${a.text}`));
    try { localStorage.setItem(KEY, JSON.stringify(keepArchive([...loadArchive(), ...add], now))); } catch { /* private window */ }
  }
  return out;
}
