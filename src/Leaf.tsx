import { Fragment, useEffect, useRef, useState } from 'react';
import { askLeaf, suggestions } from './lib/leaf';
import parish from './data/parish.json';
import TourGuide, { type Stop } from './TourGuide';
import { classify, scriptureAnswer } from './lib/scripture';
import { checkMessage } from './lib/moderation';
import { clergyBriefing } from './lib/briefing';
import { loadInbox } from './lib/inbox';
import { onSessionChange, sessionId } from './lib/session';
import { SAMPLE, loadAccounts } from './pages/Members';
import { detectLanguage, findLanguage, languageRequest, savedLanguage } from './lib/language';
import { translateAnswer, translateText } from './lib/translate';
import { siteMaker, ticketIntent } from './lib/tickets';
import { fileTicket } from './lib/ticketStore';

export function LeafIcon({ size = 22 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="leaf-icon">
      <path d="M20 3C11 3 4 8 4 15c0 2 .6 3.6 1.5 4.8L3 22l1.4 1.4 2.6-2.6C8.3 21.6 9.8 22 11.5 22 18 22 21 14 20 3Z" fill="currentColor" />
      <path d="M6 19c3-4 6-7 11-11" stroke="#fffdf7" strokeWidth="1.4" fill="none" strokeLinecap="round" />
    </svg>
  );
}

// Leaf's picture: a friendly green-eyed robot in a red and gold monk's hood and robe, with a gold Orthodox cross.
export function LeafAvatar({ size = 36 }) {
  return <img className="leaf-avatar" src="img/leaf-avatar.svg" alt="" width={size} height={size} />;
}

// Turns Leaf's short answers (bold, links and "- " lists) into React elements, without raw HTML.
export function LeafText({ text }) {
  const inline = (line, key) => line.split(/(\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\([^)]+\))/g).map((part, i) => {
    const link = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (link) {
      const external = /^https?:/.test(link[2]);
      return <a key={`${key}-${i}`} href={link[2]} {...(external ? { target: '_blank', rel: 'noopener' } : {})}>{link[1]}</a>;
    }
    if (/^\*\*.+\*\*$/.test(part)) return <strong key={`${key}-${i}`}>{part.slice(2, -2)}</strong>;
    if (/^\*.+\*$/.test(part)) return <em key={`${key}-${i}`}>{part.slice(1, -1)}</em>;
    return <Fragment key={`${key}-${i}`}>{part}</Fragment>;
  });
  return text.split('\n\n').map((para, p) => {
    // A paragraph may start with ordinary lines and end with a "- " list.
    const lines = para.split('\n');
    const first = lines.findIndex((l) => l.startsWith('- '));
    const head = first === -1 ? lines : lines.slice(0, first);
    const items = first === -1 ? [] : lines.slice(first);
    return (
      <Fragment key={p}>
        {head.length > 0 && <p>{head.map((l, i) => <Fragment key={i}>{i > 0 && <br />}{inline(l, `${p}-${i}`)}</Fragment>)}</p>}
        {items.length > 0 && <ul>{items.map((l, i) => <li key={i}>{inline(l.replace(/^- /, ''), `${p}-l${i}`)}</li>)}</ul>}
      </Fragment>
    );
  });
}

// The walkthrough Leaf offers on a first visit (or when someone asks for a tour): Leaf walks to each part of
// the site and explains it in a thought bubble (src/TourGuide.tsx).
const TOUR: Stop[] = [
  ['', ['.nav .tabs', '.menu-btn', '.nav'], "Hello! I'm **Leaf**. Let me show you around. This **menu** takes you to every part of the parish website."],
  ['', ['.card.next', '.hero'], "Here is the **next service**, with directions to the church and the full schedule."],
  ['', ['.card.today', '.hero-side'], "**Today** shows the fast or feast, and a link to the day's Scripture readings."],
  ['visit', ['.expect', 'main .card'], "**Plan a Visit** is for your first time: when to arrive, what to wear, and what happens in the service."],
  ['services', ['.page-tabs', 'main .card'], "**Services** has the weekly schedule, the feast calendar and fasting seasons, confession and the sacraments. Use these tabs."],
  ['live', ['.video', 'main .card'], "**Watch Live** plays the parish's livestream whenever a service is on, with recent services below."],
  ['life', ['.ministries', '.tiles', 'main .card'], "**Parish Life** shows the ministries, ways to serve, the bulletin and recommended reading."],
  ['contact', ['.contact-list', 'main .card'], "**Contact** has the address, phone, office hours and a map, plus a private prayer request form for the clergy."],
  ['nearby', ['.nearby', 'main .card'], "**Nearby Parishes** links to the other Orthodox parishes in the network."],
  ['account', ['.account-tabs', 'main .card'], "**Account** is where you sign in or create an account. Members get the parish network chat and Profile settings; parents can add a Seedlings account for their teens."],
  ['', ['.lang'], "Pick your **language** here, or just write to me in your language and I'll switch the page for you."],
  ['', ['.leaf-btn'], "That's the tour! Tap **Ask Leaf** any time to ask about the parish or about Scripture. Welcome!"],
];
const tourSteps = () => TOUR.filter(([r]) => r !== 'account' || parish.features?.members);
const VISITED = 'parish-demo-visited';
const firstVisit = () => {
  try {
    if (localStorage.getItem(VISITED)) return false;
    localStorage.setItem(VISITED, '1');
    return true;
  } catch {
    return false;
  }
};

export default function Leaf() {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<number | null>(null); // where we are in the tour, or null
  const [msgs, setMsgs] = useState<any[]>([{ from: 'leaf', text: "Hello, I'm Leaf, the parish helper. Ask me anything about the parish or about Scripture, or type /help.", kind: 'answer' }]);
  const [draft, setDraft] = useState('');
  const end = useRef(null);

  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [msgs, open]);
  // When a member of the clergy signs in, Leaf opens with a briefing: what has come in and what's coming up.
  useEffect(() => onSessionChange(() => {
    const id = sessionId();
    const me = id && [...SAMPLE, ...loadAccounts()].find((p) => p.id === id);
    if (!me || me.role !== 'clergy') return;
    const waiting = loadAccounts().filter((a) => !a.approved && !a.parentId && !a.deactivated && a.home === me.home).length;
    setMsgs((m) => [...m, { from: 'leaf', kind: 'answer', text: clergyBriefing(me.name, loadInbox(), waiting) }]);
    setOpen(true);
  }), []);

  // A first visit: Leaf says hello and offers the tour.
  useEffect(() => {
    if (!firstVisit()) return;
    const t = setTimeout(() => {
      setMsgs((m) => [...m, { from: 'leaf', kind: 'answer', text: "Welcome! It looks like this is your first visit. Would you like a quick tour of the site? It takes about a minute.", actions: ['tour', 'no'] }]);
      setOpen(true);
    }, 1200);
    return () => clearTimeout(t);
  }, []);

  // While touring, the chat panel steps aside so Leaf can walk around the page.
  const go = (i: number) => {
    setOpen(false);
    setStep(i);
  };
  const endTour = () => {
    setStep(null);
    setMsgs((m) => [...m, { from: 'leaf', kind: 'answer', text: 'Thanks for taking the tour! Say "give me a tour" any time to see it again.' }]);
  };
  const act = (a: string) => {
    if (a === 'tour') go(0);
    else if (a === 'no') setMsgs((m) => [...m, { from: 'leaf', kind: 'answer', text: 'No problem! Ask me anything, or say "give me a tour" any time.' }]);
  };
  const touring = useRef(false);
  touring.current = step !== null;

  useEffect(() => {
    const close = () => { if (!touring.current) setOpen(false); };
    const show = () => setOpen(true); // the Search button in the menu opens Leaf
    window.addEventListener('hashchange', close);
    window.addEventListener('open-leaf', show);
    return () => { window.removeEventListener('hashchange', close); window.removeEventListener('open-leaf', show); };
  }, []);

  // A problem report or update request Leaf is taking down: what kind, and what has been said so far.
  const ticket = useRef<{ type: 'problem' | 'update'; step: 'details' | 'email'; details?: string } | null>(null);
  const signedIn = () => { const id = sessionId(); return id ? [...SAMPLE, ...loadAccounts()].find((p) => p.id === id) : null; };
  const page = () => window.location.hash.replace(/^#\/?/, '').split(/[/?]/)[0] || 'home';
  // The language Leaf answers this message in (null: English).
  const speak = useRef<string | null>(null);
  const reply = async (text: string, extra: any = {}) => {
    const lang = speak.current;
    const out = lang ? (await translateAnswer(text, 'en', lang)) ?? text : text;
    setMsgs((m) => [...m, { from: 'leaf', kind: 'answer', ...extra, text: out, ...(lang ? { lang } : {}) }]);
  };

  // Returns true when Leaf handled the message as part of filing a ticket. `text` is what they wrote and `en`
  // the same in English (Leaf understands English; a ticket keeps both).
  const takeTicket = (text: string, en: string): boolean => {
    const t = ticket.current;
    const details = en !== text ? `${text}\n(In English: ${en})` : text;
    if (t) {
      if (/^(cancel|never ?mind|stop|no thanks?|forget it)\.?$/i.test(en)) { ticket.current = null; reply("All right, I won't send anything."); return true; }
      const me = signedIn();
      if (t.step === 'details') {
        if (text.length < 10) { reply('Could you tell me a little more? Which page, and what happened or what should change?'); return true; }
        if (me) { ticket.current = null; reply(fileTicket(t.type, details, me, page())); return true; }
        ticket.current = { ...t, step: 'email', details };
        reply('Thank you. What email address can we reply to? Or say "skip".');
        return true;
      }
      const email = text.includes('@') ? text : '';
      if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { reply('That doesn\'t look like an email address. Try again, or say "skip".'); return true; }
      ticket.current = null;
      reply(fileTicket(t.type, t.details, { email }, page()));
      return true;
    }
    const type = parish.features?.tickets ? ticketIntent(en) : null;
    if (!type) return false;
    const me = signedIn();
    // "The livestream isn't working" already says what's wrong; "I'd like to report a problem" doesn't yet.
    const justAsking = en.length < 30 || (en.length < 60 && /^(hi|hello|hey|leaf)?[,! ]*(i('d| would) like|i want|i need|can i|could i|may i|how (do|can) i|i'?m here)\b/i.test(en));
    if (!justAsking) { reply(fileTicket(type, details, me || {}, page())); return true; }
    ticket.current = { type, step: 'details' };
    const home = me?.home || parish.shortName;
    reply(type === 'update'
      ? (me?.role === 'clergy'
        ? `Of course. What would you like updated on the website? I'll send it straight to ${siteMaker}, who looks after the site.`
        : `Of course. What would you like updated on the website? I'll send it to the clergy of ${home} to approve, and then on to ${siteMaker}, who looks after the site.`)
      : `I'm sorry about that. What's wrong? Tell me which page and what happened, and I'll send it to ${siteMaker}, who looks after the website. (If it's about someone's safety, please contact the safeguarding team instead: ${parish.safeguarding.email}.)`);
    return true;
  };

  const ask = async (q) => {
    const text = q.trim();
    if (!text) return;
    setDraft('');
    // Written in another language? Leaf reads it in English with the browser's own translator, switches the
    // page to that language and answers in it. With no translator, Leaf answers in English (see askLeaf).
    const current = savedLanguage() || 'en';
    const command = text.startsWith('/') || Boolean(languageRequest(text));
    const detected = command ? null : detectLanguage(text);
    const lang = command ? 'en' : detected || current; // a short message is taken to be in the page's language
    let en = text;
    speak.current = null;
    if (lang !== 'en') {
      const t = await translateText(text, lang, 'en');
      if (t) { en = t; speak.current = lang; }
    }
    // Checked as written and in English, so a curse or a cry for help in any language is caught.
    if (!checkMessage(text).allowed || !checkMessage(en).allowed) {
      ticket.current = null;
      const r = askLeaf(checkMessage(text).allowed ? en : text, new Date(), current);
      reply(r.text, { kind: r.kind }); // the message itself is not shown back; Leaf's note explains why
      return;
    }
    setMsgs((m) => [...m, { from: 'you', text }]);
    if (speak.current && detected && detected !== current) {
      window.dispatchEvent(new CustomEvent('set-language', { detail: detected }));
      const l = findLanguage(detected);
      await reply(`I switched the website to ${l.name}, and I'll answer you in ${l.name}. The **Google Translate** link at the top shows the whole page in ${l.name}.`);
    }
    if (takeTicket(text, en)) return;
    if (/\b(tour|walk ?through|show me around|how does this site work|how do i use this site)\b/i.test(en)) {
      go(0);
      return;
    }
    // Music only when asked: "play some music", "play chant", "/music"; "stop the music" turns it off.
    if (/^\/music\b|\b(play|put on|start|hear|listen to)\b.*\b(music|chant|chants|hymns?|songs?|singing|choir)\b/i.test(en) && !/\b(stop|pause|turn off|off)\b/i.test(en)) {
      const name = parish.music?.name;
      window.dispatchEvent(new Event('play-music'));
      reply(name ? `🎶 Playing Orthodox chant from the **${name}**. The player is in the corner; press **Stop**, or tell me "stop the music", any time.` : 'This parish has not chosen any music yet.');
      return;
    }
    if (/\b(stop|pause|turn off|end)\b.*\b(music|chant|hymns?|songs?|singing)\b|^\/music stop$/i.test(en)) {
      window.dispatchEvent(new Event('stop-music'));
      reply('The music is off.');
      return;
    }
    // Questions about Scripture: answered from AbrahamsTree and the World English Bible. Scripture itself is
    // never machine-translated: Leaf says so in the person's language and gives the passage in English.
    if (classify(en)) {
      const answer = await scriptureAnswer(en).catch(() => "I couldn't open the Bible just now. Please try again in a moment.");
      if (speak.current) await reply("Here is the answer in English, from the World English Bible. I don't translate Scripture by machine; please ask the priest for a translation the Church uses in your language.");
      setMsgs((m) => [...m, { from: 'leaf', kind: 'answer', text: answer }]);
      return;
    }
    const r = askLeaf(en, new Date(), speak.current ? lang : current);
    if (r.language) window.dispatchEvent(new CustomEvent('set-language', { detail: r.language }));
    const { text: answer, ...rest } = r;
    reply(answer, rest);
  };

  return (
    <>
      {open && (
        <section className="leaf-panel" aria-label="Ask Leaf">
          <header>
            <LeafAvatar size={40} />
            <div><strong>Leaf</strong><span>The parish helper</span></div>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close">✕</button>
          </header>
          <div className="leaf-msgs" aria-live="polite">
            {msgs.map((m, i) => (
              <div key={i} className={`leaf-msg ${m.from} ${m.kind || ''}`} lang={m.lang}>
                {m.from === 'leaf' && i === 0 && <LeafAvatar size={56} />}
                {m.from === 'leaf' ? <LeafText text={m.text} /> : <p>{m.text}</p>}
                {m.actions?.length > 0 && i === msgs.length - 1 && (
                  <div className="leaf-actions">
                    {m.actions.map((a) => <button key={a} type="button" className={a === 'tour' || a === 'next' ? 'btn gold small-btn' : 'btn outline-dark small-btn'} onClick={() => act(a)}>{{ tour: 'Take the tour', no: 'No thanks' }[a]}</button>)}
                  </div>
                )}
              </div>
            ))}
            <div ref={end} />
          </div>
          <div className="leaf-chips">
            {suggestions.map((s) => <button key={s} type="button" onClick={() => ask(s)}>{s}</button>)}
          </div>
          <form onSubmit={(e) => { e.preventDefault(); ask(draft); }}>
            <label className="sr-only" htmlFor="leaf-q">Ask Leaf</label>
            <input id="leaf-q" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Ask me…" autoComplete="off" />
            <button className="btn gold" type="submit">Ask</button>
          </form>
          <p className="leaf-note">Leaf answers from the parish's own information, and about Scripture from Abraham's Tree and the World English Bible. For spiritual questions, please talk with the priest.</p>
        </section>
      )}
      {step !== null && <TourGuide stops={tourSteps()} at={step} onNext={() => setStep(step + 1)} onBack={() => setStep(step - 1)} onEnd={endTour} />}
      {!open && (
        <button type="button" className="leaf-btn" onClick={() => setOpen(true)}>
          <LeafAvatar size={30} /> Ask Leaf
        </button>
      )}
    </>
  );
}
