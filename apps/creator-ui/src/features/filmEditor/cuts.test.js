// Run with: node --test apps/creator-ui/src/features/filmEditor/cuts.test.js
import { test } from "node:test";
import assert from "node:assert/strict";
import { changedSinceJoin, clock, cutAt, cutsOf } from "./cuts.js";

const film = {
  sourceVersionIds: ["v1", "v2"],
  cuts: [
    { shotId: "s1", shotNumber: 1, startSeconds: 0, endSeconds: 3 },
    { shotId: "s2", shotNumber: 2, startSeconds: 2.6, endSeconds: 6.6 },
  ],
};
const clips = [{ shotId: "s1", versionId: "v1", videoUrl: "a.mp4" }, { shotId: "s2", versionId: "v9", videoUrl: "b.mp4" }];

test("each cut carries its shot's current clip", () => {
  const cuts = cutsOf(film, clips);
  assert.deepEqual(cuts.map((cut) => cut.clip.videoUrl), ["a.mp4", "b.mp4"]);
  assert.deepEqual(cutsOf({}, clips), []);
});

test("the cut on screen is the last one started; the blend belongs to the incoming shot", () => {
  const cuts = cutsOf(film, clips);
  assert.equal(cutAt(cuts, 1).shotNumber, 1);
  assert.equal(cutAt(cuts, 2.7).shotNumber, 2);
  assert.equal(cutAt([], 1), null);
});

test("a shot re-cut since the join is reported, so the editor can ask to recombine", () => {
  assert.deepEqual(changedSinceJoin(film, clips).map((clip) => clip.shotId), ["s2"]);
  assert.deepEqual(changedSinceJoin({}, clips), []);
});

test("clock reads minutes, seconds and tenths", () => {
  assert.equal(clock(2.6), "0:02.6");
  assert.equal(clock(65.04), "1:05.0");
});
