// Run with: node --test shared/hooks/staleLogin.test.js
import { test } from "node:test";
import assert from "node:assert/strict";
import { isStaleLogin, recoverStaleLogin } from "./staleLogin.js";

const memory = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };

test("a lost state or verifier, or a used or expired code, is a stale login; other failures are not", () => {
  assert.equal(isStaleLogin({ status: 400, data: "Invalid state - CSRF detected", stale: true }), true);
  assert.equal(isStaleLogin({ status: 400, data: '{"error":"invalid_grant","error_description":"Code not valid"}' }), true);
  assert.equal(isStaleLogin({ status: 500, data: "TypeError: Failed to fetch" }), false);
  assert.equal(isStaleLogin({ status: 401, data: '{"error":"unauthorized_client"}' }), false);
  assert.equal(isStaleLogin(undefined), false);
});

test("a tab that is already signed in just carries on", () => {
  assert.equal(recoverStaleLogin({ storage: memory(), now: 1, signedIn: true }), "resume");
});

test("sign-in restarts once, and a second stale login within two minutes shows the error instead of looping", () => {
  const storage = memory();
  assert.equal(recoverStaleLogin({ storage, now: 1_000_000, signedIn: false }), "retry");
  assert.equal(recoverStaleLogin({ storage, now: 1_060_000, signedIn: false }), "show");
  assert.equal(recoverStaleLogin({ storage, now: 1_000_000 + 121_000, signedIn: false }), "retry");
});
