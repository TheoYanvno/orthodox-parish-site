import { useEffect, useRef, useState } from 'react';
import parish from './data/parish.json';

// The "are you a person?" check on account sign-up, using Cloudflare Turnstile (free, and it doesn't track
// visitors for ads). The page gets a token when the check passes; on the live site the server confirms the
// token with Cloudflare before it creates the account, so a bot can't skip the check.
const SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
let loading: Promise<void> | null = null;

function loadTurnstile(): Promise<void> {
  const w = window as any;
  if (w.turnstile) return Promise.resolve();
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = SCRIPT;
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => { loading = null; reject(new Error('Turnstile did not load')); };
      document.head.appendChild(s);
    });
  }
  return loading;
}

export default function Captcha({ onToken }: { onToken: (token: string | null) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let id: string | undefined;
    let gone = false;
    loadTurnstile()
      .then(() => {
        if (gone || !box.current) return;
        id = (window as any).turnstile.render(box.current, {
          sitekey: parish.captcha.siteKey,
          callback: (token: string) => onToken(token),
          'expired-callback': () => onToken(null),
          'error-callback': () => { onToken(null); setFailed(true); },
        });
      })
      .catch(() => setFailed(true));
    return () => {
      gone = true;
      if (id !== undefined) (window as any).turnstile?.remove(id);
    };
  }, []);

  return (
    <div className="captcha">
      <div ref={box} />
      {failed && <p className="small">The "are you a person?" check didn't load. Check your connection, turn off any blocker for this site, and reload the page.</p>}
    </div>
  );
}
