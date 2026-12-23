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

test("the free e-card publishes from the app: no payment, a WhatsApp number, our logo and ads, 100 guests", () => {
  assert.match(studio, /<b>\{PLAN_NAMES\.FREE\}<\/b><span className="st-price">₹0<\/span>/);
  assert.match(studio, /extra > 0 \? "GUESTS" : "FREE"/);
  assert.match(studio, /client\.updateAccount\(name\.trim\(\), \(account\.phone \|\| phone\)\.trim\(\), relation\)/);
  assert.match(studio, /Publish free & get my link/);
  assert.match(studio, /Free card by Dalaillama/);
  assert.match(studio, /const cardFor = \(guest\) => guest\.personalUrl \|\| \(live \? inv\.url : null\)/);
  assert.match(studio, /const room = roomFor\(guests\.length, personal \? Infinity : FREE_GUEST_LIMIT\)/);
});

test("publish is the last step, after the song, guests and video", () => {
  assert.match(studio, /\["guests", "Guests"\], \["video", "Card as video"\], \["publish", "Publish"\], \["rsvps", "RSVPs"\]/);
  assert.match(studio, /MAIN_STEPS = \["design", "couple", "events", "photos", "music", "guests", "video", "publish"\]/);
});

test("a move up opens what it unlocked; unnamed drafts are told apart", async () => {
  const { unlockedTab, cardName } = await import("./plans.js");
  assert.equal(unlockedTab("VIDEO_MUSIC"), "music");
  assert.equal(unlockedTab("VIDEO"), "video");
  assert.equal(unlockedTab("GUESTS"), "guests");
  assert.equal(cardName({}), "Not named yet");
  assert.equal(cardName({ brideName: "Meera", groomName: "Arjun" }), "Meera & Arjun");
  const studio = readFileSync(new URL("./StudioApp.jsx", import.meta.url), "utf8");
  assert.match(studio, /purpose === PaymentPurpose\.UPGRADE\) goTo\(unlockedTab\(chosenPlan\)\)/);
  assert.match(studio, /<b>\{cardName\(i\)\}<\/b>/);
});

test("a free card asks the publisher's name, WhatsApp and relation before it goes live", () => {
  const studio = readFileSync(new URL("./StudioApp.jsx", import.meta.url), "utf8");
  assert.match(studio, /if \(needsAbout\) await client\.updateAccount\(name\.trim\(\), \(account\.phone \|\| phone\)\.trim\(\), relation\)/);
  assert.match(studio, /disabled=\{busy \|\| !handleOk \|\| !relation \|\| !name\.trim\(\)/);
});
