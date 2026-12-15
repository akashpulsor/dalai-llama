// Run with: node --test apps/creator-ui/src/components/videoStudio/VideoStudioPanel.hooks.test.mjs
// Opening a shot on the Video tab crashed the page (React error 310): the slow-down break-even query
// sat below the panel's "loading" and "error" returns, so it ran only once the plan had loaded and
// React saw one more hook than in the render before. Every hook must come before those returns.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("./VideoStudioPanel.jsx", import.meta.url), "utf8");

test("the video studio panel calls no hook after its loading and error returns", () => {
  const start = source.indexOf("export default function VideoStudioPanel(");
  const end = source.indexOf("\nfunction StudioShell(", start);
  const body = source.slice(start, end);
  const firstReturn = body.indexOf("if (isLoading) {");
  assert.ok(start >= 0 && end > start && firstReturn > 0, "found the panel and its loading return");
  const after = body.slice(firstReturn);
  const hooks = [...after.matchAll(/\b(use[A-Z]\w*|React\.use[A-Z]\w*)\(/g)].map((m) => m[1]);
  assert.deepEqual(hooks, []);
  assert.match(body.slice(0, firstReturn), /useGetSlowDownBreakEvenQuery\(plan\?\.modelId/);
});
