// Support tickets on the site: the same rules as tools/tickets.py, from src/data/tickets.json.
import rules from '../data/tickets.json';

export const kinds = rules.kinds;
export const priorities = rules.priorities;

export const ticketNumber = (n) => `${rules.prefix}-${1000 + n}`;

export function check(t) {
  const problems = [];
  if (!kinds.some((k) => k.id === t.kind)) problems.push('Choose what kind of request this is.');
  if (!(t.name || '').trim()) problems.push('Add your name.');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(t.email || '')) problems.push('Add an email address so we can reply.');
  if ((t.details || '').trim().length < 10) problems.push('Tell us a little more about it (at least a sentence).');
  return problems;
}

export function priority(t) {
  const level = kinds.find((k) => k.id === t.kind).priority;
  const text = (t.details || '').toLowerCase();
  if ((level === 'high' || level === 'normal') && /\b(today|tonight|this sunday|livestream (is )?down|can'?t log ?in)\b/.test(text)) return 'urgent';
  return level;
}

// Leaf files tickets when someone asks ("I'd like to report a problem", "I'd like to request an update").
const UPDATE = rules.leaf.update.map((p) => new RegExp(p, 'i'));
const PROBLEM = rules.leaf.problem.map((p) => new RegExp(p, 'i'));
export const siteMaker = rules.siteMaker;

/** 'update', 'problem' or null: whether a message asks Leaf to file a ticket. */
export function ticketIntent(text: string): 'update' | 'problem' | null {
  const t = text.toLowerCase();
  if (UPDATE.some((r) => r.test(t))) return 'update';
  if (PROBLEM.some((r) => r.test(t))) return 'problem';
  return null;
}

const CLERGY = ['clergy', 'bishop', 'rector', 'priest', 'deacon']; // the roles in src/data/roles.json marked clergy

/** Who receives it: 'site' (the site maker) or 'clergy' (to approve an update first). */
export function ticketRoute(type: string, role = ''): 'site' | 'clergy' {
  return type === 'update' && !CLERGY.includes(role) ? 'clergy' : 'site';
}

/** The ticket kind (and so its priority) for what Leaf was told. */
export function ticketKind(type: string, details: string): string {
  if (type === 'problem') return rules.leaf.kinds.problem;
  return new RegExp(rules.leaf.scheduleWords, 'i').test(details) ? rules.leaf.kinds.schedule : rules.leaf.kinds.update;
}
