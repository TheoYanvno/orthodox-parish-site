// Talking to the parish server (server/app.py). A real parish's site sets "api" (the server's address, like
// https://api.parishsites.org) and "slug" (its name on the server) in src/data/parish.json; the sample site
// has neither, so everything there stays in the visitor's browser as before. The server checks every rule again.
import parish from '../data/parish.json';

const p = parish as any;
export const API: string = !(typeof __DEMO__ !== 'undefined' && __DEMO__) && p.api ? String(p.api).replace(/\/$/, '') : '';
export const SLUG: string = p.slug || '';
/** Whether this site talks to the server. */
export const live = Boolean(API && SLUG);

const TOKEN = 'parish-token';
export function token(): string | null {
  try { return localStorage.getItem(TOKEN); } catch { return null; }
}
export function setToken(t: string | null) {
  try { if (t) localStorage.setItem(TOKEN, t); else localStorage.removeItem(TOKEN); } catch { /* private window: signed in for this visit only */ }
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) { super(message); this.status = status; }
}

/** One call to the server. Throws ApiError with the server's own plain-language message when it says no. */
export async function call<T = any>(method: string, path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = { 'X-Parish': SLUG };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const t = token();
  if (t) headers.Authorization = `Bearer ${t}`;
  let res: Response;
  try {
    res = await fetch(`${API}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    throw new ApiError(0, "Can't reach the parish server. Check your connection and try again.");
  }
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && t && path !== '/api/login') setToken(null); // the session ran out
  if (!res.ok) throw new ApiError(res.status, data.error || 'Something went wrong. Please try again.');
  return data as T;
}
