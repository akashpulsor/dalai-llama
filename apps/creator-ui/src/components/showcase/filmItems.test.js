// @ts-nocheck
// Run with: node --test apps/creator-ui/src/components/showcase/filmItems.test.js
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { filmOnProfile, filmPath, latestPerChannel, versionsOnProfile } from "./filmItems.js";

const read = (file) => readFileSync(new URL(file, import.meta.url), "utf8");

test("a version's showcase path names it; the project's film has none", () => {
  assert.equal(filmPath("p1", "profile"), "/tenants/me/showcase/projects/p1/profile");
  assert.equal(filmPath({ projectId: "p1", renderId: "r9" }, "youtube-kit"), "/tenants/me/showcase/projects/p1/youtube-kit?renderId=r9");
  assert.equal(filmPath({ projectId: "p1" }, "profile"), "/tenants/me/showcase/projects/p1/profile");
});

test("versions on the profile are their own items, apart from the project's film", () => {
  const items = [
    { id: "a", sourceProjectId: "p1", sourceRenderId: null, status: "LIVE" },
    { id: "b", sourceProjectId: "p1", sourceRenderId: "r1", status: "LIVE" },
    { id: "c", sourceProjectId: "p1", sourceRenderId: "r2", status: "REMOVED" },
    { id: "d", sourceProjectId: "p2", sourceRenderId: "r3", status: "LIVE" },
  ];
  assert.equal(filmOnProfile(items, "p1"), true);
  assert.equal(filmOnProfile(items, "p2"), false, "only a version of p2 is on the profile, not its film");
  assert.deepEqual(versionsOnProfile(items, "p1").map((i) => i.id), ["b"]);
});

test("the newest attempt per channel is where a film stands", () => {
  const jobs = [{ id: 3, connectionId: "x" }, { id: 2, connectionId: "y" }, { id: 1, connectionId: "x" }];
  assert.deepEqual(latestPerChannel(jobs).map((j) => j.id), [3, 2]);
});

test("the editor publishes the version on screen; the profile shares each version to YouTube with its id", () => {
  assert.match(read("../../features/filmEditor/FilmVersionsBox.jsx"), /<PublishToProfileDialog projectId=\{projectId\} version=\{film\}/);
  assert.match(read("./PublishToProfileDialog.jsx"), /renderId: version\.renderId/);
  assert.match(read("./PlatformFilmsCard.jsx"), /renderId: item\.sourceRenderId/);
  assert.match(read("./PublishToShowcaseDialog.jsx"), /<PublishCard projectId=\{projectId\} renderId=\{renderId\}/);
  assert.match(read("../outreach/YouTubePanel.jsx"), /renderId: renderId && film\.projectId === projectId \? renderId : null/);
});
