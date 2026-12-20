// Run with: node --test apps/creator-ui/src/features/filmEditor/dubs.test.js
import { test } from "node:test";
import assert from "node:assert/strict";
import { isDubActive, lineFit, lipSyncEstimate, playableVersions } from "./dubs.js";

test("the lip-sync estimate covers the spoken lines, or the whole film, at the chosen quality", () => {
  assert.deepEqual(lipSyncEstimate({ scope: "SPOKEN", quality: "STANDARD", filmSeconds: 60, lineSeconds: [2, 0.4, 3] }), { seconds: 7.5, usd: 0.38 });
  assert.deepEqual(lipSyncEstimate({ scope: "WHOLE", quality: "PRO", filmSeconds: 60, lineSeconds: [2] }), { seconds: 60, usd: 5 });
});

test("a translation much longer than its original is flagged before anything is voiced", () => {
  assert.equal(lineFit("Hum bahut khush hain", 2).over, false);
  assert.equal(lineFit("one two three four five six seven eight nine ten eleven twelve", 2).over, true);
  assert.equal(lineFit("", 2).estimate, 0);
});

test("the player offers the newest finished version per language; unfinished ones are working", () => {
  const dubs = [
    { dubId: "3", language: "bn", status: "PROCESSING" },
    { dubId: "2", language: "bn", status: "COMPLETED", videoUrl: "bn-2.mp4" },
    { dubId: "1", language: "bn", status: "COMPLETED", videoUrl: "bn-1.mp4" },
    { dubId: "0", language: "hi", status: "FAILED" },
  ];
  assert.deepEqual(playableVersions(dubs).map((dub) => dub.videoUrl), ["bn-2.mp4"]);
  assert.equal(isDubActive(dubs[0]), true);
  assert.equal(isDubActive(dubs[1]), false);
});
