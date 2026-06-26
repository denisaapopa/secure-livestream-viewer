import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  clearSession,
  readSession,
  startSession,
  SESSION_TTL_MS,
} from './session';
import { getBrowserFingerprint } from './fingerprint';

/**
 * Mock authentication with cookie-backed persistence.
 *
 * The exercise only asks us to *simulate* login state, so this provider keeps a
 * boolean in memory — but it's persisted to a cookie so a returning user stays
 * logged in across reloads. The session lifetime is 1h and *slides while the
 * user is on the page*: when it lapses we refresh it if the tab is still visible,
 * and only log out once they've actually left. In production the same surface
 * (`isLoggedIn` + actions) would be backed by a real, server-issued session;
 * consumers wouldn't change.
 */
interface AuthContextValue {
  isLoggedIn: boolean;
  /** Browser-fingerprint id identifying this session (demo stand-in). */
  blueprintId: string;
  login: () => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function isPageVisible(): boolean {
  return typeof document === 'undefined' || document.visibilityState === 'visible';
}

export function AuthProvider({
  children,
  initialLoggedIn = false,
  sessionTtlMs = SESSION_TTL_MS,
}: {
  children: ReactNode;
  /** Seed the logged-in state — handy for tests and storybook-style demos. */
  initialLoggedIn?: boolean;
  /** Session lifetime; overridable so tests can use a short window. */
  sessionTtlMs?: number;
}) {
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(
    () => initialLoggedIn || readSession() !== null,
  );
  // Kept in a ref so the expiry effect doesn't need to re-run when it changes.
  const ttlRef = useRef(sessionTtlMs);
  ttlRef.current = sessionTtlMs;

  // Stable per browser/session — computed once.
  const blueprintId = useMemo(() => getBrowserFingerprint(), []);

  const login = useCallback(() => {
    startSession(ttlRef.current);
    setIsLoggedIn(true);
  }, []);

  const logout = useCallback(() => {
    clearSession();
    setIsLoggedIn(false);
  }, []);

  // While logged in, watch the session's expiry. If it lapses while the user is
  // still on the page (tab visible) we transparently renew the cookie; if they
  // left (tab hidden) we log them out. Returning to a backgrounded tab also
  // re-validates, since background timers are throttled and may fire late.
  useEffect(() => {
    if (!isLoggedIn) return;
    // No persisted session means a seeded/demo login — nothing to expire.
    if (!readSession()) return;

    let timer: ReturnType<typeof setTimeout>;

    const onExpiry = () => {
      if (isPageVisible()) {
        startSession(ttlRef.current); // user still here → renew the session
        arm();
      } else {
        clearSession();
        setIsLoggedIn(false);
      }
    };

    const arm = () => {
      clearTimeout(timer);
      const current = readSession();
      if (!current) {
        setIsLoggedIn(false);
        return;
      }
      timer = setTimeout(onExpiry, Math.max(0, current.expiresAt - Date.now()));
    };

    const onVisibility = () => {
      if (!isPageVisible()) return;
      if (readSession()) {
        arm();
      } else {
        clearSession();
        setIsLoggedIn(false);
      }
    };

    arm();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [isLoggedIn]);

  const value = useMemo<AuthContextValue>(
    () => ({ isLoggedIn, blueprintId, login, logout }),
    [isLoggedIn, blueprintId, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an <AuthProvider>');
  }
  return ctx;
}
