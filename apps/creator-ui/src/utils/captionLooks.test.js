// Run with: node --test apps/creator-ui/src/utils/captionLooks.test.js
import { test } from "node:test";
import assert from "node:assert/strict";
import { CAPTION_FONTS, CAPTION_STYLES, LOOK_DEFAULT_FONT, resolveCaptionFont } from "./captionLooks.js";

test("a line's own face wins, then the film's, then the look's", () => {
  assert.equal(resolveCaptionFont("REEL", "PACIFICO", "ANTON", "hi").value, "PACIFICO");
  assert.equal(resolveCaptionFont("REEL", null, "ANTON", "hi").value, "ANTON");
  assert.equal(resolveCaptionFont("ELEGANT", null, null, "hi").value, "GREAT_VIBES");
});

test("Hindi script moves to a face that can draw it, handwriting to handwriting", () => {
  assert.equal(resolveCaptionFont("ELEGANT", "GREAT_VIBES", null, "सात जन्मों का साथ").value, "KALAM");
  assert.equal(resolveCaptionFont("REEL", "POPPINS", null, "शुभ विवाह").value, "HIND");
  assert.equal(resolveCaptionFont("REEL", "YATRA_ONE", null, "शुभ विवाह").value, "YATRA_ONE");
  assert.equal(resolveCaptionFont("REEL", "POPPINS", null, "Shubh Vivah").value, "POPPINS");
});

test("every look has a default face that exists", () => {
  const faces = new Set(CAPTION_FONTS.map((font) => font.value));
  for (const style of CAPTION_STYLES) assert.ok(faces.has(LOOK_DEFAULT_FONT[style.value]), style.value);
});
