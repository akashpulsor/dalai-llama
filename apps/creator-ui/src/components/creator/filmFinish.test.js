// Run with: node --test apps/creator-ui/src/components/creator/filmFinish.test.js
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (file) => readFileSync(new URL(file, import.meta.url), "utf8");

test("the transitions offered are exactly post-production's FilmTransition values", () => {
  const values = [...read("./FilmFinishOptions.jsx").matchAll(/\{ value: "([A-Z_]+)", label: "[^"]+" \}/g)].map((m) => m[1]);
  assert.deepEqual(values, ["CROSSFADE", "DISSOLVE", "DIP_TO_BLACK", "DIP_TO_WHITE", "SLIDE_LEFT", "SLIDE_UP",
    "SMOOTH_LEFT", "WIPE", "CIRCLE_OPEN", "ZOOM_IN", "RADIAL", "BLUR", "PIXELATE", "CUT"]);
});

test("a finished film opens straight in the AI editor", () => {
  const bar = read("./FilmAssemblyBar.jsx");
  assert.match(bar, /navigate\("\/editor", \{ state: \{ assetUrl: film\.videoUrl/);
  assert.match(bar, /Edit in AI editor/);
});

test("no caption control is branded after another app", () => {
  assert.doesNotMatch(read("./FilmFinishOptions.jsx") + read("./CaptionLookPicker.jsx"), /instagram/i);
});
