import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { AuthProvider } from '../auth/AuthContext';
import { clearSession } from '../auth/session';
import { AnalyticsProvider } from '../analytics/AnalyticsContext';
import { LoginToggle } from './LoginToggle';
import { VideoGate } from './VideoGate';

function renderApp(initialLoggedIn = false) {
  return render(
    <AuthProvider initialLoggedIn={initialLoggedIn}>
      <AnalyticsProvider>
        <LoginToggle />
        <VideoGate />
      </AnalyticsProvider>
    </AuthProvider>,
  );
}

describe('VideoGate — access control', () => {
  afterEach(() => clearSession()); // login clicks persist a cookie; isolate tests


  // Requirement #1: unauthenticated users cannot view the video.
  it('hides the player and shows a login prompt when logged out', () => {
    renderApp(false);

    expect(screen.getByText(/please log in/i)).toBeInTheDocument();
    expect(screen.queryByTestId('video-player')).not.toBeInTheDocument();
  });

  it('shows the player and hides the prompt once logged in', () => {
    renderApp(true);

    expect(screen.getByTestId('video-player')).toBeInTheDocument();
    expect(screen.queryByText(/please log in/i)).not.toBeInTheDocument();
  });

  it('toggles access as the user logs in and back out', async () => {
    const user = userEvent.setup();
    renderApp(false);

    await user.click(screen.getByRole('button', { name: /^log in$/i }));
    expect(screen.getByTestId('video-player')).toBeInTheDocument();

    // Log out lives in the avatar dropdown.
    await user.click(screen.getByRole('button', { name: /account menu/i }));
    await user.click(screen.getByRole('button', { name: /^log out$/i }));
    expect(screen.queryByTestId('video-player')).not.toBeInTheDocument();
    expect(screen.getByText(/please log in/i)).toBeInTheDocument();
  });

  it('logs in from the gate call-to-action button', async () => {
    const user = userEvent.setup();
    renderApp(false);

    await user.click(screen.getByRole('button', { name: /log in to watch/i }));
    expect(screen.getByTestId('video-player')).toBeInTheDocument();
  });
});
