/**
 * Tiny cookie-backed session store for the *simulated* login.
 *
 * We persist a single expiry timestamp so a returning user stays logged in
 * across reloads until it lapses. The cookie's own `max-age` lets the browser
 * drop it too, and storing `expiresAt` in the value lets us arm an in-app
 * auto-logout timer for the remaining time.
 *
 * NOTE: a real auth cookie would be `HttpOnly` + `Secure` and set by the
 * server, so client JS couldn't read or forge it. This client-set cookie is the
 * mock — see the README.
 */
const COOKIE_NAME = 'myedspace_session';
export const SESSION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

export interface Session {
  /** Epoch millis at which the session expires. */
  expiresAt: number;
}

function hasDocument(): boolean {
  return typeof document !== 'undefined';
}

/** Returns the live session, or null if absent/expired (clearing it if stale). */
export function readSession(): Session | null {
  if (!hasDocument()) return null;

  const row = document.cookie
    .split('; ')
    .find((entry) => entry.startsWith(`${COOKIE_NAME}=`));
  if (!row) return null;

  const expiresAt = Number(decodeURIComponent(row.slice(COOKIE_NAME.length + 1)));
  if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) {
    clearSession();
    return null;
  }
  return { expiresAt };
}

/** Starts (or refreshes) a session that expires `ttlMs` from now. */
export function startSession(ttlMs: number = SESSION_TTL_MS): Session {
  const expiresAt = Date.now() + ttlMs;
  if (hasDocument()) {
    const maxAge = Math.floor(ttlMs / 1000);
    document.cookie = `${COOKIE_NAME}=${expiresAt}; max-age=${maxAge}; path=/; samesite=lax`;
  }
  return { expiresAt };
}

export function clearSession(): void {
  if (!hasDocument()) return;
  document.cookie = `${COOKIE_NAME}=; max-age=0; path=/; samesite=lax`;
}
