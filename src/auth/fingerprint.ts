/**
 * Lightweight browser "blueprint" (fingerprint) used to identify the session
 * without a real backend. We hash a handful of stable browser signals into a
 * short, opaque id.
 *
 * NOTE: this is a demo stand-in for a server-issued user/session id — it's not
 * cryptographic, not guaranteed unique, and trivially spoofable. In production
 * the id would come from the authenticated session, not the client.
 */
export function getBrowserFingerprint(): string {
  if (typeof navigator === 'undefined') return '0000000';

  const signals = [
    navigator.userAgent,
    navigator.language,
    (navigator.languages ?? []).join(','),
    // platform is deprecated but still widely populated and stable.
    navigator.platform,
    String(navigator.hardwareConcurrency ?? ''),
    typeof screen !== 'undefined'
      ? `${screen.width}x${screen.height}x${screen.colorDepth}`
      : '',
    Intl.DateTimeFormat().resolvedOptions().timeZone ?? '',
    String(new Date().getTimezoneOffset()),
  ].join('|');

  return hashToId(signals);
}

/** FNV-1a 32-bit hash → uppercase base36, for a compact human-readable id. */
function hashToId(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36).toUpperCase().padStart(7, '0');
}
