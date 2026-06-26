import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from './AuthContext';
import { AnalyticsProvider } from '../analytics/AnalyticsContext';
import { LoginToggle } from '../components/LoginToggle';
import { VideoGate } from '../components/VideoGate';

/**
 * Time-based session behaviour, driven by fake timers.
 *
 * We mock the `session` module with an in-memory store keyed off the (faked)
 * clock, rather than a real cookie: jsdom stamps a cookie's creation time from
 * the real clock but checks expiry against the fake clock, so a cookie written
 * after advancing fake time looks instantly expired. The in-memory store keeps
 * the test deterministic and focused on the AuthContext expiry logic.
 */
let store: { expiresAt: number } | null = null;

vi.mock('./session', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./session')>();
  return {
    ...actual,
    readSession: () => (store && store.expiresAt > Date.now() ? { ...store } : (store = null)),
    startSession: (ttl: number = actual.SESSION_TTL_MS) => {
      store = { expiresAt: Date.now() + ttl };
      return { ...store };
    },
    clearSession: () => {
      store = null;
    },
  };
});

function setVisibility(state: DocumentVisibilityState) {
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    get: () => state,
  });
  document.dispatchEvent(new Event('visibilitychange'));
}

function renderApp(sessionTtlMs: number) {
  return render(
    <AuthProvider sessionTtlMs={sessionTtlMs}>
      <AnalyticsProvider>
        <LoginToggle />
        <VideoGate />
      </AnalyticsProvider>
    </AuthProvider>,
  );
}

const TTL = 60_000;

describe('session expiry', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    store = null;
    setVisibility('visible');
  });

  it('refreshes the session on expiry while the user is still on the page', () => {
    setVisibility('visible');
    renderApp(TTL);

    fireEvent.click(screen.getByRole('button', { name: /^log in$/i }));
    const before = store!.expiresAt;

    act(() => {
      vi.advanceTimersByTime(TTL); // reach the original expiry
    });

    // Still on the page → stays logged in, with a renewed (later) expiry.
    expect(screen.getByTestId('video-player')).toBeInTheDocument();
    expect(store).not.toBeNull();
    expect(store!.expiresAt).toBeGreaterThan(before);
  });

  it('logs the user out on expiry once they have left the page', () => {
    renderApp(TTL);

    fireEvent.click(screen.getByRole('button', { name: /^log in$/i }));
    expect(screen.getByTestId('video-player')).toBeInTheDocument();

    setVisibility('hidden'); // user switched tabs / minimised

    act(() => {
      vi.advanceTimersByTime(TTL);
    });

    expect(screen.getByText(/please log in/i)).toBeInTheDocument();
    expect(screen.queryByTestId('video-player')).not.toBeInTheDocument();
    expect(store).toBeNull();
  });
});
