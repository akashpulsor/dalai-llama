// Run with: node --test apps/creator-ui/src/features/filmEditor/captionEditor.test.js
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (file) => readFileSync(new URL(file, import.meta.url), "utf8");

test("captions are typed in one card under the film, previewed over it, not in the cramped cut rows", () => {
  const editor = read("./FilmEditor.jsx");
  assert.match(editor, /<CaptionEditor projectId=\{projectId\} film=\{film\}/);
  assert.match(editor, /<CaptionSample key=\{`\$\{active\.shotNumber\}[^`]*`\} text=\{previewCaption\}/);
  assert.match(editor, /placementClass\(previewLook\.position\)/);
  assert.match(editor, /showCaptions=\{cuts\.length === 0\}/);
  const list = read("./CutList.jsx");
  assert.doesNotMatch(list, /<input\s+type="text"/);
  assert.match(list, /Add caption/);
  const card = read("./CaptionEditor.jsx");
  assert.match(card, /if \(event\.key === "Enter"\)/);
  assert.match(card, /<CaptionLookPicker/);
});

test("the film tab has text captions with their own look, and dialogue & sound per shot", () => {
  const card = read("./CaptionEditor.jsx");
  assert.match(card, /Text captions/);
  assert.match(card, /Dialogue &amp; sound/);
  assert.match(card, /<SoundLayersPanel key=\{cut\.shotId\} projectId=\{projectId\}/);
  assert.match(card, /<CaptionLookPicker\s+inherit/);
  assert.match(read("../../components/creator/FilmFinishOptions.jsx"), /style: finish\.looks\?\.\[index\]\?\.style \|\| null/);
});

test("the player takes the film's own shape, so the caption preview sits on the picture", () => {
  const editor = read("./FilmEditor.jsx");
  assert.match(editor, /aspectRatio: shape \? `\$\{shape\.width\} \/ \$\{shape\.height\}`/);
  assert.match(editor, /onLoadedMetadata=/);
});

test("repair opens a project video by streaming it, as the film tab does, and fetches the file behind it", () => {
  const provider = read("../patchEditor/state/PatchEditorProvider.jsx");
  assert.match(provider, /type: "SOURCE_READY", file: null, url: assetUrl/);
  assert.match(provider, /dispatch\(\{ type: "SOURCE_FILE_READY", file \}\)/);
  assert.match(read("../patchEditor/state/patchEditorReducer.js"), /case "SOURCE_FILE_READY":/);
  assert.match(read("../../pages/PatchEditorPage.jsx"), /const hasVideo = state\.status === "ready" && !!state\.sourceUrl;/);
});

test("dialogue and music are checked against the film's length before they are made", () => {
  const panel = read("../../components/creator/SoundLayersPanel.jsx");
  assert.match(panel, /const draftFit = soundFit\(placement, Number\(startAt\), draftSeconds\);/);
  assert.match(panel, /<FitNote fit=\{draftFit\}/);
});

test("the film tab makes language versions and its player can switch to one", () => {
  const editor = read("./FilmEditor.jsx");
  assert.match(editor, /<LanguageVersions projectId=\{projectId\}/);
  assert.match(editor, /src=\{version\?\.videoUrl \|\| film\.videoUrl\}/);
  const panel = read("./LanguageVersions.jsx");
  assert.match(panel, /Translate the dialogue/);
  assert.match(panel, /Use my own voice/);
  assert.match(panel, /Only where someone speaks/);
  assert.match(read("../../api/creatorEndpoints.js"), /platformUrl\(`\/post-production\/projects\/\$\{projectId\}\/dubs`\)/);
});
