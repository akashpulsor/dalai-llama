// Run with: node --test apps/creator-ui/src/features/filmEditor/cuts.test.js
import { test } from "node:test";
import assert from "node:assert/strict";
import { burnedCaption, captionLookChanged, captionsToBurn, changedSinceJoin, clock, cutAt, cutsOf, lineLook } from "./cuts.js";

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

test("captions to burn are the typed ones the film does not show yet, and a changed look shows", () => {
  const made = { captionStyle: "REEL", captionFont: null, captionMotion: "LOOK", captions: [{ shotNumber: 1, text: "Haldi" }] };
  const finish = { captionsOn: true, captionStyle: "REEL", captionFont: null, captionMotion: "LOOK", lines: ["Haldi", "Mehendi", ""] };
  assert.deepEqual(captionsToBurn(made, finish), [2]);
  assert.equal(burnedCaption(made, 1), "Haldi");
  assert.equal(captionLookChanged(made, finish), false);
  assert.equal(captionLookChanged(made, { ...finish, captionMotion: "POP" }), true);
  // Turning captions off un-burns every line the film carries.
  assert.deepEqual(captionsToBurn(made, { ...finish, captionsOn: false }), [1]);
});

test("a shot's caption can have its own look; changing it marks the shot to burn again", () => {
  const made = { captionStyle: "REEL", captions: [{ shotNumber: 1, text: "Haldi", style: null, font: null }] };
  const finish = { captionsOn: true, captionStyle: "REEL", captionFont: null, lines: ["Haldi"], looks: [{ style: "ELEGANT", font: "GREAT_VIBES" }] };
  assert.deepEqual(lineLook(finish, 0), { style: "ELEGANT", font: "GREAT_VIBES", position: null, size: null, colour: null, own: true });
  assert.deepEqual(lineLook({ ...finish, looks: [] }, 0), { style: "REEL", font: null, position: null, size: null, colour: null, own: false });
  assert.deepEqual(captionsToBurn(made, finish), [1]);
  assert.deepEqual(captionsToBurn(made, { ...finish, looks: [{ style: null, font: null }] }), []);
});

test("a caption can be placed anywhere and sized, and a moved or resized caption needs a recombine", async () => {
  const { placementClass, sizeScale, captionsToBurn, lineLook } = await import("./cuts.js");
  assert.match(placementClass("TOP_LEFT"), /top-\[6%\].*items-start/);
  assert.match(placementClass("MIDDLE"), /top-1\/2.*items-center/);
  assert.match(placementClass(null), /bottom-\[18%\]/);
  assert.equal(sizeScale("XL"), 1.6);
  assert.equal(sizeScale(null), 1);
  const film = { captions: [{ text: "Join us", shotNumber: 1, position: "TOP" }] };
  const finish = { captionsOn: true, lines: ["Join us"], looks: [{ position: "TOP" }] };
  assert.deepEqual(captionsToBurn(film, finish), []);
  assert.deepEqual(captionsToBurn(film, { ...finish, looks: [{ position: "TOP", size: "LARGE" }] }), [1]);
  assert.equal(lineLook({ ...finish, captionStyle: "ELEGANT" }, 0).position, "TOP");
});

test("a caption's colour is its own choice and a new colour needs a recombine", async () => {
  const { captionsToBurn, CAPTION_COLOURS } = await import("./cuts.js");
  const film = { captions: [{ text: "Join us", shotNumber: 1, colour: "#FFD166" }] };
  assert.deepEqual(captionsToBurn(film, { captionsOn: true, lines: ["Join us"], looks: [{ colour: "#FFD166" }] }), []);
  assert.deepEqual(captionsToBurn(film, { captionsOn: true, lines: ["Join us"], looks: [{ colour: "#E63946" }] }), [1]);
  assert.ok(CAPTION_COLOURS.every((option) => option.value === null || /^#[0-9A-F]{6}$/.test(option.value)));
});
