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
  rememberPendingDesign(params);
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

// A design a couple picked on dalaillama.in before signing in (?design=<code>&palette=<name>&via=<the
// creator whose design link they opened>). Kept on this device through the sign-in redirect, and
// made into their first card once the Invitations page opens.
const PENDING_DESIGN_KEY = "dl_pending_design";
const CODE_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const PALETTE_RE = /^[a-z0-9 _-]{1,30}$/i;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function rememberPendingDesign(params) {
  const code = params.get("design");
  if (!code || code.length > 50 || !CODE_RE.test(code)) return;
  const palette = params.get("palette");
  const via = params.get("via");
  localStorage.setItem(PENDING_DESIGN_KEY, JSON.stringify({
    code,
    palette: palette && PALETTE_RE.test(palette) ? palette : null,
    via: via && UUID_RE.test(via) ? via : null,
  }));
}

/** The pending design, if any: { code, palette, via }. */
export function pendingDesign() {
  try {
    const value = JSON.parse(localStorage.getItem(PENDING_DESIGN_KEY) || "null");
    return value && typeof value.code === "string" && CODE_RE.test(value.code) ? value : null;
  } catch {
    return null;
  }
}

export const clearPendingDesign = () => localStorage.removeItem(PENDING_DESIGN_KEY);
