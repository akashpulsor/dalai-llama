// Run with: node --test apps/creator-ui/src/components/creator/filmVersions.test.js
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { baseVersionOf, versionLabel } from "./filmVersions.js";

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
  assert.match(read("../../features/filmEditor/FilmEditor.jsx"), /<FilmVersionsBox projectId=\{projectId\} film=\{film\} versions=\{filmVersions\} onView=\{viewFilmVersion\}/);
  assert.match(read("../../features/filmEditor/FilmVersionsBox.jsx"), /<FilmVersionPicker projectId=\{projectId\} film=\{film\} versions=\{versions\} onView=\{onView\} showPublish/);
});

test("the AI editor plans and makes the film's score with the project page's music panel", () => {
  assert.match(read("../../features/filmEditor/FilmEditor.jsx"), /<MusicPlanPanel projectId=\{projectId\} shotsReady \/>/);
});

test("the base film is the first version that finished; a failed or unfinished first join is skipped", () => {
  const versions = [
    { renderId: "c", status: "COMPLETED" },
    { renderId: "b", status: "COMPLETED" },
    { renderId: "a", status: "FAILED" },
  ];
  assert.equal(baseVersionOf(versions).renderId, "b");
  assert.equal(baseVersionOf([{ renderId: "x", status: "QUEUED" }]), null);
  assert.match(versionLabel({ renderId: "b", status: "COMPLETED" }, 2, { renderId: "b" }), /^Base · Version 2$/);
});

test("the AI editor's box shows the base film, starts a version from it, saves and publishes", () => {
  const box = read("../../features/filmEditor/FilmVersionsBox.jsx");
  assert.match(box, /Start from base/);
  assert.match(box, /onView\(base\.renderId\)/);
  assert.match(box, /Save as a new version/);
  assert.match(box, /<PublishToProfileDialog projectId=\{projectId\}/);
});

test("the video page shows the base film and only watches versions; making, saving and publishing them is the AI editor's", () => {
  const bar = read("./FilmAssemblyBar.jsx");
  assert.match(bar, /view\(base\.renderId\)/, "the base film is shown first");
  assert.match(bar, /<FilmVersionPicker [^>]*viewOnly \/>/);
  assert.match(bar, /\{!hasFilm && \(\s*<button[\s\S]*Combine into the base film/, "only the base film is combined here");
  assert.doesNotMatch(bar, /PublishToProfileDialog|handlePublish|Publish to my profile/);
  const picker = read("./FilmVersionPicker.jsx");
  assert.match(picker, /film\?\.renderId && !viewOnly/);
  assert.match(picker, /\{!viewOnly && <label/);
});
