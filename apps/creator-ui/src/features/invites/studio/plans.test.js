// Run with: node --test apps/creator-ui/src/features/invites/studio/plans.test.js
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ON_SALE, planIncludes, plansAbove, stepUpPaise } from "./plans.js";

const prices = { GUESTS: 149900, VIDEO: 199900, VIDEO_MUSIC: 249900 };

test("the three paid plans are on sale; the earlier link-only plan is not", () => {
  assert.deepEqual(ON_SALE, ["GUESTS", "VIDEO", "VIDEO_MUSIC"]);
});

test("each plan includes the ones below it", () => {
  assert.ok(planIncludes("VIDEO_MUSIC", "GUESTS"));
  assert.ok(planIncludes("VIDEO", "GUESTS"));
  assert.ok(!planIncludes("VIDEO", "VIDEO_MUSIC"));
  assert.ok(!planIncludes("LINK", "GUESTS"));
  assert.ok(!planIncludes("FREE", "GUESTS"));
  assert.ok(!planIncludes(null, "GUESTS"));
});

test("moving up costs the difference, as the server charges it", () => {
  assert.equal(stepUpPaise(prices, "GUESTS", "VIDEO"), 50000);
  assert.equal(stepUpPaise(prices, "VIDEO", "VIDEO_MUSIC"), 50000);
  assert.equal(stepUpPaise(prices, "FREE", "GUESTS"), 149900);
  assert.equal(stepUpPaise(prices, "LINK", "VIDEO"), 50000); // an earlier link card counts as the guest plan
  assert.deepEqual(plansAbove("GUESTS"), ["VIDEO", "VIDEO_MUSIC"]);
  assert.deepEqual(plansAbove("VIDEO_MUSIC"), []);
  assert.deepEqual(plansAbove("FREE"), ON_SALE);
});

const studio = readFileSync(new URL("./StudioApp.jsx", import.meta.url), "utf8");

test("publish sells the plans on sale and a paid card moves up for the difference", () => {
  assert.match(studio, /ON_SALE\.filter\(\(p\) => pricing\?\.plansPaise\?\.\[p\] != null\)/);
  assert.match(studio, /pay\(PaymentPurpose\.UPGRADE, p\)/);
  assert.match(studio, /stepUpPaise\(pricing\.plansPaise, inv\.plan, p\)/);
  assert.doesNotMatch(studio, /setPlan\("LINK"\)/);
});

test("couples make AI songs on the AI song plan, without a wallet; no AI portraits", () => {
  assert.match(studio, /planIncludes\(inv\.plan, "VIDEO_MUSIC"\)/);
  assert.match(studio, /client\.makeSong\(inv\.id,/);
  assert.doesNotMatch(studio, /\["portraits", "AI portraits"\]/);
  assert.doesNotMatch(studio, /function PortraitsTab/);
});
