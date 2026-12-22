// @ts-check
// A sign-in that comes back to a tab which no longer holds its state: a Keycloak page left open
// from an older attempt, a login finished in another tab, the back button replaying a used code,
// a restored browser session. None of these are attacks, and the person can't do anything about
// "Invalid state", so the callback restarts sign-in once (Keycloak's own session usually makes
// that instant) instead of showing an error.

const RETRY_KEY = "auth_stale_retry_at";
const RETRY_WINDOW_MS = 2 * 60_000;

/**
 * Whether a failed code exchange was only a stale login: our state or verifier is gone, or
 * Keycloak no longer accepts the code (already used or expired: invalid_grant).
 * @param {unknown} error
 */
export const isStaleLogin = (error) => {
  const e = /** @type {{ stale?: boolean, status?: number, data?: unknown }} */ (error || {});
  if (e.stale) return true;
  return e.status === 400 && /invalid_grant/.test(String(e.data || ""));
};

/**
 * What to do with a stale login: carry on if this tab is already signed in, start sign-in again
 * if we haven't just done so, otherwise show the error (so a real fault can't loop forever).
 * @param {{ storage: Pick<Storage, "getItem" | "setItem">, now: number, signedIn: boolean }} at
 * @returns {"resume" | "retry" | "show"}
 */
export const recoverStaleLogin = ({ storage, now, signedIn }) => {
  if (signedIn) return "resume";
  const last = Number(storage.getItem(RETRY_KEY) || 0);
  if (now - last < RETRY_WINDOW_MS) return "show";
  storage.setItem(RETRY_KEY, String(now));
  return "retry";
};
