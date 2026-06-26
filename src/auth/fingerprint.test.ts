import { describe, expect, it } from 'vitest';
import { getBrowserFingerprint } from './fingerprint';

describe('getBrowserFingerprint', () => {
  it('returns a non-empty, stable id across calls', () => {
    const a = getBrowserFingerprint();
    const b = getBrowserFingerprint();

    expect(a).toBeTruthy();
    expect(a).toMatch(/^[0-9A-Z]+$/); // opaque base36 id
    expect(a).toBe(b); // deterministic for the same browser
  });
});
