/** Leaves the app for Google. Kept in one place so it can be checked, and replaced in tests. */
const GOOGLE_AUTH_PREFIX = 'https://accounts.google.com/';

export function redirectTo(url: string): void {
  // Never follow a redirect target the server could not legitimately have sent.
  if (!url.startsWith(GOOGLE_AUTH_PREFIX)) throw new Error('Unexpected redirect target');
  window.location.assign(url);
}
