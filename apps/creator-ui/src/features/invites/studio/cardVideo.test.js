// Run with: node --test apps/creator-ui/src/features/invites/studio/cardVideo.test.js
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { captionIdeas, captionsAt, cleanCaptions, nextStart } from "./cardVideo.js";

const inv = { brideName: "Ananya Mehta", groomName: "Kabir Malhotra", events: [{ type: "HALDI", startsAt: "2027-01-21T04:30:00Z" }, { type: "WEDDING", startsAt: "2027-01-22T13:30:00Z" }] };

test("lines are trimmed and clamped like the server, empty ones dropped, six at most", () => {
  const out = cleanCaptions([{ text: "  Hi ", at: -4, for: 40 }, { text: "   ", at: 1, for: 2 }, ...Array(8).fill({ text: "x", at: 1, for: 2 })]);
  assert.deepEqual(out[0], { text: "Hi", at: 0, for: 10 });
  assert.equal(out.length, 6);
});

test("a line shows from its second for its length", () => {
  const c = [{ text: "a", at: 2, for: 3 }];
  assert.deepEqual(captionsAt(c, 1.9), []);
  assert.equal(captionsAt(c, 4.9).length, 1);
  assert.deepEqual(captionsAt(c, 5), []);
});

test("ideas use first names and the wedding's own date; one already used is not offered again", () => {
  assert.deepEqual(captionIdeas(inv).map((i) => i.text), ["You're invited", "Ananya weds Kabir", "Save the date · 22 January", "We can't wait to celebrate with you"]);
  assert.ok(!captionIdeas(inv, [{ text: "You're invited" }]).some((i) => i.text === "You're invited"));
  assert.equal(nextStart([]), 0.5);
  assert.equal(nextStart([{ at: 2, for: 3 }, { at: 8, for: 2 }]), 11);
});

const studio = readFileSync(new URL("./StudioApp.jsx", import.meta.url), "utf8");

test("the video comes with the video plans: a card on a plan moves up to it through Razorpay, never the wallet", () => {
  assert.match(studio, /client\.checkout\(inv\.id, PaymentPurpose\.UPGRADE, "VIDEO"\)/);
  assert.doesNotMatch(studio, /PaymentPurpose\.CARD_VIDEO/);
  assert.match(studio, /sessionStorage\.setItem\(WANT_VIDEO_KEY, "1"\); goTo\("publish"\)/);
  assert.doesNotMatch(studio, /from wallet<\/button>/);
  assert.doesNotMatch(studio, /client\.orderVideo\(/);
});

test("the song upload is a visible button", () => {
  assert.match(studio, /className="st-secondary" disabled=\{busy\} onClick=\{\(\) => fileRef\.current\?\.click\(\)\}>Upload a song/);
});

test("an AI song sent back as data is uploaded like a song file; a hosted link is still imported", () => {
  assert.match(studio, /const song = await songFile\(made\.audioUrl\)/);
  assert.match(studio, /song \? client\.uploadMusic\(inv\.id, song\) : client\.importMusic\(inv\.id, made\.audioUrl\)/);
  assert.match(studio, /\^data:\(audio/);
});

test("the video tab plays the saved song and uploads one in place; venues are searched and picked", () => {
  assert.match(studio, /<VideoSong inv=\{inv\} song=\{song\}/);
  assert.match(studio, /\{song \? "Change song" : "Upload a song \(MP3 \/ M4A\)"\}/);
  assert.match(studio, /<VenueSearch onPick=\{\(v\) => setF\(\{ \.\.\.f, \.\.\.v \}\)\} \/>/);
});

test("the video is made and watched free; paying only unlocks the download", () => {
  assert.match(studio, /Make the video · free/);
  assert.match(studio, /href=\{video\.downloadUrl\}/);
  assert.match(studio, /await load\(\); \} \/\/ the video already made becomes downloadable/);
  assert.match(studio, /We'll email \$\{video\.notifyEmail\} when it's ready/);
});
