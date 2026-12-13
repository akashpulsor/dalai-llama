// @ts-nocheck
// One sign-in, two doors. Someone who came from the wedding invitation page (?from=wedding) uses
// the app in "wedding" mode: only their wedding invitation, no creator onboarding. Anyone else
// (or ?from=creator) gets the creator studio. The choice is remembered on this device, and either
// side can switch.
const MODE_KEY = "dl_app_mode";
const AFTER_LOGIN_KEY = "dl_after_login";

export const WEDDING = "wedding";
export const CREATOR = "creator";

// A creator (someone with a workspace) always gets the full creator app: wedding mode is only for
// couples, so following a wedding link can never hide a creator's studio.
const hasCreatorWorkspace = () => Boolean(localStorage.getItem("tenantId"));
export const appMode = () =>
  (localStorage.getItem(MODE_KEY) === WEDDING && !hasCreatorWorkspace() ? WEDDING : CREATOR);
export const isWeddingMode = () => appMode() === WEDDING;
export const setAppMode = (mode) => localStorage.setItem(MODE_KEY, mode === WEDDING ? WEDDING : CREATOR);

/** Runs once on load, before the sign-in redirect: notes the door they came in by and where they
 * were going, so the sign-in comes back to the same place. */
export function rememberEntry(signedIn, { pathname, search } = window.location) {
  const params = new URLSearchParams(search);
  const from = params.get("from");
  if (from === WEDDING || from === CREATOR) setAppMode(from);
  if (pathname === "/auth/callback") return;
  if (!signedIn) sessionStorage.setItem(AFTER_LOGIN_KEY, pathname);
}

/** Where to go once signed in: where they were going, else the home of their mode. */
export function afterLoginPath() {
  const stored = sessionStorage.getItem(AFTER_LOGIN_KEY);
  sessionStorage.removeItem(AFTER_LOGIN_KEY);
  if (stored && stored.startsWith("/") && !stored.startsWith("//") && stored !== "/") return stored;
  return isWeddingMode() ? "/wedding-cards" : "/#ideas";
}
