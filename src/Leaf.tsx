import { Fragment, useEffect, useRef, useState } from 'react';
import { askLeaf, suggestions } from './lib/leaf';
import parish from './data/parish.json';
import { classify, scriptureAnswer } from './lib/scripture';
import { checkMessage } from './lib/moderation';
import { savedLanguage } from './lib/language';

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

// The walkthrough Leaf offers on a first visit (or when someone asks for a tour): one stop per page.
const TOUR: [route: string, text: string][] = [
  ['', "This is the **home page**: the next service and how to get here, today's fast, the next feast, parish news and the saint of the week."],
  ['visit', "**Plan a Visit** is for your first time: when to arrive, what to wear, what happens in the service and what to expect at Holy Communion."],
  ['services', '**Services** has the weekly schedule, the feast calendar and fasting seasons, and how to arrange confession, baptisms, weddings and more.'],
  ['live', "**Watch Live** plays the parish's livestream whenever a service is on, with recent services below."],
  ['about', '**About** tells the story of the parish, its clergy and diocese, and what the Orthodox Church is.'],
  ['life', '**Parish Life** shows the ministries, ways to serve, the weekly bulletin and recommended reading.'],
  ['contact', '**Contact** has the address and map, office hours, and a private prayer request form for the clergy.'],
  ['nearby', '**Nearby Parishes** links to the other Orthodox parishes in the network.'],
  ['members', "**Members** is where approved members chat with the parish network. Accounts are approved by the parish."],
  ['', "That's the tour! Use the **language** picker at the top to read the site in your language, and ask me anything at any time with the **Ask Leaf** button. Welcome!"],
];
const tourSteps = () => TOUR.filter(([r]) => r !== 'members' || parish.features?.members);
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
  // A first visit: Leaf says hello and offers the tour.
  useEffect(() => {
    if (!firstVisit()) return;
    const t = setTimeout(() => {
      setMsgs((m) => [...m, { from: 'leaf', kind: 'answer', text: "Welcome! It looks like this is your first visit. Would you like a quick tour of the site? It takes about a minute.", actions: ['tour', 'no'] }]);
      setOpen(true);
    }, 1200);
    return () => clearTimeout(t);
  }, []);

  const go = (i: number | null) => {
    setStep(i);
    if (i === null) return;
    const [route, text] = tourSteps()[i];
    window.location.hash = `#/${route}`;
    setMsgs((m) => [...m, { from: 'leaf', kind: 'answer', text, actions: i < tourSteps().length - 1 ? ['next', 'end'] : [] }]);
    if (i === tourSteps().length - 1) setStep(null);
  };
  const act = (a: string) => {
    if (a === 'tour' || a === 'next') go(step === null || a === 'tour' ? 0 : step + 1);
    else if (a === 'end' || a === 'no') {
      setStep(null);
      setMsgs((m) => [...m, { from: 'leaf', kind: 'answer', text: a === 'no' ? 'No problem! Ask me anything, or say "give me a tour" any time.' : 'Tour ended. Say "give me a tour" any time to start again.' }]);
    }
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

  const ask = async (q) => {
    if (!q.trim()) return;
    setDraft('');
    if (/\b(tour|walk ?through|show me around|how does this site work|how do i use this site)\b/i.test(q)) {
      setMsgs((m) => [...m, { from: 'you', text: q.trim() }]);
      go(0);
      return;
    }
    // Questions about Scripture: answered from AbrahamsTree and the World English Bible.
    if (classify(q) && checkMessage(q).allowed) {
      setMsgs((m) => [...m, { from: 'you', text: q.trim() }]);
      const text = await scriptureAnswer(q).catch(() => "I couldn't open the Bible just now. Please try again in a moment.");
      setMsgs((m) => [...m, { from: 'leaf', kind: 'answer', text }]);
      return;
    }
    const reply = askLeaf(q, new Date(), savedLanguage() || 'en');
    if (reply.language) window.dispatchEvent(new CustomEvent('set-language', { detail: reply.language }));
    // A blocked question is not shown back; Leaf's note explains why.
    setMsgs((m) => [...m, ...(reply.kind === 'blocked' || reply.kind === 'support' ? [] : [{ from: 'you', text: q.trim() }]), { from: 'leaf', ...reply }]);
    setDraft('');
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
              <div key={i} className={`leaf-msg ${m.from} ${m.kind || ''}`}>
                {m.from === 'leaf' && i === 0 && <LeafAvatar size={56} />}
                {m.from === 'leaf' ? <LeafText text={m.text} /> : <p>{m.text}</p>}
                {m.actions?.length > 0 && i === msgs.length - 1 && (
                  <div className="leaf-actions">
                    {m.actions.map((a) => <button key={a} type="button" className={a === 'tour' || a === 'next' ? 'btn gold small-btn' : 'btn outline-dark small-btn'} onClick={() => act(a)}>{{ tour: 'Take the tour', no: 'No thanks', next: `Next (${(step ?? 0) + 2} of ${tourSteps().length})`, end: 'End tour' }[a]}</button>)}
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
      {!open && (
        <button type="button" className="leaf-btn" onClick={() => setOpen(true)}>
          <LeafAvatar size={30} /> Ask Leaf
        </button>
      )}
    </>
  );
}
