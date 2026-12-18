// Who is signed in. An account belongs to this parish's website alone. The real site keeps the
// session on the server; the sample site keeps it in the viewer's browser.
const KEY = 'parish-demo-session';
const EVENT = 'session-change';

export function sessionId(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function setSession(id: string | null): void {
  try {
    if (id) localStorage.setItem(KEY, id);
    else localStorage.removeItem(KEY);
  } catch {
    /* private window */
  }
  window.dispatchEvent(new Event(EVENT));
}

export const onSessionChange = (fn: () => void) => {
  window.addEventListener(EVENT, fn);
  return () => window.removeEventListener(EVENT, fn);
};

// The demo site's sample accounts all use the password "demo".
// Only the demo site has sample accounts; a real parish's build has no shared password at all.
export const SAMPLE_PASSWORD = __DEMO__ ? 'demo' : '';

/**
 * A one-way scrambled form of a password (SHA-256 with the username as salt), so the sample site never keeps
 * a password as typed. The real server uses a slow password hash (for example bcrypt or Argon2) instead.
 */
export async function hashPassword(username: string, password: string): Promise<string> {
  const data = new TextEncoder().encode(`${username.trim().toLowerCase()}:${password}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
}
