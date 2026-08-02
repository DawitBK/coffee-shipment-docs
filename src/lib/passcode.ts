const STORAGE_KEY = 'csd_authed';

export function isAuthed(): boolean {
  if (typeof window === 'undefined') return false;
  return window.localStorage.getItem(STORAGE_KEY) === 'true';
}

export function setAuthed(): void {
  window.localStorage.setItem(STORAGE_KEY, 'true');
}

/**
 * Client-side only — the expected passcode ships inside the JS bundle
 * (NEXT_PUBLIC_* env vars are inlined at build time), so this is UX
 * friction, not real access control. That's an accepted tradeoff here:
 * no data ever leaves the device unless she explicitly downloads/shares
 * the finished PDF, so there's nothing server-side for the passcode to
 * actually protect.
 */
export function checkPasscode(input: string): boolean {
  const expected = process.env.NEXT_PUBLIC_APP_PASSCODE;
  if (!expected) return true; // not configured (e.g. local dev) — don't lock out
  return input === expected;
}
