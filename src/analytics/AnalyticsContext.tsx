import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { VideoEvent } from './types';
import { COVERAGE_BINS, binIndex } from './coverage';

/**
 * Analytics sink.
 *
 * Events are kept in memory and mirrored to the console — no backend, per the
 * brief. Everything funnels through this one `track()` function, so swapping in
 * a real destination later (a queue, an events API, GA…) is a one-line change
 * here and nothing in the components moves. The optional `onTrack` callback is
 * the seam we use to observe emitted events from tests.
 */
interface AnalyticsContextValue {
  events: VideoEvent[];
  /** Per-timeline-bucket play counts, fed by the player's progress poll. */
  coverage: number[];
  track: (event: VideoEvent) => void;
  recordTick: (position: number, duration: number) => void;
  clear: () => void;
}

const AnalyticsContext = createContext<AnalyticsContextValue | null>(null);

export function AnalyticsProvider({
  children,
  onTrack,
}: {
  children: ReactNode;
  onTrack?: (event: VideoEvent) => void;
}) {
  const [events, setEvents] = useState<VideoEvent[]>([]);
  const [coverage, setCoverage] = useState<number[]>(() =>
    new Array(COVERAGE_BINS).fill(0),
  );

  const track = useCallback(
    (event: VideoEvent) => {
      // eslint-disable-next-line no-console -- intentional: the brief allows logging to the console.
      console.info('[analytics]', event.type, event);
      setEvents((prev) => [...prev, event]);
      onTrack?.(event);
    },
    [onTrack],
  );

  // Called on each playback poll tick; builds the "most played" histogram.
  const recordTick = useCallback((position: number, duration: number) => {
    const bin = binIndex(position, duration);
    if (bin < 0) return;
    setCoverage((prev) => {
      const next = prev.slice();
      next[bin] += 1;
      return next;
    });
  }, []);

  const clear = useCallback(() => {
    setEvents([]);
    setCoverage(new Array(COVERAGE_BINS).fill(0));
  }, []);

  const value = useMemo<AnalyticsContextValue>(
    () => ({ events, coverage, track, recordTick, clear }),
    [events, coverage, track, recordTick, clear],
  );

  return (
    <AnalyticsContext.Provider value={value}>
      {children}
    </AnalyticsContext.Provider>
  );
}

export function useAnalytics(): AnalyticsContextValue {
  const ctx = useContext(AnalyticsContext);
  if (!ctx) {
    throw new Error('useAnalytics must be used within an <AnalyticsProvider>');
  }
  return ctx;
}
