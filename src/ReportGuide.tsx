import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import parish from './data/parish.json';
import { LeafText } from './Leaf';
import { Walker, PAD, type Box } from './TourGuide';
import { checkMessage } from './lib/moderation';
import { fileTicket } from './lib/ticketStore';
import { siteMaker } from './lib/tickets';
import { isClergy } from './lib/permissions';
import { translateAnswer, translateText } from './lib/translate';

// Reporting a problem or asking for an update, the way the tour works: Leaf walks out onto the page, the person
// taps the part that's wrong (or that should change), Leaf walks over to it and asks about it in his thought
// bubble, then files the ticket. Problems go to the site maker; update requests go to the clergy first.

type Step = 'point' | 'describe' | 'done';

// The part of the page someone tapped: the nearest whole thing (a button, a picture, a heading, a card).
const PART = 'a, button, img, iframe, video, h1, h2, h3, h4, li, p, label, input, select, textarea, table, .card, section, nav, header, footer';
const partOf = (el: Element | null): HTMLElement | null => (el?.closest(PART) as HTMLElement) || (el as HTMLElement) || null;
const boxOf = (el: HTMLElement): Box => {
  const r = el.getBoundingClientRect();
  return { top: r.top - PAD, left: r.left - PAD, width: r.width + PAD * 2, height: r.height + PAD * 2 };
};
const describe = (el: HTMLElement | null) => {
  if (!el) return 'the whole page';
  const words = (el.getAttribute('aria-label') || el.getAttribute('alt') || el.innerText || el.getAttribute('title') || '').replace(/\s+/g, ' ').trim();
  const kind = { A: 'link', BUTTON: 'button', IMG: 'picture', IFRAME: 'video or map', VIDEO: 'video', LI: 'list item', P: 'paragraph', INPUT: 'form box', SELECT: 'menu', TEXTAREA: 'form box', TABLE: 'table', NAV: 'menu', HEADER: 'top of the page', FOOTER: 'bottom of the page' }[el.tagName]
    || (/^H\d$/.test(el.tagName) ? 'heading' : 'section');
  return `the ${kind}${words ? ` "${words.slice(0, 70)}${words.length > 70 ? '…' : ''}"` : ''}`;
};
const pageName = () => window.location.hash.replace(/^#\/?/, '').split(/[/?]/)[0] || 'home';

/** Leaf's words in the person's language (the browser translates them), or as written while it works. */
function useWords(lang: string | null) {
  const [done, setDone] = useState<Record<string, string>>({});
  const asked = useRef(new Set<string>());
  return (text: string) => {
    if (!lang) return text;
    if (!asked.current.has(text)) {
      asked.current.add(text);
      translateAnswer(text, 'en', lang).then((t) => { if (t) setDone((d) => ({ ...d, [text]: t })); });
    }
    return done[text] || text;
  };
}

export default function ReportGuide({ type, lang, details = '', me, onClose }: {
  type: 'problem' | 'update'; lang: string | null; details?: string; me: any; onClose: (said?: string) => void;
}) {
  const t = useWords(lang);
  const [step, setStep] = useState<Step>('point');
  const [target, setTarget] = useState<HTMLElement | null>(null);
  const [box, setBox] = useState<Box | null>(null);
  const [walking, setWalking] = useState(true);
  const [text, setText] = useState(details);
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [result, setResult] = useState('');
  const write = useRef<HTMLTextAreaElement>(null);
  const update = type === 'update';

  useEffect(() => { const s = setTimeout(() => setWalking(false), 1300); return () => clearTimeout(s); }, [step, target]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);

  // Showing Leaf the part: the part under the pointer lights up, and a tap picks it (instead of following a
  // link or pressing a button). Taps on Leaf's own bubble work as usual.
  useEffect(() => {
    if (step !== 'point') return;
    const mine = (e: Event) => (e.target as Element)?.closest?.('.tour-bubble, .tour-leaf');
    const hover = (e: MouseEvent) => { if (!mine(e)) { const el = partOf(e.target as Element); if (el) setBox(boxOf(el)); } };
    const pick = (e: MouseEvent) => {
      if (mine(e)) return;
      e.preventDefault();
      e.stopPropagation();
      const el = partOf(e.target as Element);
      setTarget(el);
      setWalking(true);
      setStep('describe');
    };
    document.addEventListener('mousemove', hover, true);
    document.addEventListener('click', pick, true);
    return () => { document.removeEventListener('mousemove', hover, true); document.removeEventListener('click', pick, true); };
  }, [step]);

  // Leaf walks over to the part that was picked and keeps it lit as the page scrolls.
  useLayoutEffect(() => {
    if (step === 'point') return;
    if (!target) { setBox(null); return; }
    // On a phone the part goes near the top, so Leaf and his bubble fit below it; on a computer, the middle.
    const r = target.getBoundingClientRect();
    const narrow = window.innerWidth < 700;
    if (getComputedStyle(target).position !== 'fixed') window.scrollBy({ top: r.top - (narrow ? 70 : Math.max(80, (window.innerHeight - r.height) / 2)), behavior: 'smooth' });
    const measure = () => setBox(boxOf(target));
    const s = setTimeout(measure, 450);
    measure();
    window.addEventListener('scroll', measure, { passive: true });
    window.addEventListener('resize', measure);
    return () => { clearTimeout(s); window.removeEventListener('scroll', measure); window.removeEventListener('resize', measure); };
  }, [step, target]);
  useEffect(() => { if (step === 'describe') write.current?.focus({ preventScroll: true }); }, [step]);

  const send = async () => {
    const said = text.trim();
    if (said.length < 10) { setError(t('Could you tell me a little more? What happened, or what should change?')); return; }
    if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) { setError(t("That doesn't look like an email address.")); return; }
    const en = lang ? (await translateText(said, lang, 'en')) || said : said;
    const v = checkMessage(said).allowed ? checkMessage(en) : checkMessage(said); // checked as written and in English
    if (!v.allowed) { setError(t(v.message)); return; }
    const where = `Where: ${describe(target)} on the ${pageName()} page`;
    const full = `${said}${en !== said ? `\n(In English: ${en})` : ''}\n${where}`;
    const reply = fileTicket(type, full, me || { email: email.trim() }, pageName());
    setResult(reply);
    setStep('done');
  };

  const intro = update
    ? 'Show me what you would like changed: **tap that part of the page**. If it\'s on another page, go there first and ask me again.'
    : 'Show me where the problem is: **tap the part of the page** that isn\'t working. If it\'s on another page, go there first and ask me again.';
  const ask = update
    ? (isClergy(me) ? `What should change? I'll send it straight to ${siteMaker}, who looks after the website.`
      : `What should change? I'll send it to the clergy of ${me?.home || parish.shortName} to approve, then on to ${siteMaker}.`)
    : `What's wrong with it? I'll send it to ${siteMaker}, who looks after the website.`;

  return (
    <Walker box={box} walking={walking} dim={step !== 'point'} spotClass={step === 'point' ? 'hovering' : ''}
      label={update ? 'Request an update' : 'Report a problem'}>
      {step === 'point' && (
        <>
          <LeafText text={t(intro)} />
          <div className="tour-buttons">
            <button type="button" className="btn gold small-btn" onClick={() => { setTarget(null); setWalking(true); setStep('describe'); }}>{t("It's the whole page")}</button>
            <button type="button" className="btn outline-dark small-btn" onClick={() => onClose()}>{t('Cancel')}</button>
          </div>
        </>
      )}
      {step === 'describe' && (
        <form className="report-form" onSubmit={(e) => { e.preventDefault(); send(); }}>
          <LeafText text={`${t(`You picked ${describe(target)}.`)} ${t(ask)}`} />
          <label className="sr-only" htmlFor="report-text">{update ? 'What should change' : "What's wrong"}</label>
          <textarea id="report-text" ref={write} rows={3} value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} />
          {!me && (
            <label className="report-email">{t('Your email, so we can reply (optional)')}
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
            </label>
          )}
          {!update && <p className="small">{t(`If it's about someone's safety, please contact the safeguarding team instead: ${parish.safeguarding.email}.`)}</p>}
          {error && <p className="notice warn">{error}</p>}
          <div className="tour-buttons">
            <button type="button" className="btn outline-dark small-btn" onClick={() => { setError(''); setBox(null); setStep('point'); }}>{t('Pick a different part')}</button>
            <button type="submit" className="btn gold small-btn">{t('Send')}</button>
            <button type="button" className="btn outline-dark small-btn" onClick={() => onClose()}>{t('Cancel')}</button>
          </div>
        </form>
      )}
      {step === 'done' && (
        <>
          <LeafText text={t(result)} />
          <div className="tour-buttons"><button type="button" className="btn gold small-btn" autoFocus onClick={() => onClose(result)}>{t('Done')}</button></div>
        </>
      )}
    </Walker>
  );
}
