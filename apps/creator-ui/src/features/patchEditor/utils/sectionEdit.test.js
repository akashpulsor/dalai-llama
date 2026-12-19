// Run with: node --test apps/creator-ui/src/features/patchEditor/utils/sectionEdit.test.js
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { selectionCheck } from "./sectionEdit.js";

const read = (file) => readFileSync(new URL(file, import.meta.url), "utf8");

test("only a 3 to 15 second selection can go to Kling, and the creator is told why not", () => {
  assert.equal(selectionCheck(null).ok, false);
  assert.match(selectionCheck(null).message, /Drag across the timeline/);
  assert.equal(selectionCheck({ inPoint: 1, outPoint: 3 }).ok, false);
  assert.match(selectionCheck({ inPoint: 1, outPoint: 3 }).message, /at least 3/);
  assert.equal(selectionCheck({ inPoint: 0, outPoint: 16 }).ok, false);
  assert.equal(selectionCheck({ inPoint: 2, outPoint: 7.5 }).ok, true);
  assert.equal(selectionCheck({ inPoint: 2, outPoint: 7.5 }).seconds, 5.5);
});

test("the AI edit panel is live, posts to post-production, and the repair picker lists every project", () => {
  const page = read("../../../pages/PatchEditorPage.jsx");
  assert.match(page, /<AiEditPanel locked=\{!entitlements\.editsEnabled\} \/>/);
  assert.doesNotMatch(page, /<ComingSoon>\s*<AiEditPanel/);
  assert.match(read("../../../api/creatorEndpoints.js"), /platformUrl\("\/post-production\/section-edits"\)/);
  assert.doesNotMatch(read("../../../api/creatorEndpoints.js"), /patch-editor\/edits\/generate-async/);
  assert.match(read("../state/PatchEditorProvider.jsx"), /triggerSectionEdit\(/);
  // No project ever reaches VIDEO_GENERATION_COMPLETE, so filtering on it emptied the list.
  assert.doesNotMatch(read("../components/ProjectPickerPanel.jsx"), /\.filter\(\(project\) => project\.status === "VIDEO_GENERATION_COMPLETE"\)/);
});

test("a drag across the timeline selects; new videos start with a selection Kling accepts", () => {
  assert.match(read("../components/Timeline.jsx"), /actions\.setSelection\(Math\.min\(start\.time, time\), Math\.max\(start\.time, time\)\)/);
  assert.match(read("../state/patchEditorReducer.js"), /outPoint: Math\.min\(action\.duration, 5\)/);
});
