import { useEffect, useState } from 'react';
import parish from './lib/settings';
import icons from './data/icons.json';
import { THEMES, applyTheme, currentTheme } from './lib/seasons';

// The seasonal theme: the colors change with the Church year (src/lib/seasons.ts), and a slim band under the menu
// names the season or feast with a small ornament. Great Lent and Holy Week keep it plain, with no ornament and
// less movement. A visitor can close the band; it comes back for the next season.
const HIDDEN = 'parish-season-hidden';

export function useSeason() {
  const [id, setId] = useState(() => (typeof window === 'undefined' ? 'ordinary' : currentTheme(parish)));
  useEffect(() => {
    const again = () => setId(currentTheme(parish));
    window.addEventListener('settings-change', again);
    const timer = window.setInterval(again, 30 * 60000); // a page left open overnight moves into the next day's season
    return () => { window.removeEventListener('settings-change', again); window.clearInterval(timer); };
  }, []);
  useEffect(() => { applyTheme(id); }, [id]);
  return id;
}

/** Small line drawings for each season, drawn in the theme's gold. */
export function Ornament({ kind, size = 44 }: { kind: string; size?: number }) {
  const p = { width: size, height: size, viewBox: '0 0 48 48', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };
  switch (kind) {
    case 'star': // the Star of Bethlehem
      return <svg {...p}><path d="M24 4l3 13 13 3-13 3-3 21-3-21-13-3 13-3z" fill="currentColor" fillOpacity=".25" /><path d="M14 10l4 6M34 10l-4 6M14 30l4-6M34 30l-4-6" /></svg>;
    case 'waves': // the Jordan
      return <svg {...p}><path d="M24 5v14M19 10l5-5 5 5" /><path d="M4 26c4-4 8-4 12 0s8 4 12 0 8-4 12 0 4 2 4 2M4 34c4-4 8-4 12 0s8 4 12 0 8-4 12 0 4 2 4 2M4 42c4-4 8-4 12 0s8 4 12 0 8-4 12 0 4 2 4 2" /></svg>;
    case 'palm':
      return <svg {...p}><path d="M14 44C20 30 26 18 38 6" /><path d="M21 31l-11-3M24 25l-12-5M28 19l-10-8M32 13l-5-8M21 31l7 8M24 25l11 4M28 19l12-1M32 13l10-5" /></svg>;
    case 'candle': // a Paschal candle
      return <svg {...p}><path d="M24 4c4 5 4 9 0 12-4-3-4-7 0-12z" fill="currentColor" fillOpacity=".35" /><rect x="18" y="19" width="12" height="25" rx="2" /><path d="M18 26h12M21 33h6M24 30v6" /></svg>;
    case 'rays': // the Ascension: light from above
      return <svg {...p}><circle cx="24" cy="14" r="6" fill="currentColor" fillOpacity=".25" /><path d="M24 2v4M24 22v4M12 14H8M40 14h-4M15.5 5.5l2.8 2.8M32.5 5.5l-2.8 2.8M15.5 22.5l2.8-2.8M32.5 22.5l-2.8-2.8" /><path d="M6 40c4-5 9-5 13-2 3-4 9-4 12 0 4-3 9-3 11 2z" /></svg>;
    case 'flame': // Pentecost: tongues of fire over a living branch
      return <svg {...p}><path d="M24 4c5 6 5 11 0 15-5-4-5-9 0-15zM12 12c3 4 3 7 0 9-3-2-3-5 0-9zM36 12c3 4 3 7 0 9-3-2-3-5 0-9z" fill="currentColor" fillOpacity=".3" /><path d="M8 40c10-10 22-10 32 0M16 35c0-4 3-6 6-6M30 34c1-4-1-6-4-7" /></svg>;
    case 'mountain': // Mount Tabor in divine light
      return <svg {...p}><circle cx="24" cy="12" r="5" fill="currentColor" fillOpacity=".3" /><path d="M24 2v3M14 7l2 2M34 7l-2 2M10 14h3M35 14h3" /><path d="M4 42l14-18 6 7 5-5 15 16z" /></svg>;
    case 'marian': // the star on the Theotokos's veil
      return <svg {...p}><path d="M24 6l3.5 10.5L38 14l-7 8 7 8-10.5-2.5L24 38l-3.5-10.5L10 30l7-8-7-8 10.5 2.5z" fill="currentColor" fillOpacity=".25" /><circle cx="24" cy="22" r="3" /></svg>;
    case 'cross': // a three-bar cross with leaves
      return <svg {...p}><path d="M24 4v40M18 10h12M13 17h22M19 30l10-3" /><path d="M24 44c-6-2-10-6-12-11M24 44c6-2 10-6 12-11M12 33c3 0 5 1 6 3M36 33c-3 0-5 1-6 3" /></svg>;
    default:
      return null;
  }
}

export default function SeasonBand({ id }: { id: string }) {
  const t = THEMES[id];
  const key = `${id}-${new Date().getFullYear()}`;
  const [hidden, setHidden] = useState(() => { try { return localStorage.getItem(HIDDEN) === key; } catch { return false; } });
  useEffect(() => { try { setHidden(localStorage.getItem(HIDDEN) === key); } catch { /* shown */ } }, [key]);
  if (!t || id === 'ordinary' || hidden) return null;
  const patron = (parish as any).about?.patron || {};
  const img = patron.icon && (icons as any)[patron.icon];
  const name = id === 'patronal' && patron.name ? `The feast of ${patron.name}` : t.name;
  const line = id === 'patronal' ? `Today ${parish.shortName} keeps the feast of its patron saint.` : t.line;
  const close = () => { try { localStorage.setItem(HIDDEN, key); } catch { /* this visit */ } setHidden(true); };
  return (
    <aside className={`season-band season-${id}`} aria-label="The Church season">
      {id === 'patronal' && img
        ? <img className="season-patron" src={`img/icons/${patron.icon}.webp`} alt="" width={40} height={Math.round(40 * img.h / img.w)} />
        : t.ornament && <Ornament kind={t.ornament} size={34} />}
      <p><strong>{name}</strong>{line && <><b className="season-dot"> · </b><span>{line}</span></>}</p>
      <button type="button" className="season-x" aria-label="Hide this until the next season" onClick={close}>✕</button>
    </aside>
  );
}

/** A large, faint ornament in the header. */
export function SeasonMark({ id }: { id: string }) {
  const t = THEMES[id];
  if (!t || !t.ornament || t.ornament === 'patron') return null;
  return <span className="season-mark"><Ornament kind={t.ornament} size={150} /></span>;
}
