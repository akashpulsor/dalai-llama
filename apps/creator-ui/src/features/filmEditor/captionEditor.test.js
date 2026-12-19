// Run with: node --test apps/creator-ui/src/features/filmEditor/captionEditor.test.js
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (file) => readFileSync(new URL(file, import.meta.url), "utf8");

test("captions are typed in one card under the film, previewed over it, not in the cramped cut rows", () => {
  const editor = read("./FilmEditor.jsx");
  assert.match(editor, /<CaptionEditor film=\{film\}/);
  assert.match(editor, /<CaptionSample key=\{active\.shotNumber\} text=\{previewCaption\}/);
  assert.match(editor, /showCaptions=\{cuts\.length === 0\}/);
  const list = read("./CutList.jsx");
  assert.doesNotMatch(list, /<input\s+type="text"/);
  assert.match(list, /Add caption/);
  const card = read("./CaptionEditor.jsx");
  assert.match(card, /if \(event\.key === "Enter"\)/);
  assert.match(card, /<CaptionLookPicker/);
});
