// Run with: node --test apps/creator-ui/src/features/invites/studio/guestPlanPrice.test.js
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const studio = readFileSync(new URL("./StudioApp.jsx", import.meta.url), "utf8");

test("the guest tool upsell shows the server's plan price, not a hard-coded one", () => {
  // The guest plan rises from ₹2,999 to ₹3,500 on 1 Jan; only the server knows which applies.
  assert.doesNotMatch(studio, /rupees\(\d{4,}\)/);
  assert.match(studio, /function GuestsTab\(\{[^}]*pricing[^}]*\}\)/);
  assert.match(studio, /guest tool\{pricing\?\.plansPaise\?\.GUESTS \? ` \(\$\{rupees\(pricing\.plansPaise\.GUESTS\)\} plan\)` : ""\}/);
});
