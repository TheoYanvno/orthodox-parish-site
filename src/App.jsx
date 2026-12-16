import { useEffect, useState } from 'react';
import parish from './data/parish.json';
import Home from './pages/Home.jsx';
import Visit from './pages/Visit.jsx';
import Services from './pages/Services.jsx';
import WatchLive from './pages/WatchLive.jsx';
import About from './pages/About.jsx';
import ParishLife from './pages/ParishLife.jsx';
import Contact from './pages/Contact.jsx';
import Give from './pages/Give.jsx';
import Nearby from './pages/Nearby.jsx';
import Members from './pages/Members.jsx';
import Credits from './pages/Credits.jsx';
import Support from './pages/Support.jsx';
import Admin from './pages/Admin.jsx';
import { liveNow } from './lib/church.js';
import Leaf from './Leaf.jsx';
import Icon from './Icons.jsx';
import Resources from './pages/Resources.jsx';

export const TABS = [
  ['home', 'Home', Home],
  ['visit', 'Plan a Visit', Visit],
  ['services', 'Services', Services],
  ['live', 'Watch Live', WatchLive],
  ['about', 'About', About],
  ['life', 'Parish Life', ParishLife],
  ['contact', 'Contact', Contact],
];

const EXTRA = { give: Give, nearby: Nearby, members: Members, credits: Credits, support: Support, admin: Admin, resources: Resources };

export const ROUTES = ['home', 'visit', 'services', 'live', 'about', 'life', 'contact', 'give', 'nearby', 'members', 'credits', 'support', 'admin', 'resources'];

// The page to show: from the link's #/name, or from a pre-built page's folder (/visit/) when opened directly.
const routeFromHash = () => {
  const hash = window.location.hash.replace(/^#\/?/, '').split('?')[0];
  if (hash) return hash;
  const folder = window.location.pathname.replace(/\/(index\.html)?$/, '').split('/').pop();
  return ROUTES.includes(folder) ? folder : 'home';
};

export function Cross({ size = 40 }) {
  // A three-bar Orthodox cross.
  return (
    <svg className="cross" width={size * 0.62} height={size} viewBox="0 0 62 100" aria-hidden="true">
      <rect x="27" y="2" width="8" height="96" rx="2" />
      <rect x="18" y="14" width="26" height="7" rx="2" />
      <rect x="4" y="31" width="54" height="8" rx="2" />
      <rect x="15" y="68" width="32" height="7" rx="2" transform="rotate(22 31 71.5)" />
    </svg>
  );
}

export default function App({ initialRoute }) {
  // initialRoute is given when pages are pre-built as plain HTML (tools/prerender.mjs).
  const [route, setRoute] = useState(() => initialRoute || routeFromHash());
  const [menuOpen, setMenuOpen] = useState(false);
  const [, tick] = useState(0);

  useEffect(() => {
    const onHash = () => {
      setRoute(routeFromHash());
      setMenuOpen(false);
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onHash);
    const timer = setInterval(() => tick((n) => n + 1), 60000); // keeps "Live now" and the next service current
    return () => {
      window.removeEventListener('hashchange', onHash);
      clearInterval(timer);
    };
  }, []);

  const tab = TABS.find(([id]) => id === route);
  const off = (route === 'members' && !parish.features?.members) || (route === 'support' && !parish.features?.tickets);
  const Page = tab ? tab[2] : (!off && EXTRA[route]) || Home;
  const live = liveNow();

  useEffect(() => {
    const label = tab ? tab[1] : { give: 'Give', nearby: 'Nearby Parishes', members: 'Members', credits: 'Image credits', support: 'Support', admin: 'Parish office', resources: 'Resources' }[route];
    document.title = label && route !== 'home' ? `${label} · ${parish.name}` : parish.name;
  }, [route]);

  return (
    <>
      <div className="demo-bar">
        Demo site: a sample parish to show what each parish would get. Names, address and schedule are placeholders.
      </div>
      <header className="masthead">
        <a className="brand" href="#/">
          <Cross size={46} />
          <span>
            <span className="brand-name">{parish.name}</span>
            <span className="brand-sub">{parish.jurisdiction}</span>
          </span>
        </a>
        <div className="top-actions">
          {parish.languages.length > 1 && (
            <select className="lang" aria-label="Language" defaultValue={parish.languages[0]}>
              {parish.languages.map((l) => <option key={l}>{l}</option>)}
            </select>
          )}
          <a className="btn gold" href="#/give"><Icon name="heart" size={16} /> Give</a>
          <a className="btn outline" href="#/nearby"><Icon name="pin" size={16} /> Nearby Parishes</a>
          {parish.features?.members && <a className="btn outline" href="#/members"><Icon name="people" size={16} /> Members</a>}
        </div>
        <button className="menu-btn" type="button" aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>
          {menuOpen ? 'Close' : 'Menu'}
        </button>
      </header>
      <nav className={`nav ${menuOpen ? 'open' : ''}`} aria-label="Main">
        <ul className="tabs">
          {TABS.map(([id, label]) => (
            <li key={id}>
              <a href={`#/${id === 'home' ? '' : id}`} className={route === id ? 'active' : ''} aria-current={route === id ? 'page' : undefined}>
                {label}
                {id === 'live' && live && <span className="dot" aria-label="live now" />}
              </a>
            </li>
          ))}
        </ul>
        <div className="actions mobile-only">
          <a className="btn gold" href="#/give">Give</a>
          <a className="btn outline" href="#/nearby">Nearby Parishes</a>
          {parish.features?.members && <a className="btn outline" href="#/members">Members</a>}
        </div>
        <button type="button" className="search-btn" onClick={() => window.dispatchEvent(new Event('open-leaf'))} aria-label="Search, or ask Leaf">
          <Icon name="search" size={20} /> <span>Search</span>
        </button>
      </nav>
      <main id="main">
        <Page />
      </main>
      <footer className="footer">
        <div className="footer-cols">
          <div>
            <strong>{parish.name}</strong>
            <p>{parish.address.street}<br />{parish.address.city}, {parish.address.state} {parish.address.zip}</p>
            <p>{parish.phone} · {parish.email}</p>
          </div>
          <div>
            <strong>Visit</strong>
            <p><a href="#/visit">Plan a Visit</a><br /><a href="#/services">Service times</a><br /><a href="#/live">Watch Live</a><br /><a href="#/resources">Resources</a></p>
          </div>
          <div>
            <strong>Connect</strong>
            <p><a href="#/nearby">Nearby Parishes</a><br /><a href="#/contact">Contact</a><br />{parish.features?.tickets && <><a href="#/support">Report a problem or request an update</a><br /></>}<a href="#/admin">Parish office</a><br /><a href="#/credits">Image credits</a></p>
          </div>
        </div>
        <p className="made-by">Site made by Theo Yanvno</p>
      </footer>
      <Leaf />
    </>
  );
}
