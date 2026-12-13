// Run with: node --test apps/creator-ui/src/components/invitations/weddingVideoBrief.test.js
import { test } from "node:test";
import assert from "node:assert/strict";
import { platformDirection, weddingVideoBrief } from "./weddingVideoBrief.js";

test("the brief asks for one complete film with the card's details", () => {
  const brief = weddingVideoBrief({ bride: "Riya", groom: "Arjun", date: "24 December 2026", city: "Pune", functions: "Haldi, Wedding" });
  assert.match(brief, /One complete AI wedding invitation film for Riya & Arjun/);
  assert.match(brief, /not in separate parts/);
  assert.match(brief, /Wedding date: 24 December 2026\./);
  assert.match(brief, /Functions to show, in this order: Haldi, Wedding\./);
  assert.doesNotMatch(brief, /undefined|Couple's wishes|Target platforms/);
  assert.match(weddingVideoBrief({ bride: "Riya", platforms: ["Instagram Reel"] }), /Target platforms: Instagram Reel\. Deliver in 9:16 vertical\./);
});

test("platforms set the shape the video is delivered in", () => {
  assert.equal(platformDirection(["WhatsApp status", "Instagram Reel"]), "Target platforms: WhatsApp status, Instagram Reel. Deliver in 9:16 vertical.");
  assert.match(platformDirection(["Instagram Reel", "YouTube / TV screen"]), /9:16 vertical and 16:9 wide/);
  assert.equal(platformDirection([]), "");
});
