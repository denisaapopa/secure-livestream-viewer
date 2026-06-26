import { act, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../auth/AuthContext';
import { AnalyticsProvider } from '../analytics/AnalyticsContext';
import { VideoGate } from '../components/VideoGate';
import { YT_PLAYER_STATE } from './youtube';
import type { VideoEvent } from '../analytics/types';

/**
 * We mock the YouTube API boundary (`ensureYouTubeApi`) so the tests never touch
 * the network or a real iframe. The fake `Player` captures the `onStateChange`
 * handler the hook registers, letting us drive realistic player behaviour by
 * hand — and `getCurrentTime` reads a mutable `currentTime` so we can simulate a
 * scrub for the seek-detection poll.
 */
let stateChange:
  | ((event: { data: number; target: { getCurrentTime(): number } }) => void)
  | undefined;
let errorHandler: ((event: { data: number }) => void) | undefined;
let currentTime = 0;

vi.mock('./youtube', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./youtube')>();
  return {
    ...actual,
    ensureYouTubeApi: vi.fn(async () => ({
      PlayerState: actual.YT_PLAYER_STATE,
      Player: class {
        constructor(
          _el: unknown,
          opts: {
            events: {
              onReady?: (e: unknown) => void;
              onStateChange?: typeof stateChange;
              onError?: typeof errorHandler;
            };
          },
        ) {
          stateChange = opts.events.onStateChange;
          errorHandler = opts.events.onError;
          opts.events.onReady?.({ target: this });
        }
        getCurrentTime() {
          return currentTime;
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

function fireState(state: number, atSeconds: number) {
  currentTime = atSeconds;
  act(() => stateChange?.({ data: state, target: { getCurrentTime: () => atSeconds } }));
}

function renderViewer(events: VideoEvent[]) {
  render(
    <AuthProvider initialLoggedIn>
      <AnalyticsProvider onTrack={(event) => events.push(event)}>
        <VideoGate />
      </AnalyticsProvider>
    </AuthProvider>,
  );
  return screen.findByTestId('video-player');
}

describe('video interaction tracking', () => {
  afterEach(() => {
    vi.clearAllMocks();
    stateChange = undefined;
    errorHandler = undefined;
    currentTime = 0;
  });

  // Requirement #2: user interactions are tracked correctly.
  it('tracks play and pause events emitted by the player', async () => {
    const events: VideoEvent[] = [];
    await renderViewer(events);
    await waitFor(() => expect(stateChange).toBeDefined());

    fireState(YT_PLAYER_STATE.PLAYING, 5);
    fireState(YT_PLAYER_STATE.PAUSED, 6); // normal playback drift, not a seek

    expect(events.map((e) => e.type)).toEqual(['play', 'pause']);
    expect(events[0]).toMatchObject({ type: 'play', position: 5 });
    expect(events[1]).toMatchObject({ type: 'pause', position: 6 });
  });

  it('detects a seek while paused (no PLAYING re-fire)', async () => {
    const events: VideoEvent[] = [];
    await renderViewer(events);
    await waitFor(() => expect(stateChange).toBeDefined());

    fireState(YT_PLAYER_STATE.PLAYING, 5);
    fireState(YT_PLAYER_STATE.PAUSED, 6);
    // Paused user drags the scrubber — YouTube fires no state change, so only
    // the poll can catch it.
    currentTime = 40;

    await waitFor(() => expect(events.some((e) => e.type === 'seek')).toBe(true));
    expect(events.find((e) => e.type === 'seek')).toMatchObject({
      type: 'seek',
      from: 6,
      position: 40,
    });
  });

  it('reports a seek-while-playing as a seek, not a play', async () => {
    const events: VideoEvent[] = [];
    await renderViewer(events);
    await waitFor(() => expect(stateChange).toBeDefined());

    fireState(YT_PLAYER_STATE.PLAYING, 5);

    // User drags the scrubber while playing: the poll sees the jump...
    currentTime = 40;
    await waitFor(() => expect(events.some((e) => e.type === 'seek')).toBe(true));
    // ...and YouTube then re-fires PLAYING for the resume — which must NOT be
    // logged as a second play.
    fireState(YT_PLAYER_STATE.PLAYING, 40);

    expect(events.filter((e) => e.type === 'play')).toHaveLength(1);
    expect(events.find((e) => e.type === 'seek')).toMatchObject({
      type: 'seek',
      from: 5,
      position: 40,
    });
  });

  it('shows a friendly message when the video is unavailable', async () => {
    const events: VideoEvent[] = [];
    await renderViewer(events);
    await waitFor(() => expect(errorHandler).toBeDefined());

    act(() => errorHandler?.({ data: 100 })); // 100 = removed / private / not found

    expect(await screen.findByRole('alert')).toHaveTextContent(/unavailable/i);
    expect(events).toHaveLength(0); // no playback events for a dead video
  });
});
