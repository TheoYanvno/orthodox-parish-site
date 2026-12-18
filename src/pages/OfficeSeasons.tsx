import { useState } from 'react';
import Icon from '../Icons';
import { Ornament } from '../Season';
import { DEFAULT_PRIORITY, GROUPS, THEMES, parishDay, previewTheme, season, setPreview } from '../lib/seasons';
import { isClergy } from '../lib/permissions';

// Seasonal themes, in the Leaf section of the parish office. The website's colors follow the Church year on the
// parish's own calendar; the clergy can turn the seasonal themes off (back to oxblood, gold and ivory), turn off
// any single theme, and choose which kind of day wins when two fall together. Anyone in the office can preview a
// theme in their own browser. Changes take effect when they press Save changes.
const ORDER = ['nativityFast', 'nativity', 'theophany', 'preLent', 'greatLent', 'lazarusPalm', 'holyWeek', 'pascha', 'ascension', 'pentecost', 'apostlesFast', 'transfiguration', 'dormitionFast', 'theotokos', 'cross', 'patronal'];
const WHEN: Record<string, string> = {
  nativityFast: 'November 15 to December 24', nativity: 'December 25 to January 4', theophany: 'January 5 to 14',
  preLent: 'The Publican and the Pharisee to Forgiveness Sunday', greatLent: 'Clean Monday to the Friday before Lazarus Saturday',
  lazarusPalm: 'Lazarus Saturday and Palm Sunday', holyWeek: 'Holy Monday to Holy Saturday', pascha: 'Pascha to its leave-taking (39 days)',
  ascension: 'The Ascension to the Friday before Pentecost', pentecost: 'Pentecost to the Sunday of All Saints', apostlesFast: 'The Monday after All Saints to June 28',
  transfiguration: 'August 6 to 13', dormitionFast: 'August 1 to 14', theotokos: 'The Annunciation, the Dormition, the Nativity and the Entry of the Theotokos, each to its leave-taking',
  cross: 'September 14 to 21', patronal: 'The day of the parish\'s patron saint',
};

function Swatches({ id }: { id: string }) {
  const c = THEMES[id].colors;
  return <span className="swatches" aria-hidden="true">{[c.primary, c.gold, c.cream, c.accent].map((x, i) => <i key={i} style={{ background: x }} />)}</span>;
}

export default function OfficeSeasons({ s, set, me }: { s: any; set: (path: (string | number)[], value: any) => void; me: any }) {
  const cfg = { on: true, off: [] as string[], priority: DEFAULT_PRIORITY, ...(s.seasons || {}) };
  const may = isClergy(me);
  const put = (change: object) => set(['seasons'], { ...cfg, ...change });
  const [preview, setP] = useState(previewTheme());
  const show = (id: string | null) => { setPreview(id); setP(id); };
  const today = season(parishDay(new Date(), s.timeZone), s.calendar, s.about?.patron?.feast, cfg);
  const calendar = s.calendar === 'old' ? 'Julian' : 'Revised Julian';
  const move = (i: number, by: number) => {
    const list = [...cfg.priority];
    const [g] = list.splice(i, 1);
    list.splice(i + by, 0, g);
    put({ priority: list });
  };

  return (
    <div className="seasons-office">
      <section className="card">
        <h3><Icon name="calendar" size={18} /> Seasonal themes</h3>
        <label className="check-line">
          <input type="checkbox" checked={cfg.on !== false} disabled={!may} onChange={(e) => put({ on: e.target.checked })} />
          <span><strong>Change the website's colors with the Church year</strong>
            <span className="small">{cfg.on !== false ? `On, following the ${calendar} calendar. Today: ${THEMES[today].name}.` : 'Off. The website stays oxblood red, gold and ivory all year.'}</span></span>
        </label>
        {!may && <p className="small">Only the clergy can change these. You can still preview a theme below.</p>}
        <p className="small">These are website palettes, not prescribed liturgical colors. Turn off any that don't fit your parish's customs.</p>
      </section>

      <section className="card">
        <h3><Icon name="tasks" size={18} /> When two fall on the same day</h3>
        <p className="small">The first kind of day in this list wins. A theme you've turned off is skipped, and the next one that applies shows.</p>
        <ol className="priority-list">
          {cfg.priority.map((g: string, i: number) => (
            <li key={g}>
              <span>{GROUPS[g]}</span>
              <span className="priority-moves">
                <button type="button" className="btn outline-dark small-btn" disabled={!may || i === 0} onClick={() => move(i, -1)} aria-label={`Move ${GROUPS[g]} up`}>↑</button>
                <button type="button" className="btn outline-dark small-btn" disabled={!may || i === cfg.priority.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${GROUPS[g]} down`}>↓</button>
              </span>
            </li>
          ))}
        </ol>
        {may && JSON.stringify(cfg.priority) !== JSON.stringify(DEFAULT_PRIORITY) && <button type="button" className="linklike" onClick={() => put({ priority: DEFAULT_PRIORITY })}>Back to the recommended order</button>}
      </section>

      <section className="card">
        <h3><Icon name="star" size={18} /> The themes</h3>
        {preview && <p className="notice" role="status">Previewing <strong>{THEMES[preview].name}</strong> in this browser only. <button type="button" className="linklike" onClick={() => show(null)}>Stop previewing</button></p>}
        <ul className="theme-list">
          <li className={today === 'ordinary' ? 'today' : ''}>
            <Swatches id="ordinary" />
            <div><strong>Ordinary time</strong><span className="small">The rest of the year, and whenever the themes are off.</span></div>
            <button type="button" className="btn outline-dark small-btn" onClick={() => show(preview === 'ordinary' ? null : 'ordinary')}>{preview === 'ordinary' ? 'Stop' : 'Preview'}</button>
          </li>
          {ORDER.map((id) => {
            const on = !cfg.off.includes(id);
            return (
              <li key={id} className={`${today === id ? 'today' : ''} ${on ? '' : 'off'}`}>
                <Swatches id={id} />
                <div>
                  <strong>{THEMES[id].ornament && THEMES[id].ornament !== 'patron' && <Ornament kind={THEMES[id].ornament} size={20} />} {THEMES[id].name}{today === id && <em> · today</em>}</strong>
                  <span className="small">{WHEN[id]}{THEMES[id].calm ? '. Plain, with less movement.' : ''}</span>
                </div>
                <span className="theme-actions">
                  <button type="button" className="btn outline-dark small-btn" onClick={() => show(preview === id ? null : id)}>{preview === id ? 'Stop' : 'Preview'}</button>
                  <label className="check"><input type="checkbox" checked={on} disabled={!may || cfg.on === false} onChange={(e) => put({ off: e.target.checked ? cfg.off.filter((x: string) => x !== id) : [...cfg.off, id] })} /> Use</label>
                </span>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
