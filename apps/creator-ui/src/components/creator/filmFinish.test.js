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

test("a finished film opens its project in the AI editor's film mode", () => {
  const bar = read("./FilmAssemblyBar.jsx");
  assert.match(bar, /navigate\("\/editor", \{ state: \{ filmProjectId: projectId \} \}\)/);
  assert.match(bar, /Make versions in the AI editor/);
  const page = read("../../pages/PatchEditorPage.jsx");
  assert.match(page, /<FilmEditor initialProjectId=\{location\.state\?\.filmProjectId\}/);
});

test("the film bar and the editor combine through the one hook, with the caption movement", () => {
  assert.match(read("./FilmAssemblyBar.jsx"), /useFilmCombine\(projectId\)/);
  assert.match(read("../../features/filmEditor/FilmEditor.jsx"), /useFilmCombine\(projectId\)/);
  assert.match(read("./FilmFinishOptions.jsx"), /captionMotion: finish\.captionsOn \? finish\.captionMotion \|\| "LOOK" : null/);
});

test("publishing to the profile shows the combined film, and needs one", () => {
  const dialog = read("../showcase/PublishToProfileDialog.jsx");
  assert.match(dialog, /<video src=\{film\.videoUrl\}/);
  assert.match(dialog, /disabled=\{publishState\.isLoading \|\| !playable\}/);
});

test("no caption control is branded after another app", () => {
  assert.doesNotMatch(read("./FilmFinishOptions.jsx") + read("./CaptionLookPicker.jsx"), /instagram/i);
});
