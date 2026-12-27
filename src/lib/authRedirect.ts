const FALLBACK_AUTH_DESTINATION = '/';

export function getSafeAuthDestination(value: string | null | undefined, fallback = FALLBACK_AUTH_DESTINATION) {
  if (value && value.startsWith('/') && !value.startsWith('//')) {
    return value;
  }

  return fallback;
}

export function getCurrentPathWithSearch() {
  if (typeof window === 'undefined') return FALLBACK_AUTH_DESTINATION;
  return `${window.location.pathname}${window.location.search}`;
}

export function getAuthPathForCurrentRoute() {
  const path = getCurrentPathWithSearch();
  const login = path === '/certification' || path.startsWith('/certification/') ? '/certification/login' : '/auth';
  return `${login}?next=${encodeURIComponent(path)}`;
}

export function getAuthPageDestination(fallback = FALLBACK_AUTH_DESTINATION) {
  if (typeof window === 'undefined') return fallback;
  const params = new URLSearchParams(window.location.search);
  return getSafeAuthDestination(params.get('next'), window.location.pathname === '/certification/login' ? '/certification' : fallback);
}

/**
 * Where Google sends people back to. It must stay exactly this address, with
 * no query string: the sign-in provider only accepts return addresses on its
 * allow-list, and falls back to the site's home page for anything else. The
 * page to open afterwards travels in browser storage instead.
 */
export function getAuthCallbackUrl() {
  if (typeof window === 'undefined') return '/auth/callback';
  return new URL('/auth/callback', window.location.origin).toString();
}

const OAUTH_PENDING_KEY = 'oauth-pending';
const OAUTH_PENDING_MAX_AGE_MS = 10 * 60 * 1000;

/** Pure reader for the stored "page to open after Google sign-in" record. */
export function pendingOAuthDestination(raw: string | null | undefined, now = Date.now()): string | null {
  if (!raw) return null;
  try {
    const { next, at } = JSON.parse(raw) as { next?: unknown; at?: unknown };
    if (typeof at !== 'number' || now - at > OAUTH_PENDING_MAX_AGE_MS || now < at) return null;
    if (typeof next !== 'string') return null;
    return getSafeAuthDestination(next, '') || null;
  } catch {
    return null;
  }
}

/** Set in the window that opened the Google popup, so it never treats itself as the popup. */
let startedOAuthHere = false;

export function rememberOAuthDestination(next: string) {
  startedOAuthHere = true;
  try {
    localStorage.setItem(OAUTH_PENDING_KEY, JSON.stringify({ next: getSafeAuthDestination(next), at: Date.now() }));
  } catch { /* storage unavailable: sign-in still works, landing on the default page */ }
}

export function readOAuthDestination(): string | null {
  try {
    return pendingOAuthDestination(localStorage.getItem(OAUTH_PENDING_KEY));
  } catch {
    return null;
  }
}

export function clearOAuthDestination() {
  try { localStorage.removeItem(OAUTH_PENDING_KEY); } catch { /* ignore */ }
}

/** True when this window was loaded by the sign-in provider sending someone back. */
const loadedFromOAuthReturn = typeof window !== 'undefined'
  && (new URLSearchParams(window.location.search).has('code')
    || new URLSearchParams(window.location.hash.slice(1)).has('access_token'));

/** A window that came back from Google outside the callback page (provider fell back to the home page). */
export function isStrayOAuthReturn() {
  return loadedFromOAuthReturn && !startedOAuthHere
    && window.location.pathname !== '/auth/callback' && readOAuthDestination() !== null;
}

/**
 * Finish a Google sign-in in the window Google returned to: tell the window
 * that started it, close if this is the popup, otherwise continue here to the
 * page the person was heading for.
 */
export function finishOAuthReturn(go: (path: string) => void) {
  const destination = readOAuthDestination() ?? getAuthPageDestination('/');
  try { localStorage.setItem('oauth-complete', Date.now().toString()); } catch { /* ignore */ }
  try {
    window.opener?.postMessage({ type: 'oauth-complete' }, window.location.origin);
  } catch { /* opener unreachable; the storage signal above covers it */ }
  window.close();
  // Still open: not a popup, or the browser refused to close it.
  window.setTimeout(() => {
    if (window.closed) return;
    clearOAuthDestination();
    go(destination);
  }, 400);
}
