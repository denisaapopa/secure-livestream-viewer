import { useEffect, useRef, useState } from 'react';
import {
  describeYouTubeError,
  ensureYouTubeApi,
  YT_PLAYER_STATE,
  type YTPlayer,
} from './youtube';

export interface YouTubePlayerHandlers {
  onPlay?: (positionSeconds: number) => void;
  onPause?: (positionSeconds: number) => void;
  onSeek?: (fromSeconds: number, toSeconds: number) => void;
  /** Fires each poll tick while playing — used to build the watch histogram. */
  onProgress?: (positionSeconds: number, durationSeconds: number) => void;
}

/** A jump beyond this much *more than expected playback* counts as a seek. */
const SEEK_THRESHOLD_SECONDS = 1.5;
const POLL_INTERVAL_MS = 300;
/**
 * If the player neither becomes ready nor errors within this window, we assume
 * it's unavailable (malformed ID, blocked script, network) and surface a message
 * rather than spinning on "Loading…" forever.
 */
const READY_TIMEOUT_MS = 8000;
/**
 * After a seek, YouTube re-emits PLAYING even though the user didn't press play.
 * A PLAYING that lands within this window of a detected seek is treated as a
 * resume, not a fresh play, so we don't double-log it.
 */
const SEEK_RESUME_WINDOW_MS = 800;

/**
 * Owns the lifecycle of a single YouTube player and translates its raw state
 * into the play / pause / seek events the rest of the app cares about.
 *
 * The IFrame API has no seek event, so we detect one by comparing the observed
 * position against where playback *should* be by now — `lastTime` plus the wall
 * time elapsed since we last sampled, scaled by the current playback rate. A gap
 * beyond the threshold is a real scrub. Using elapsed wall time (rather than a
 * raw delta between samples) means a delayed/throttled poll or a paused tab
 * doesn't masquerade as a seek, and pausing → waiting → resuming reports the
 * correct position.
 *
 * Handlers are read through a ref so callers can pass fresh closures every
 * render without tearing down and rebuilding the player.
 */
export function useYouTubePlayer(
  videoId: string,
  handlers: YouTubePlayerHandlers,
) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setReady(false);
    setError(null);
    let player: YTPlayer | null = null;
    let pollId: ReturnType<typeof setInterval> | undefined;

    let lastTime = 0;
    let lastTs = Date.now();
    let isPlaying = false; // is playback advancing (false while paused/buffering)
    let pausedByUser = false; // last stop was an explicit pause (vs. a buffer)
    let started = false;
    let lastSeekAt = -Infinity;

    // Fallback: if the player never reports ready or error (malformed ID,
    // blocked script, dead network), don't spin on "Loading…" forever.
    const readyTimer = setTimeout(() => {
      if (!cancelled) setError('This video appears to be unavailable.');
    }, READY_TIMEOUT_MS);

    /**
     * Record a freshly observed position and report whether it was a seek.
     * Shared by the poll and the state-change handler so there's a single
     * source of truth for "did the playhead jump?".
     */
    const sample = (position: number): boolean => {
      const now = Date.now();
      const rate = player?.getPlaybackRate?.() ?? 1;
      const elapsed = ((now - lastTs) / 1000) * rate;
      const expected = isPlaying ? lastTime + elapsed : lastTime;
      const from = lastTime;

      lastTime = position;
      lastTs = now;

      const seeked =
        started && Math.abs(position - expected) > SEEK_THRESHOLD_SECONDS;
      if (seeked) {
        lastSeekAt = now;
        handlersRef.current.onSeek?.(from, position);
      }
      return seeked;
    };

    ensureYouTubeApi().then((YT) => {
      if (cancelled || !containerRef.current) return;

      player = new YT.Player(containerRef.current, {
        videoId,
        events: {
          onReady: () => {
            clearTimeout(readyTimer);
            if (!cancelled) setReady(true);
          },
          onError: (event) => {
            clearTimeout(readyTimer);
            if (!cancelled) setError(describeYouTubeError(event.data));
          },
          onStateChange: (event) => {
            const position = event.target.getCurrentTime();
            const seeked = sample(position);
            const isResume =
              seeked || Date.now() - lastSeekAt < SEEK_RESUME_WINDOW_MS;

            if (event.data === YT_PLAYER_STATE.PLAYING) {
              const wasPausedByUser = pausedByUser;
              pausedByUser = false;
              isPlaying = true;
              if (!started) {
                started = true;
                handlersRef.current.onPlay?.(position);
              } else if (wasPausedByUser && !isResume) {
                // Genuine resume after a user pause — not a buffer or a seek.
                handlersRef.current.onPlay?.(position);
              }
            } else if (event.data === YT_PLAYER_STATE.PAUSED) {
              isPlaying = false;
              pausedByUser = true;
              if (!seeked) handlersRef.current.onPause?.(position);
            } else if (event.data === YT_PLAYER_STATE.BUFFERING) {
              // Freeze the expected position so buffering can't look like a seek.
              isPlaying = false;
            }
          },
        },
      });

      pollId = setInterval(() => {
        if (!player) return;
        const pos = player.getCurrentTime();
        sample(pos);
        if (isPlaying) {
          handlersRef.current.onProgress?.(pos, player.getDuration());
        }
      }, POLL_INTERVAL_MS);
    });

    return () => {
      cancelled = true;
      clearTimeout(readyTimer);
      if (pollId) clearInterval(pollId);
      player?.destroy?.();
    };
  }, [videoId]);

  return { containerRef, ready, error };
}
