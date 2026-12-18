// The parish settings the whole site reads. They start from src/data/parish.json; changes made on the
// Parish office page are applied on top (in the demo they are kept in this browser).
import parish from '../data/parish.json';

const KEY = 'parish-demo-settings';
export const original = JSON.parse(JSON.stringify(parish));

try {
  const saved = typeof localStorage !== 'undefined' && localStorage.getItem(KEY);
  if (saved) Object.assign(parish, JSON.parse(saved));
} catch { /* private window or no storage: use the built-in settings */ }

export function saveSettings(next) {
  Object.keys(parish).forEach((k) => { if (!(k in next)) delete parish[k]; });
  Object.assign(parish, JSON.parse(JSON.stringify(next)));
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* still applied for this visit */ }
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('settings-change')); // e.g. Leaf turned off
}

export function resetSettings() {
  Object.keys(parish).forEach((k) => delete parish[k]);
  Object.assign(parish, JSON.parse(JSON.stringify(original)));
  try { localStorage.removeItem(KEY); } catch { /* nothing saved */ }
}

export default parish;
