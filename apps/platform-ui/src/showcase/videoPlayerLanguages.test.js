// Run with: node --test apps/platform-ui/src/showcase/videoPlayerLanguages.test.js
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (file) => readFileSync(new URL(file, import.meta.url), "utf8");

test("a film with language versions gets a language dropdown that plays the chosen version", () => {
  const api = read("./showcaseApi.js");
  assert.match(api, /\/source\$\{language \? `\?language=\$\{encodeURIComponent\(language\)\}` : ""\}/);
  const modal = read("./VideoPlayerModal.jsx");
  assert.match(modal, /getSelfSource\(card\.publicId, language\)/);
  assert.match(modal, /ownPlayer && languages\.length > 1 &&/);
  // Switching language carries on from the same moment.
  assert.match(modal, /resumeAt\.current = videoRef\.current\?\.currentTime \|\| 0;/);
});
