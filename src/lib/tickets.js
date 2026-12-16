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
