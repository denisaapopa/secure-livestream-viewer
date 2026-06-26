import { describe, expect, it } from 'vitest';
import { binIndex, COVERAGE_BINS } from './coverage';

describe('binIndex', () => {
  it('maps a position to the right bucket of the timeline', () => {
    expect(binIndex(0, 100, 100)).toBe(0);
    expect(binIndex(50, 100, 100)).toBe(50);
    expect(binIndex(99.999, 100, 100)).toBe(99);
  });

  it('clamps the final moment to the last bucket', () => {
    expect(binIndex(100, 100, 100)).toBe(99);
  });

  it('returns -1 for live / unknown durations so callers skip recording', () => {
    expect(binIndex(10, 0)).toBe(-1);
    expect(binIndex(10, Infinity)).toBe(-1);
    expect(binIndex(10, -5)).toBe(-1);
  });

  it('defaults to COVERAGE_BINS buckets', () => {
    expect(binIndex(COVERAGE_BINS / 2, COVERAGE_BINS)).toBe(COVERAGE_BINS / 2);
  });
});
