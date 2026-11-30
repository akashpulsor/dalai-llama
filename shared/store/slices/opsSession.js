// ops.dalaillama.in sits behind oauth2-proxy (Istio ext-authz, a session cookie), not the app's own
// Keycloak token. When that session expires, every ops API call gets a 302 to auth.dalaillama.in;
// a fetch can't follow a cross-origin redirect without CORS, so it fails as a network error
// (FETCH_ERROR) rather than a 401, and the 401 -> login redirect never fires. These helpers spot
// that case and send the whole page through oauth2-proxy's sign-in, back to the same screen.

/** Ops-only endpoints, called same-origin on the ops host (see opsAdminUrl / opsLokiUrl). */
const OPS_PATH = /^\/(api\/v1\/internal\/admin|loki\/api)(\/|$)/;

/**
 * @param {unknown} url  the request URL as the API layer built it
 * @param {string} origin  window.location.origin
 * @returns {boolean} true for an ops endpoint on this same host
 */
export function isOpsGatedUrl(url, origin) {
  if (typeof url !== "string" || !origin || !url.startsWith(origin)) return false;
  return OPS_PATH.test(url.slice(origin.length));
}

/**
 * Asks oauth2-proxy whether the ops session is still alive: /oauth2/auth answers 202 when it is,
 * 401 when it isn't. A network failure here is treated as "not expired", so a real outage never
 * turns into a redirect loop.
 * @param {(input: string, init?: RequestInit) => Promise<{ status: number }>} fetchImpl
 * @returns {Promise<boolean>}
 */
export async function opsSessionExpired(fetchImpl) {
  try {
    const response = await fetchImpl("/oauth2/auth", { credentials: "include", cache: "no-store" });
    return response.status === 401 || response.status === 403;
  } catch {
    return false;
  }
}

/**
 * oauth2-proxy's sign-in, returning to the screen the user was on.
 * @param {{ pathname: string, search: string, hash: string }} location
 * @returns {string}
 */
export function opsSignInUrl(location) {
  return `/oauth2/start?rd=${encodeURIComponent(location.pathname + location.search + location.hash)}`;
}
