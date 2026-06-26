import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { AuthProvider } from './AuthContext';
import { clearSession, readSession, startSession } from './session';
import { AnalyticsProvider } from '../analytics/AnalyticsContext';
import { LoginToggle } from '../components/LoginToggle';
import { VideoGate } from '../components/VideoGate';

/**
 * Exercises the real cookie I/O with real timers. The time-based expiry
 * behaviour (refresh-while-visible vs logout-when-gone) is covered in
 * session-expiry.test.tsx, which fakes timers against an in-memory session.
 */
function renderApp() {
  return render(
    <AuthProvider>
      <AnalyticsProvider>
        <LoginToggle />
        <VideoGate />
      </AnalyticsProvider>
    </AuthProvider>,
  );
}

describe('session persistence (cookie)', () => {
  afterEach(() => clearSession());

  it('restores the logged-in state from a live session cookie on load', () => {
    startSession(60_000); // simulate a session saved on a previous visit
    renderApp();

    expect(screen.getByTestId('video-player')).toBeInTheDocument();
    expect(screen.queryByText(/please log in/i)).not.toBeInTheDocument();
  });

  it('ignores an expired cookie', () => {
    startSession(-1); // already expired
    renderApp();

    expect(screen.getByText(/please log in/i)).toBeInTheDocument();
    expect(readSession()).toBeNull();
  });

  it('writes a cookie on login and clears it on logout', () => {
    renderApp();

    fireEvent.click(screen.getByRole('button', { name: /^log in$/i }));
    expect(readSession()).not.toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /account menu/i }));
    fireEvent.click(screen.getByRole('button', { name: /^log out$/i }));
    expect(readSession()).toBeNull();
  });
});
