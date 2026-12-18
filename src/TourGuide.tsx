import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { LeafText } from './Leaf';
import { LeafFigure } from './Leaf';

// The first-visit tour: Leaf walks across the screen to each part of the site, lights it up, and explains it
// in a thought bubble above his head. One stop = [page route, what to point at (first match wins), what Leaf says].
export type Stop = [route: string, targets: string[], text: string];

export type Box = { top: number; left: number; width: number; height: number };
export const PAD = 8; // space around the lit-up area
export const ROBOT = 72; // Leaf's size on the screen

function find(targets: string[]): HTMLElement | null {
  for (const t of targets) {
    const el = document.querySelector<HTMLElement>(t);
    if (el && el.getBoundingClientRect().width > 0) return el;
  }
  return null;
}

export default function TourGuide({ stops, at, onNext, onBack, onEnd, endText = 'End tour' }: {
  stops: Stop[]; at: number; onNext: () => void; onBack: () => void; onEnd: () => void; endText?: string;
}) {
  const [box, setBox] = useState<Box | null>(null);
  const [walking, setWalking] = useState(false);
  const next = useRef<HTMLButtonElement>(null);
  const bubble = useRef<HTMLDivElement>(null);
  const [, setBubbleH] = useState(150);
  const [route, targets, text] = stops[at];
  const last = at === stops.length - 1;

  // Go to the stop's page, scroll its part into view, then measure it (again on scroll and resize).
  useLayoutEffect(() => {
    if (window.location.hash.replace(/^#\/?/, '').split('?')[0] !== route) window.location.hash = `#/${route}`;
    let el: HTMLElement | null = null;
    const measure = () => {
      if (!el) return;
      const r = el.getBoundingClientRect();
      setBox({ top: r.top - PAD, left: r.left - PAD, width: r.width + PAD * 2, height: r.height + PAD * 2 });
    };
    const settle = setTimeout(() => {
      el = find(targets);
      if (!el) { setBox(null); return; }
      // Leave room above the part for Leaf and his bubble, unless he can stand beside it.
      const r = el.getBoundingClientRect();
      const beside = Math.max(window.innerWidth - r.right, r.left) > Math.min(340, window.innerWidth - 24) + 24;
      const room = (bubble.current?.offsetHeight || 150) + ROBOT + 60;
      const want = beside ? Math.max(80, (window.innerHeight - r.height) / 2) : room;
      if (getComputedStyle(el).position !== 'fixed') window.scrollBy({ top: r.top - want, behavior: 'smooth' });
      setTimeout(measure, 450);
    }, 250);
    setWalking(true);
    const stop = setTimeout(() => setWalking(false), 1300);
    window.addEventListener('scroll', measure, { passive: true });
    window.addEventListener('resize', measure);
    return () => {
      clearTimeout(settle);
      clearTimeout(stop);
      window.removeEventListener('scroll', measure);
      window.removeEventListener('resize', measure);
    };
  }, [at]);

  useEffect(() => {
    next.current?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onEnd(); };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [at]);

  return (
    <Walker box={box} walking={walking} label={`Site tour, stop ${at + 1} of ${stops.length}`} measure={setBubbleH} bubbleRef={bubble}>
      <LeafText text={text} />
      <div className="tour-buttons">
        <span className="small">{at + 1} of {stops.length}</span>
        {at > 0 && <button type="button" className="btn outline-dark small-btn" onClick={onBack}>Back</button>}
        <button ref={next} type="button" className="btn gold small-btn" onClick={last ? onEnd : onNext}>{last ? 'Finish' : 'Next'}</button>
        {!last && <button type="button" className="btn outline-dark small-btn" onClick={onEnd}>{endText}</button>}
      </div>
    </Walker>
  );
}

/**
 * Leaf on the screen: he stands beside the lit-up part (box) and talks in a thought bubble above his head.
 * The tour and the problem report both use him. `dim` darkens the page around the box; without it the page
 * stays usable (for tapping the part that's wrong).
 */
export function Walker({ box, walking, label, children, bubbleRef, measure, dim = true, spotClass = '' }: {
  box: Box | null; walking: boolean; label: string; children: any; bubbleRef?: any; measure?: (h: number) => void; dim?: boolean; spotClass?: string;
}) {
  const own = useRef<HTMLDivElement>(null);
  const bubble = bubbleRef || own;
  const [bubbleH, setBubbleH] = useState(150);
  useLayoutEffect(() => { if (bubble.current && bubble.current.offsetHeight !== bubbleH) { setBubbleH(bubble.current.offsetHeight); measure?.(bubble.current.offsetHeight); } });
  // Where Leaf stands, so his bubble doesn't cover what he points at: beside the lit-up area when there is
  // room (right, then left), else just above it; if even that won't fit (a bar at the very top), just below
  // it with the bubble under him. With nothing to point at, the middle of the screen.
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1200;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
  const bubbleW = Math.min(340, vw - 24);
  const stack = bubbleH + 40 + ROBOT; // bubble, puffs and Leaf, top to bottom
  let x = vw / 2 - ROBOT / 2;
  let y = Math.max(bubbleH + 52, vh / 2);
  let under = false;
  if (box) {
    const right = vw - (box.left + box.width);
    const mid = Math.min(Math.max(box.top + box.height / 2, stack - ROBOT + 12), vh - ROBOT - 12);
    if (right > bubbleW + 24) { x = box.left + box.width + 12 + bubbleW / 2 - ROBOT / 2; y = mid; }
    else if (box.left > bubbleW + 24) { x = box.left - 12 - bubbleW / 2 - ROBOT / 2; y = mid; }
    else if (box.top > stack + 12) { x = box.left + box.width - ROBOT - 16; y = box.top - ROBOT - 6; }
    else { x = box.left + box.width - ROBOT - 16; y = Math.min(box.top + box.height + 6, vh - ROBOT - 12); under = true; }
  }
  x = Math.max(12, Math.min(x, vw - ROBOT - 12));
  y = Math.max(12, Math.min(y, vh - ROBOT - 12));
  const bubbleLeft = Math.max(12, Math.min(x + ROBOT / 2 - bubbleW / 2, vw - bubbleW - 12));
  // The bubble always stays on the screen, even if that means it overlaps the lit-up area a little.
  const bubbleTop = Math.max(8, Math.min(under ? y + ROBOT + 28 : y - 28 - bubbleH, vh - bubbleH - 8));
  const bubbleSpot = { top: bubbleTop };

  return (
    <div className={`tour ${dim ? '' : 'no-dim'}`} role="dialog" aria-modal="false" aria-label={label}>
      {box
        ? <div className={`tour-spot ${spotClass}`} style={{ top: box.top, left: box.left, width: box.width, height: box.height }} />
        : dim && <div className="tour-dim" />}
      <div className={`tour-leaf ${walking ? 'walking' : ''}`} style={{ left: x, top: y, width: ROBOT, height: ROBOT }}>
        <LeafFigure height={ROBOT} mood={walking ? 'excited' : 'happy'} />
      </div>
      <div ref={bubble} className={`tour-bubble ${under ? 'under' : ''}`} aria-live="polite"
        style={{ left: bubbleLeft, ...bubbleSpot, width: bubbleW, ['--tail' as string]: `${x + ROBOT / 2 - bubbleLeft}px` }}>
        {children}
        <span className="tour-puff one" aria-hidden="true" style={{ left: `calc(var(--tail) - 8px)` }} />
        <span className="tour-puff two" aria-hidden="true" style={{ left: `calc(var(--tail) - 2px)` }} />
      </div>
    </div>
  );
}
