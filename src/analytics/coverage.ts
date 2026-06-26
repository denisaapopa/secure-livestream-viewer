/** Number of buckets the video timeline is split into for the "most played" chart. */
export const COVERAGE_BINS = 100;

/**
 * Which coverage bucket a playback position falls into. Pure + testable.
 * Returns -1 when there's no meaningful duration (e.g. a live stream reports 0
 * or Infinity), so callers can skip recording.
 */
export function binIndex(
  position: number,
  duration: number,
  bins: number = COVERAGE_BINS,
): number {
  if (!Number.isFinite(duration) || duration <= 0) return -1;
  const fraction = position / duration;
  if (!Number.isFinite(fraction) || fraction < 0) return -1;
  return Math.min(bins - 1, Math.floor(fraction * bins));
}
