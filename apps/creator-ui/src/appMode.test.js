// Run with: node --test apps/creator-ui/src/appMode.test.js
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

const store = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
beforeEach(() => { globalThis.localStorage = store(); globalThis.sessionStorage = store(); });
const { afterLoginPath, isWeddingMode, rememberEntry, setAppMode, CREATOR } = await import("./appMode.js");

test("a couple from the wedding page comes back to their invitation after signing in", () => {
  rememberEntry(false, { pathname: "/wedding-cards", search: "?from=wedding" });
  assert.equal(isWeddingMode(), true);
  assert.equal(afterLoginPath(), "/wedding-cards");
  // Remembered once only.
  assert.equal(afterLoginPath(), "/wedding-cards");
});

test("a creator lands on the creator home, and the wedding door can be switched back", () => {
  rememberEntry(false, { pathname: "/", search: "?from=creator" });
  assert.equal(isWeddingMode(), false);
  assert.equal(afterLoginPath(), "/#ideas");
  setAppMode("wedding");
  assert.equal(afterLoginPath(), "/wedding-cards");
  setAppMode(CREATOR);
  assert.equal(isWeddingMode(), false);
});

test("a deep link survives sign-in; an already signed-in visit and odd paths don't redirect anywhere strange", () => {
  rememberEntry(false, { pathname: "/profile", search: "" });
  assert.equal(afterLoginPath(), "/profile");
  rememberEntry(true, { pathname: "/marketing", search: "" });
  assert.equal(afterLoginPath(), "/#ideas");
  sessionStorage.setItem("dl_after_login", "//evil.example");
  assert.equal(afterLoginPath(), "/#ideas");
  rememberEntry(false, { pathname: "/auth/callback", search: "?code=x" });
  assert.equal(afterLoginPath(), "/#ideas");
});

test("a creator with a workspace keeps the full creator app, even after following a wedding link", () => {
  localStorage.setItem("tenantId", "tenant-1");
  rememberEntry(true, { pathname: "/wedding-cards", search: "?from=wedding" });
  assert.equal(isWeddingMode(), false);
  assert.equal(afterLoginPath(), "/#ideas");
});

test("a design picked on dalaillama.in before signing in waits for the Invitations page; junk is ignored", async () => {
  const { pendingDesign, clearPendingDesign } = await import("./appMode.js");
  rememberEntry(false, /** @type {any} */ ({ pathname: "/wedding-cards", search: "?from=wedding&design=royal-jharokha&palette=ruby&via=0c6f1b4e-2d7a-4f53-9a51-3c1d9a7e2b10" }));
  assert.deepEqual(pendingDesign(), { code: "royal-jharokha", palette: "ruby", via: "0c6f1b4e-2d7a-4f53-9a51-3c1d9a7e2b10" });
  clearPendingDesign();
  assert.equal(pendingDesign(), null);
  rememberEntry(false, /** @type {any} */ ({ pathname: "/wedding-cards", search: "?design=<script>&via=not-a-uuid" }));
  assert.equal(pendingDesign(), null);
  rememberEntry(false, /** @type {any} */ ({ pathname: "/wedding-cards", search: "?design=lotus&via=not-a-uuid" }));
  assert.deepEqual(pendingDesign(), { code: "lotus", palette: null, via: null });
});
