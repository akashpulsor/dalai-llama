// Run with: node --test apps/creator-ui/src/utils/soundLayers.test.js
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildVoiceTimeline } from "./voiceTimeline.js";
import { estimateSpokenSeconds, isSoundLayerPending, msToSeconds, placeSoundLayers, secondsToMs, shotPlacement, soundFit } from "./soundLayers.js";

const shots = [
  { id: "a", shotNumber: 1, screenplaySceneId: "s1", durationSeconds: 4 },
  { id: "b", shotNumber: 2, screenplaySceneId: "s1", durationSeconds: 6.5 },
  { id: "c", shotNumber: 3, screenplaySceneId: "s2", durationSeconds: 5 },
];
const timeline = buildVoiceTimeline(shots, []);

test("a layer plays at its shot's start plus its own offset, in film order", () => {
  const placed = placeSoundLayers(timeline, [
    { layerId: "bell", shotId: "c", offsetMs: 1500, durationSeconds: 3.2, included: true },
    { layerId: "cue", shotId: "a", offsetMs: 0, durationSeconds: 10, included: true },
  ]);

  assert.deepEqual(placed.map((p) => [p.layer.layerId, p.start, Number(p.end.toFixed(1))]), [
    ["cue", 0, 10],
    ["bell", 12, 15.2],
  ]);
});

test("switched-off layers stay on the lane, flagged; layers of missing shots are dropped", () => {
  const placed = placeSoundLayers(timeline, [
    { layerId: "off", shotId: "b", offsetMs: 0, durationSeconds: 1, included: false },
    { layerId: "orphan", shotId: "gone", offsetMs: 0, durationSeconds: 1, included: true },
  ]);

  assert.deepEqual(placed.map((p) => [p.layer.layerId, p.included]), [["off", false]]);
});

test("sounds still queued or failed on the worker are not placed", () => {
  const placed = placeSoundLayers(timeline, [
    { layerId: "ready", shotId: "a", status: "COMPLETED", durationSeconds: 1, included: true },
    { layerId: "queued", shotId: "a", status: "QUEUED", included: true },
    { layerId: "failed", shotId: "a", status: "FAILED", included: true },
  ]);

  assert.deepEqual(placed.map((p) => p.layer.layerId), ["ready"]);
  assert.equal(isSoundLayerPending({ status: "PROCESSING" }), true);
  assert.equal(isSoundLayerPending({ status: "FAILED" }), false);
});

test("start times read and parse as seconds", () => {
  assert.equal(msToSeconds(1500), "1.5");
  assert.equal(msToSeconds(0), "0");
  assert.equal(secondsToMs("2.25"), 2250);
  assert.equal(secondsToMs("-1"), null);
  assert.equal(secondsToMs("abc"), null);
});

test("a typed line's length is estimated before it is spoken", () => {
  assert.equal(estimateSpokenSeconds(""), 0);
  assert.equal(estimateSpokenSeconds("Maa aaj main bahut khush hoon"), 2.8);
});

test("sound running past the film's end is an error with the room left; into the next shot is a note", () => {
  const film = { durationSeconds: 20, cuts: [{ shotId: "a", startSeconds: 0, endSeconds: 8 }, { shotId: "b", startSeconds: 8, endSeconds: 20 }] };
  const last = shotPlacement(film, { id: "b" });
  assert.deepEqual(last, { shotStart: 8, shotEnd: 20, filmSeconds: 20 });
  const over = soundFit(last, 2, 30);
  assert.equal(over.level, "error");
  assert.equal(over.room, 10);
  assert.match(over.message, /Shorten it to 10 s/);
  assert.equal(soundFit(last, 2, 5), null);
  assert.equal(soundFit(shotPlacement(film, { id: "a" }), 6, 4).level, "note");
  // No film yet: judged against the shot alone.
  const alone = shotPlacement(null, { id: "a", durationSeconds: 5 });
  assert.equal(soundFit(alone, 1, 6).level, "error");
  assert.equal(soundFit(alone, 1, 0), null);
});

test("delivery cues go in at the cursor, add their pause to the length and stay out of the caption", async () => {
  const { insertCue, captionWords, estimateSpokenSeconds: estimate } = await import("./soundLayers.js");
  assert.deepEqual(insertCue("You are beautiful we make you shine", "[short pause]", 17),
    { text: "You are beautiful [short pause] we make you shine", cursor: 32 });
  assert.equal(insertCue("", "[whispers]").text, "[whispers]");
  assert.equal(captionWords("[whispers] You are beautiful [short pause] , we make you shine."), "You are beautiful, we make you shine.");
  assert.equal(estimate("[whispers] one two"), estimate("one two"));
  assert.equal(estimate("one two [long pause] three"), Math.round((estimate("one two three") + 1.2) * 10) / 10);
  assert.equal(estimate("[laughs]"), 0);
});

test("cast members with a voice are offered first, and a shot's own line and music are flagged", async () => {
  const { castVoices, existingAudioNotes } = await import("./soundLayers.js");
  assert.deepEqual(castVoices([{ displayName: "Meera", clonedVoiceId: "v1" }, { displayName: "No voice" }]),
    [{ providerVoiceId: "v1", displayName: "Meera", cast: true }]);
  const shot = { shotType: "DIALOGUE", scriptLine: "Aaj meri shaadi hai" };
  assert.equal(existingAudioNotes({ kind: "DIALOGUE", shot, dub: { audioUrl: "x" } }).length, 1);
  assert.match(existingAudioNotes({ kind: "DIALOGUE", shot, dub: { audioUrl: "x" } })[0], /voiced into its clip/);
  assert.deepEqual(existingAudioNotes({ kind: "DIALOGUE", shot: { shotType: "ACTION", scriptLine: "She walks in" } }), []);
  assert.equal(existingAudioNotes({ kind: "MUSIC", shot, shotMusic: { signedUrl: "m" }, score: { signedUrl: "s" } }).length, 2);
  assert.deepEqual(existingAudioNotes({ kind: "SOUND_EFFECT", shot, shotMusic: { signedUrl: "m" } }), []);
});

test("a spoken line can be said again in another voice, and its caption placed, sized and coloured", () => {
  const panel = readFileSync(new URL("../components/creator/SoundLayersPanel.jsx", import.meta.url), "utf8");
  assert.match(panel, /aria-label="Said by"/);
  assert.match(panel, /revoiceLayer\(\{ projectId, layerId: layer\.layerId, voiceId \}\)/);
  assert.match(panel, /<CaptionPlacement position=\{layer\.captionPlacement\?\.position/);
});
