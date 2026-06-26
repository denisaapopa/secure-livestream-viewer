import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../auth/AuthContext';
import { AnalyticsProvider } from '../analytics/AnalyticsContext';
import { VideoGate } from '../components/VideoGate';

/**
 * A player that never reports ready or error — the IFrame API can do this for a
 * malformed ID or when its script is blocked. The hook's timeout fallback
 * should surface an "unavailable" message instead of spinning on "Loading…".
 */
vi.mock('./youtube', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./youtube')>();
  return {
    ...actual,
    ensureYouTubeApi: vi.fn(async () => ({
      PlayerState: actual.YT_PLAYER_STATE,
      Player: class {
        getCurrentTime() {
          return 0;
        }
        getDuration() {
          return 0;
        }
        getPlaybackRate() {
          return 1;
        }
        destroy() {}
      },
    })),
  };
});

describe('player loading timeout', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('shows an unavailable message if the player never becomes ready', async () => {
    render(
      <AuthProvider initialLoggedIn>
        <AnalyticsProvider>
          <VideoGate />
        </AnalyticsProvider>
      </AuthProvider>,
    );

    // Flush the API promise + player construction, then run past the timeout.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(20_000);
    });

    expect(screen.getByRole('alert')).toHaveTextContent(/unavailable/i);
    expect(screen.queryByText(/loading/i)).not.toBeInTheDocument();
  });
});
