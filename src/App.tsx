import { useEffect, useState } from 'react';
import parish from './data/parish.json';
import Home from './pages/Home';
import Visit from './pages/Visit';
import Services from './pages/Services';
import WatchLive from './pages/WatchLive';
import About from './pages/About';
import ParishLife from './pages/ParishLife';
import Contact from './pages/Contact';
import Give from './pages/Give';
import Nearby from './pages/Nearby';
import Members, { accountTabs, useSignedIn } from './pages/Members';
import Credits from './pages/Credits';
import Admin from './pages/Admin';
import { liveNow } from './lib/church';
import { loadInbox, onInboxChange } from './lib/inbox';
import { canOpen, hasOffice, isSafeguardingPerson } from './lib/permissions';
import { noticeShowing } from './lib/notice';
import Leaf from './Leaf';
import SeasonBand, { SeasonMark, useSeason } from './Season';
import Icon from './Icons';
import Resources from './pages/Resources';
import MusicPlayer from './MusicPlayer';
import { LANGUAGES, browserLanguage, findLanguage, label, saveLanguage, savedLanguage, translateLink } from './lib/language';

export const TABS: [id: string, label: string, page: (props?: any) => any][] = [
  ['home', 'Home', Home],
  ['visit', 'Plan a Visit', Visit],
  ['services', 'Services', Services],
  ['live', 'Watch Live', WatchLive],
  ['about', 'About', About],
  ['life', 'Parish Life', ParishLife],
  ['contact', 'Contact', Contact],
];

const ChatPage = () => <Members view="chat" />;
const EXTRA = { give: Give, nearby: Nearby, account: Members, chat: ChatPage, credits: Credits, admin: Admin, resources: Resources };

export const ROUTES = ['home', 'visit', 'services', 'live', 'about', 'life', 'contact', 'give', 'nearby', 'account', 'chat', 'credits', 'admin', 'resources'];

// The page to show: from the link's #/name, or from a pre-built page's folder (/visit/) when opened directly.
const routeFromHash = () => {
  const hash = window.location.hash.replace(/^#\/?/, '').split('?')[0];
  // #/account/profile opens the Account page on a tab; old #/members links open the Account page.
  // The chat is its own page: old #/account/chat and #/account/seedlings links open it.
  if (hash) {
    const [page, sub] = hash.split('/');
    if (page === 'account' && (sub === 'chat' || sub === 'seedlings')) return 'chat';
    return page === 'members' ? 'account' : page;
  }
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

export default function App({ initialRoute }: { initialRoute?: string }) {
  // initialRoute is given when pages are pre-built as plain HTML (tools/prerender.mjs).
  const [route, setRoute] = useState(() => initialRoute || routeFromHash());
  const me = useSignedIn(); // the Parish office tab appears when a member of the clergy is signed in
  // The real site: when the parish server says no (for example a change that isn't the person's to make), say so.
  const [serverError, setServerError] = useState('');
  useEffect(() => {
    const show = (e: Event) => { setServerError((e as CustomEvent).detail); setTimeout(() => setServerError(''), 8000); };
    window.addEventListener('parish-error', show);
    return () => window.removeEventListener('parish-error', show);
  }, []);
  const [menuOpen, setMenuOpen] = useState(false);
  // Text size for easier reading: normal, larger, largest. Kept on this device.
  const SIZES = ['90%', '100%', '120%'];
  const [size, setSize] = useState(() => { try { const v = localStorage.getItem('parish-demo-text-size'); return v === null ? 1 : Number(v); } catch { return 1; } });
  useEffect(() => {
    document.documentElement.style.fontSize = SIZES[size] || '100%';
    try { localStorage.setItem('parish-demo-text-size', String(size)); } catch { /* this visit only */ }
  }, [size]);
  // An urgent notice from the parish office (a cancelled service, the weather) shows on every page until its date.
  const [, redraw] = useState(0);
  useEffect(() => { const again = () => redraw((n) => n + 1); window.addEventListener('settings-change', again); return () => window.removeEventListener('settings-change', again); }, []);
  const notice = (parish as any).notice;
  const season = useSeason(); // the colors and the season band follow the Church year
  const showNotice = noticeShowing(notice);
  const [leafHidden, setLeafHidden] = useState(false); // a visitor hid Leaf; the footer offers him back
  useEffect(() => {
    const seen = (e: Event) => setLeafHidden(Boolean((e as CustomEvent).detail));
    window.addEventListener('leaf-visibility', seen);
    return () => window.removeEventListener('leaf-visibility', seen);
  }, []);
  // For the clergy: a bell with how many new things are in the parish office inbox.
  const [inboxNew, setInboxNew] = useState(0);
  useEffect(() => {
    const count = () => setInboxNew(loadInbox().filter((i) => !i.done && i.kind !== 'concern').length);
    count();
    return onInboxChange(count);
  }, []);
  // A first visit opens in the browser's language when the site offers it; after that, the visitor's own choice.
  const [lang, setLang] = useState(() => (initialRoute ? 'en' : savedLanguage() || browserLanguage()));
  const language = findLanguage(lang);
  const t = (key: string, english: string) => label(lang, key, english);
  const chooseLanguage = (code: string) => {
    setLang(code);
    saveLanguage(code);
  };
  const [, tick] = useState(0);

  useEffect(() => {
    const onHash = () => {
      setRoute(routeFromHash());
      setMenuOpen(false);
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onHash);
    // Leaf can change the language when someone asks ("Switch to Greek").
    const onLanguage = (e: Event) => {
      const code = (e as CustomEvent<string>).detail;
      setLang(code);
      saveLanguage(code);
    };
    window.addEventListener('set-language', onLanguage);
    const timer = setInterval(() => tick((n) => n + 1), 60000); // keeps "Live now" and the next service current
    return () => {
      window.removeEventListener('hashchange', onHash);
      window.removeEventListener('set-language', onLanguage);
      clearInterval(timer);
    };
  }, []);

  const tab = TABS.find(([id]) => id === route);
  const off = (route === 'account' && !parish.features?.members);
  const Page = tab ? tab[2] : (!off && EXTRA[route]) || Home;
  const live = liveNow();

  useEffect(() => {
    const label = tab ? tab[1] : { give: 'Give', nearby: 'Nearby Parishes', account: 'Account', chat: 'Chat', credits: 'Image credits', admin: 'Parish office', resources: 'Resources' }[route];
    document.title = label && route !== 'home' ? `${label} · ${parish.name}` : parish.name;
  }, [route]);

  return (
    <>
      {__DEMO__ && <div className="demo-bar">
        Demo site: a sample parish to show what each parish would get. Names, address and schedule are placeholders.
      </div>}
      <header className="masthead">
        <SeasonMark id={season} />
        <a className="brand" href="#/">
          <Cross size={46} />
          <span>
            <span className="brand-name">{parish.name}</span>
            <span className="brand-sub">{parish.jurisdiction}</span>
          </span>
        </a>
        <div className="top-actions">
          <div className="text-size" role="group" aria-label="Text size">
            {['A−', 'A', 'A+'].map((label, i) => (
              <button key={label} type="button" className={size === i ? 'on' : ''} aria-pressed={size === i} onClick={() => setSize(i)}
                aria-label={['Smaller text', 'Normal text', 'Larger text'][i]}>{label}</button>
            ))}
          </div>
          <label className="lang">
            <Icon name="globe" size={16} />
            <select aria-label="Language" value={lang} onChange={(e) => chooseLanguage(e.target.value)}>
              {LANGUAGES.map((l) => <option key={l.code} value={l.code} lang={l.code}>{l.native === l.name ? l.name : `${l.native} (${l.name})`}</option>)}
            </select>
          </label>
          <a className="btn gold" href="#/give" lang={lang}><Icon name="heart" size={16} /> {t('give', 'Give')}</a>
          <a className="btn outline" href="#/nearby" lang={lang}><Icon name="pin" size={16} /> {t('nearby', 'Nearby Parishes')}</a>
          {canOpen(me, 'inbox') && (
            <a className="bell" href="#/admin/inbox" aria-label={`Parish office inbox: ${inboxNew} new`}>
              <Icon name="bell" size={22} />{inboxNew > 0 && <b>{inboxNew}</b>}
            </a>
          )}
          {parish.features?.members && (me
            ? <a className="btn outline user-chip" href="#/account/profile"><img src={`img/avatars/${me.avatar || 'tree-1'}.webp`} alt="" width={26} height={26} /> {me.name.split(' ').slice(0, 2).join(' ')}</a>
            : <a className="btn outline" href="#/account" lang={lang}><Icon name="people" size={16} /> {t('account', 'Account')}</a>)}
        </div>
        <button className="menu-btn" type="button" aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>
          {menuOpen ? 'Close' : 'Menu'}
        </button>
      </header>
      {lang !== 'en' && (
        <div className="lang-bar" lang={lang} dir={language.dir || 'ltr'}>
          <span>{language.native}</span>
          <a href={translateLink(lang, window.location.href)} target="_blank" rel="noopener">
            Google Translate: {language.native} ↗
          </a>
          <button type="button" onClick={() => chooseLanguage('en')}>English</button>
        </div>
      )}
      <nav className={`nav ${menuOpen ? 'open' : ''}`} aria-label="Main" lang={lang} dir={language.dir || 'ltr'}>
        <ul className="tabs">
          {[...TABS,
            // Chat: only once someone is signed in and has a room (a visitor from another parish doesn't).
            ...(me && accountTabs(me, []).some((x) => x === 'chat' || x === 'seedlings') ? [['chat', 'Chat'] as [string, string]] : []),
            ...(hasOffice(me) || isSafeguardingPerson(me, (parish as any).safeguarding) ? [['admin', 'Parish office'] as [string, string]] : [])].map(([id, label]) => (
            <li key={id}>
              <a href={`#/${id === 'home' ? '' : id}`} className={route === id ? 'active' : ''} aria-current={route === id ? 'page' : undefined}>
                {t(id, label)}
                {id === 'live' && live && <span className="dot" aria-label="live now" />}
              </a>
            </li>
          ))}
        </ul>
        <div className="actions mobile-only">
          <a className="btn gold" href="#/give">{t('give', 'Give')}</a>
          <a className="btn outline" href="#/nearby">{t('nearby', 'Nearby Parishes')}</a>
          {parish.features?.members && <a className="btn outline" href="#/account">{t('account', 'Account')}</a>}
        </div>
        <button type="button" className="search-btn" onClick={() => window.dispatchEvent(new Event('open-leaf'))} aria-label="Search, or ask Leaf">
          <Icon name="search" size={20} /> <span>{t('search', 'Search')}</span>
        </button>
      </nav>
      {showNotice && (
        <div className="urgent-notice" role="alert">
          <span className="urgent-mark" aria-hidden="true">!</span>
          <strong>Important notice</strong>
          <span className="urgent-text">{notice.text}</span>
          <a href="#/contact">Questions? Contact us →</a>
        </div>
      )}
      <SeasonBand id={season} />
      {serverError && <p className="notice warn server-error" role="alert">{serverError}</p>}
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
            <p><a href="#/nearby">Nearby Parishes</a><br /><a href="#/contact">Contact</a><br />{hasOffice(me) && <><a href="#/admin">Parish office</a><br /></>}<a href="#/credits">Image credits</a><br /><button type="button" className="linklike footer-link" onClick={() => window.print()}>Print this page</button>{leafHidden && (parish as any).leaf?.on !== false && <><br /><button type="button" className="linklike footer-link" onClick={() => window.dispatchEvent(new Event('show-leaf'))}>Show Leaf</button></>}</p>
          </div>
        </div>
        <p className="made-by">Site made by Theo Yanvno</p>
      </footer>
      <Leaf />
      <MusicPlayer />
    </>
  );
}
