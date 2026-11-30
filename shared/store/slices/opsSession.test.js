// Run with: node --test shared/store/slices/opsSession.test.js
import { test } from "node:test";
import assert from "node:assert/strict";
import { isOpsGatedUrl, opsSessionExpired, opsSignInUrl } from "./opsSession.js";

const OPS = "https://ops.dalaillama.in";

test("only same-origin ops admin and Loki calls are gated", () => {
  assert.equal(isOpsGatedUrl(`${OPS}/api/v1/internal/admin/tenants/outreach/templates`, OPS), true);
  assert.equal(isOpsGatedUrl(`${OPS}/loki/api/v1/query_range?q=x`, OPS), true);
  assert.equal(isOpsGatedUrl(`${OPS}/api/v1/tenants/me`, OPS), false, "app API: handled by the Keycloak token flow");
  assert.equal(isOpsGatedUrl("https://api.dalaillama.in/api/v1/internal/admin/x", OPS), false, "another host");
  assert.equal(isOpsGatedUrl("/tenants/me/outreach", OPS), false, "relative app path");
  assert.equal(isOpsGatedUrl(`${OPS}/api/v1/internal/administrator`, OPS), false);
  assert.equal(isOpsGatedUrl(undefined, OPS), false);
});

test("the session is expired only when oauth2-proxy says 401/403", async () => {
  assert.equal(await opsSessionExpired(async () => ({ status: 401 })), true);
  assert.equal(await opsSessionExpired(async () => ({ status: 403 })), true);
  assert.equal(await opsSessionExpired(async () => ({ status: 202 })), false);
  assert.equal(await opsSessionExpired(async () => { throw new TypeError("Failed to fetch"); }), false, "an outage never redirects");
});

test("sign-in returns to the same ops screen", () => {
  assert.equal(opsSignInUrl({ pathname: "/admin", search: "?tab=mail", hash: "#brands" }), "/oauth2/start?rd=%2Fadmin%3Ftab%3Dmail%23brands");
});
