import { Fragment, useEffect, useId, useRef, useState } from 'react';
import { askLeaf, moodOf, suggestions } from './lib/leaf';
import { recordMissed } from './lib/missed';
import parish from './data/parish.json';
import TourGuide, { type Stop } from './TourGuide';
import { classify, scriptureAnswer } from './lib/scripture';
import { checkMessage } from './lib/moderation';
import { briefingStops, clergyBriefing } from './lib/briefing';
import { loadInbox } from './lib/inbox';
import { onSessionChange, sessionId } from './lib/session';
import { SAMPLE, loadAccounts, findPerson } from './pages/Members';
import { detectLanguage, findLanguage, languageRequest, savedLanguage } from './lib/language';
import { translateAnswer, translateText } from './lib/translate';
import { ticketIntent } from './lib/tickets';
import ReportGuide from './ReportGuide';
import { canOpen, isTop, officeHome } from './lib/permissions';
import { noticeShowing } from './lib/notice';
import { AddToCalendar } from './AddToCalendar';
import { fullAddress, nextService } from './lib/church';

export function LeafIcon({ size = 22 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="leaf-icon">
      <path d="M20 3C11 3 4 8 4 15c0 2 .6 3.6 1.5 4.8L3 22l1.4 1.4 2.6-2.6C8.3 21.6 9.8 22 11.5 22 18 22 21 14 20 3Z" fill="currentColor" />
      <path d="M6 19c3-4 6-7 11-11" stroke="#fffdf7" strokeWidth="1.4" fill="none" strokeLinecap="round" />
    </svg>
  );
}

// Leaf's eyes for each mood, drawn on his visor (the character sheet's expressions).
const EYES: Record<string, any> = {
  happy: <><path d="M38.5 45 Q42 39.5 45.5 45" /><path d="M54.5 45 Q58 39.5 61.5 45" /></>,
  joyful: <><path d="M38 46 Q42 38.5 46 46" /><path d="M54 46 Q58 38.5 62 46" /><path d="M45 50 Q50 53 55 50" strokeWidth="1.8" /></>,
  thinking: <><path d="M38.5 44.5 L45.5 43" /><path d="M54.5 43 L61.5 44.5" /></>,
  concerned: <><path d="M38.5 41.5 L45 39.3" strokeWidth="1.8" /><path d="M61.5 41.5 L55 39.3" strokeWidth="1.8" /><circle cx="42" cy="46" r="2.2" fill="currentColor" stroke="none" /><circle cx="58" cy="46" r="2.2" fill="currentColor" stroke="none" /></>,
  peaceful: <><path d="M38.5 43 Q42 47 45.5 43" /><path d="M54.5 43 Q58 47 61.5 43" /></>,
  excited: <><path d="M39 41 L45 44.5 L39 48" /><path d="M61 41 L55 44.5 L61 48" /></>,
  curious: <><circle cx="42" cy="45" r="2.6" fill="currentColor" stroke="none" /><path d="M55.5 41.5 Q55.5 38.5 58.5 38.5 Q61.5 38.5 61.5 41.3 Q61.5 43.4 58.5 44.4 L58.5 46.3" strokeWidth="2.2" /><circle cx="58.5" cy="49.6" r="1.3" fill="currentColor" stroke="none" /></>,
  supportive: <><path d="M42 48.5 L38.6 45 Q37.3 43.2 38.9 41.8 Q40.6 40.6 42 42.4 Q43.4 40.6 45.1 41.8 Q46.7 43.2 45.4 45 Z" fill="currentColor" stroke="none" /><path d="M58 48.5 L54.6 45 Q53.3 43.2 54.9 41.8 Q56.6 40.6 58 42.4 Q59.4 40.6 61.1 41.8 Q62.7 43.2 61.4 45 Z" fill="currentColor" stroke="none" /></>,
  gentle: <><path d="M39 45 Q42 41.5 45 45" strokeWidth="2.2" /><path d="M55 45 Q58 41.5 61 45" strokeWidth="2.2" /></>,
  resting: <><path d="M38.5 44.5 Q42 46.5 45.5 44.5" strokeWidth="2.2" /><path d="M54.5 44.5 Q58 46.5 61.5 44.5" strokeWidth="2.2" /></>,
};
const MOOD_NAMES = { happy: 'welcoming', joyful: 'joyful', thinking: 'thinking', concerned: 'concerned', peaceful: 'peaceful', excited: 'excited', curious: 'curious', supportive: 'encouraging', gentle: 'gentle', resting: 'resting' };

// Leaf's picture: a friendly green-eyed robot in a red and gold monk's hood and robe, with a gold Orthodox cross
// and a leaf on his forehead. His eyes change with the conversation (`mood`), as on his character sheet.
export function LeafAvatar({ size = 36, mood = 'happy' }: { size?: number; mood?: string }) {
  const id = useId().replace(/:/g, '');
  const eyes = EYES[mood] || EYES.happy;
  return (
    <svg className={`leaf-avatar mood-${mood}`} width={size} height={size} viewBox="0 0 100 100" role="img" aria-label={`Leaf, ${MOOD_NAMES[mood] || 'welcoming'}`}>
      <defs>
        <linearGradient id={`r${id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#8e1b2c" /><stop offset="1" stopColor="#58151c" /></linearGradient>
        <linearGradient id={`g${id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f6dc8e" /><stop offset="1" stopColor="#c9a34e" /></linearGradient>
        <linearGradient id={`f${id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor="#dcd6ca" /></linearGradient>
      </defs>
      <circle cx="50" cy="50" r="49" fill="#f3ead6" />
      <path d="M8 100 C10 78 24 68 50 66 C76 68 90 78 92 100 Z" fill={`url(#r${id})`} />
      <path d="M14 100 C16 82 28 72 50 70 C72 72 84 82 86 100" fill="none" stroke={`url(#g${id})`} strokeWidth="1.4" opacity=".9" />
      <path d="M50 8 C27 8 16 26 16 46 C16 60 22 70 30 74 L70 74 C78 70 84 60 84 46 C84 26 73 8 50 8 Z" fill={`url(#r${id})`} />
      <path d="M50 12 C30 12 21 28 21 46 C21 58 26 66 32 70 L68 70 C74 66 79 58 79 46 C79 28 70 12 50 12 Z" fill="none" stroke={`url(#g${id})`} strokeWidth="1.6" />
      <path d="M50 20 C34 20 27 31 27 44 C27 56 36 64 50 64 C64 64 73 56 73 44 C73 31 66 20 50 20 Z" fill={`url(#f${id})`} />
      <circle cx="27.5" cy="44" r="3.2" fill="#c9cfc6" /><circle cx="27.5" cy="44" r="1.7" fill="#00e676" opacity=".85" />
      <circle cx="72.5" cy="44" r="3.2" fill="#c9cfc6" /><circle cx="72.5" cy="44" r="1.7" fill="#00e676" opacity=".85" />
      <path d="M33 41 C33 35 39 32 50 32 C61 32 67 35 67 41 C67 50 61 55 50 55 C39 55 33 50 33 41 Z" fill="#0b0b0b" />
      <g className="leaf-eyes" color="#00e676" stroke="#00e676" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" fill="none">
        <g opacity=".35" strokeWidth="5.5">{eyes}</g>
        {eyes}
      </g>
      {mood === 'resting' && <text x="64" y="31" fontSize="13" fontWeight="700" fill="#4caf50" fontFamily="sans-serif">z</text>}
      <path d="M50 22.5 C45.5 24.5 45.5 29 50 30.5 C54.5 29 54.5 24.5 50 22.5 Z" fill="#4caf50" />
      <path d="M50 23.5 L50 30" stroke="#e9f6e2" strokeWidth=".8" />
      <path d="M36 68 Q50 80 64 68" fill="none" stroke={`url(#g${id})`} strokeWidth="1.3" />
      <g fill={`url(#g${id})`}>
        <rect x="48.6" y="77" width="2.8" height="18" rx=".6" />
        <rect x="45.6" y="80" width="8.8" height="2.2" rx=".6" />
        <rect x="42.5" y="84" width="15" height="2.6" rx=".6" />
        <rect x="45" y="90.2" width="10" height="2.2" rx=".6" transform="rotate(22 50 91.3)" />
      </g>
    </svg>
  );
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
  ['nearby', ['.nearby', 'main .card'], "**Nearby Parishes** links to the websites of other Orthodox parishes nearby. Each parish has its own site."],
  ['account', ['.shell-side', 'main .card'], "**Account** is where you sign in or create an account. Members get the parish's own chat and Profile settings; parents can add a Seedlings account for their teens."],
  ['', ['.lang'], "Pick your **language** here, or just write to me in your language and I'll switch the page for you."],
  ['', ['.leaf-btn'], "That's the tour! Tap **Ask Leaf** any time to ask about the parish or about Scripture. Welcome!"],
];
const tourSteps = () => TOUR.filter(([r]) => r !== 'account' || parish.features?.members);
const VISITED = 'parish-demo-visited';
const BRIEFED = 'parish-demo-briefed'; // when Leaf last gave each priest an update
const HIDDEN = 'parish-demo-leaf-hidden'; // a visitor who chose to hide Leaf
const visitorHid = () => { try { return localStorage.getItem(HIDDEN) === '1'; } catch { return false; } };
/** Leaf is on for this site (the clergy can turn him off in the parish office). */
export const leafOn = () => (parish as any).leaf?.on !== false;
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
  // A friendly hello by the Ask Leaf button, once a visit, a few seconds after the page opens.
  const [hello, setHello] = useState(false);
  useEffect(() => {
    let seen = false;
    try { seen = Boolean(sessionStorage.getItem('parish-leaf-hello')); sessionStorage.setItem('parish-leaf-hello', '1'); } catch { /* no storage */ }
    if (seen) return;
    const on = setTimeout(() => setHello(true), 2500);
    const off = setTimeout(() => setHello(false), 14000);
    return () => { clearTimeout(on); clearTimeout(off); };
  }, []);
  useEffect(() => { if (open) setHello(false); }, [open]);
  // Off for the whole site (parish office), or hidden by this visitor: Leaf stays out of the way.
  const [hidden, setHidden] = useState(visitorHid);
  const [, redraw] = useState(0);
  useEffect(() => {
    const again = () => redraw((n) => n + 1);
    const show = () => { try { localStorage.removeItem(HIDDEN); } catch { /* nothing saved */ } setHidden(false); setOpen(true); };
    window.addEventListener('settings-change', again);
    window.addEventListener('show-leaf', show);
    return () => { window.removeEventListener('settings-change', again); window.removeEventListener('show-leaf', show); };
  }, []);
  useEffect(() => { window.dispatchEvent(new CustomEvent('leaf-visibility', { detail: hidden })); }, [hidden]);
  const hide = () => {
    try { localStorage.setItem(HIDDEN, '1'); } catch { /* hidden for this visit */ }
    setOpen(false);
    setHidden(true);
  };
  const [step, setStep] = useState<number | null>(null); // where we are in the tour, or null
  const [msgs, setMsgs] = useState<any[]>([{ from: 'leaf', text: "Hello, I'm Leaf, the parish's automated helper (a computer program, not a person). Ask me anything about the parish or about Scripture, or type /help.", kind: 'answer' }]);
  const [draft, setDraft] = useState('');
  const end = useRef(null);

  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [msgs, open]);
  // When a member of the clergy signs in, Leaf opens with a briefing: what has come in and what's coming up.
  useEffect(() => onSessionChange(() => {
    const id = sessionId();
    const me = findPerson(id);
    if (canOpen(me, 'inbox') && leafOn() && !visitorHid()) setTimeout(() => giveUpdate(me), 600);
  }), []);

  // Leaf's update for the clergy, walked through on the parish office dashboard like the tour: what's new since
  // the last update (Leaf remembers when that was), who is waiting for approval, and the week ahead.
  const giveUpdate = (me: any) => {
    let seen: Record<string, string> = {};
    try { seen = JSON.parse(localStorage.getItem(BRIEFED) || '{}'); } catch { /* private window */ }
    const home = officeHome(me, parish.shortName); // the bishop hears about the parish whose site this is
    const waiting = !canOpen(me, 'approve') ? [] : loadAccounts().filter((a) => !a.approved && !a.parentId && !a.deactivated && a.home === home);
    const items = loadInbox();
    const list = briefingStops(me.name, items, waiting, new Date(), seen[me.id] || null, isTop(me));
    try { localStorage.setItem(BRIEFED, JSON.stringify({ ...seen, [me.id]: new Date().toISOString() })); } catch { /* private window */ }
    setMsgs((m) => [...m, { from: 'leaf', kind: 'answer', text: clergyBriefing(me.name, items, waiting.length, new Date(), isTop(me)) }]); // a written copy stays in the chat
    walk.current = 'update';
    setStops(list);
    go(0);
  };

  // A first visit: Leaf says hello and offers the tour.
  useEffect(() => {
    if (!leafOn() || visitorHid() || !firstVisit()) return;
    const t = setTimeout(() => {
      setMsgs((m) => [...m, { from: 'leaf', kind: 'answer', text: "Welcome! It looks like this is your first visit. Would you like a quick tour of the site? It takes about a minute.", actions: ['tour', 'no'] }]);
      setOpen(true);
    }, 1200);
    return () => clearTimeout(t);
  }, []);

  // While touring, the chat panel steps aside so Leaf can walk around the page.
  const [stops, setStops] = useState<Stop[]>(tourSteps);
  const walk = useRef<'tour' | 'update'>('tour');
  const startTour = () => { walk.current = 'tour'; setStops(tourSteps()); go(0); };
  const go = (i: number) => {
    setOpen(false);
    setStep(i);
  };
  const endTour = () => {
    setStep(null);
    setMsgs((m) => [...m, { from: 'leaf', kind: 'answer', text: walk.current === 'update'
      ? 'That\'s your update. Say "give me an update" any time and I\'ll tell you what\'s new.'
      : 'Thanks for taking the tour! Say "give me a tour" any time to see it again.' }]);
  };
  const lastQuestion = useRef<string | undefined>(undefined);
  const act = (a: string) => {
    if (a === 'tour') startTour();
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

  // A problem report or update request: Leaf walks out onto the page for it, the way he does on the tour.
  const [report, setReport] = useState<{ type: 'problem' | 'update'; details: string; lang: string | null } | null>(null);
  const signedIn = () => findPerson(sessionId());
  // The language Leaf answers this message in (null: English).
  const speak = useRef<string | null>(null);
  const reply = async (text: string, extra: any = {}) => {
    const lang = speak.current;
    const out = lang ? (await translateAnswer(text, 'en', lang)) ?? text : text;
    setMsgs((m) => [...m, { from: 'leaf', kind: 'answer', ...extra, text: out, ...(lang ? { lang } : {}) }]);
  };
  const startReport = (type: 'problem' | 'update', details = '') => {
    setOpen(false);
    setReport({ type, details, lang: speak.current });
  };
  const endReport = (said?: string) => {
    setReport(null);
    if (said) setMsgs((m) => [...m, { from: 'leaf', kind: 'answer', text: said }]);
  };
  useEffect(() => { // "Report a problem" and "Request an update" on the Contact page
    const go = (e: Event) => { speak.current = null; startReport((e as CustomEvent).detail === 'update' ? 'update' : 'problem'); };
    window.addEventListener('leaf-report', go);
    return () => window.removeEventListener('leaf-report', go);
  }, []);

  // Returns true when the message asks Leaf to report a problem or request an update. `text` is what they wrote
  // and `en` the same in English; if it already says what's wrong, Leaf brings it along.
  const takeTicket = (text: string, en: string): boolean => {
    const type = parish.features?.tickets ? ticketIntent(en) : null;
    if (!type) return false;
    const justAsking = en.length < 30 || (en.length < 60 && /^(hi|hello|hey|leaf)?[,! ]*(i('d| would) like|i want|i need|can i|could i|may i|how (do|can) i|i'?m here)\b/i.test(en));
    reply(type === 'update' ? "Let's do it together. I'll walk you through it on the page." : "I'm sorry about that. Let's look at it together on the page.");
    setTimeout(() => startReport(type, justAsking ? '' : text), 900);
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
      const r = askLeaf(checkMessage(text).allowed ? en : text, new Date(), current);
      reply(r.text, { kind: r.kind, mood: moodOf(r) }); // the message itself is not shown back; Leaf's note explains why
      return;
    }
    setMsgs((m) => [...m, { from: 'you', text }]);
    if (speak.current && detected && detected !== current) {
      window.dispatchEvent(new CustomEvent('set-language', { detail: detected }));
      const l = findLanguage(detected);
      await reply(`I switched the website to ${l.name}, and I'll answer you in ${l.name}. The **Google Translate** link at the top shows the whole page in ${l.name}.`);
    }
    // The clergy: "give me an update", "any news?", "what's new?" Leaf checks what has come in and walks them through it.
    const me = signedIn();
    if (canOpen(me, 'inbox') && !/\b(web ?site|site|page)\b/i.test(en)
      && /\b(give|tell|show|send|get|need|want)\b.{0,25}\b(report|briefing|update|summary|rundown|news)\b|^(any |an |my )?(updates?|report|briefing|news)\b|\b(what'?s new|what is new|anything new|any news|catch me up|what did i miss|what have i missed)\b/i.test(en)) {
      giveUpdate(me);
      return;
    }
    if (takeTicket(text, en)) return;
    if (/\b(tour|walk ?through|show me around|how does this site work|how do i use this site)\b/i.test(en)) {
      startTour();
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
    const r = askLeaf(en, new Date(), speak.current ? lang : current, lastQuestion.current);
    if (r.kind === 'answer') lastQuestion.current = en; // for a follow-up like "what about Saturday?"
    if (r.kind === 'fallback') recordMissed(en); // without a name, so the clergy can teach Leaf the answer
    if (r.language) window.dispatchEvent(new CustomEvent('set-language', { detail: r.language }));
    const { text: answer, ...rest } = r;
    // An urgent notice from the parish office comes first in any answer about services, the livestream or getting here.
    const n = (parish as any).notice;
    const noticeUp = noticeShowing(n);
    reply(noticeUp && ['services', 'livestream', 'location', 'feasts', 'confession'].includes((r as any).topic) ? `⚠️ **Notice from the parish:** ${n.text}\n\n${answer}` : answer, { ...rest, mood: moodOf(r), calendar: ['services', 'kb-0081', 'kb-0085', 'kb-0109'].includes((r as any).topic) });
  };

  if (!leafOn()) return null;
  if (hidden) return report ? <ReportGuide type={report.type} lang={report.lang} details={report.details} me={signedIn()} onClose={endReport} /> : null;
  return (
    <>
      {open && (
        <section className="leaf-panel" aria-label="Ask Leaf">
          <header>
            <LeafAvatar size={40} mood={msgs[msgs.length - 1]?.from === 'you' ? 'thinking' : [...msgs].reverse().find((m) => m.from === 'leaf')?.mood || 'happy'} />
            <div><strong>Chat with Leaf</strong><span><span className="online-dot" aria-hidden="true" /> Online · Automated parish helper</span></div>
            <button type="button" className="leaf-hide" onClick={hide} title="Hide Leaf on this device. Bring him back from the link at the bottom of any page.">Hide Leaf</button>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close">✕</button>
          </header>
          <div className="leaf-msgs" aria-live="polite">
            {msgs.map((m, i) => (
              <div key={i} className={`leaf-msg ${m.from} ${m.kind || ''}`} lang={m.lang}>
                {m.from === 'leaf' && i === 0 && <LeafAvatar size={56} />}
                {m.from === 'leaf' ? <LeafText text={m.text} /> : <p>{m.text}</p>}
                {m.calendar && (() => {
                  const next = nextService();
                  return next && (
                    <div className="leaf-actions">
                      <AddToCalendar name={next.name} items={[{ title: next.name, start: next.start, minutes: next.minutes || 60, where: fullAddress() }]} />
                      <a className="btn outline-dark small-btn" href="#/services">View full schedule</a>
                    </div>
                  );
                })()}
                {m.suggest?.length > 0 && i === msgs.length - 1 && (
                  <div className="leaf-actions leaf-suggest">
                    {m.suggest.map((x) => <button key={x.ask} type="button" className="btn outline-dark small-btn" onClick={() => ask(x.ask)}>{x.label}</button>)}
                  </div>
                )}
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
          <p className="leaf-note">Leaf is an automated helper, not a person. It answers from the parish's own information, and about Scripture from Abraham's Tree and the World English Bible. For spiritual questions, please talk with the priest. Questions it can't answer are passed to the parish without your name, so it can learn.</p>
        </section>
      )}
      {report && <ReportGuide type={report.type} lang={report.lang} details={report.details} me={signedIn()} onClose={endReport} />}
      {step !== null && <TourGuide stops={stops} at={step} endText={walk.current === 'update' ? 'Close' : 'End tour'} onNext={() => setStep(step + 1)} onBack={() => setStep(step - 1)} onEnd={endTour} />}
      {!open && !report && (
        <>
          {hello && (
            <div className="leaf-hello" role="status">
              <button type="button" className="leaf-hello-text" onClick={() => { setHello(false); setOpen(true); }}>Hi! I'm Leaf. Need help with something?</button>
              <button type="button" className="leaf-hello-x" aria-label="Dismiss" onClick={() => setHello(false)}>✕</button>
            </div>
          )}
          <button type="button" className="leaf-btn" onClick={() => { setHello(false); setOpen(true); }}>
            <LeafAvatar size={30} mood={hello ? 'joyful' : 'happy'} /> Ask Leaf
          </button>
        </>
      )}
    </>
  );
}
