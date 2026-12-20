// Run with: node --test apps/creator-ui/src/components/creator/filmVersions.test.js
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { versionLabel } from "./filmVersions.js";

const read = (file) => readFileSync(new URL(file, import.meta.url), "utf8");

test("a version is listed by its name, or its number, with when and whether it is published", () => {
  const at = "2026-12-20T12:21:00Z";
  assert.match(versionLabel({ versionName: "Bridal", createdAt: at, status: "COMPLETED", published: true }, 3), /^Bridal · .+ · published$/);
  assert.match(versionLabel({ createdAt: at, status: "PROCESSING" }, 2), /^Version 2 · .+ · joining$/);
  assert.equal(versionLabel({ status: "COMPLETED" }, 1), "Version 1");
});

test("both the project page and the editor pick versions, name them and combine new ones beside the published one", () => {
  const hook = read("./useFilmCombine.js");
  assert.match(hook, /useListFilmVersionsQuery\(projectId/);
  assert.match(hook, /versionName: name/);
  assert.match(read("./FilmAssemblyBar.jsx"), /<FilmVersionPicker projectId=\{projectId\}/);
  assert.match(read("../../features/filmEditor/FilmEditor.jsx"), /<FilmVersionPicker projectId=\{projectId\} film=\{film\} versions=\{filmVersions\} onView=\{viewFilmVersion\} showPublish/);
});

test("the AI editor plans and makes the film's score with the project page's music panel", () => {
  assert.match(read("../../features/filmEditor/FilmEditor.jsx"), /<MusicPlanPanel projectId=\{projectId\} shotsReady \/>/);
});
