// Run with: node --test apps/creator-ui/src/pages/briefPageIdeas.test.mjs
// Ideas made on the creator's wallet balance leave the brief unfunded. The ideas list used to be
// skipped until funding, so when the job finished, refetchIdeas() hit a never-started query and
// RTK threw error 38 ("Cannot refetch a query that has not been started yet"): the page crashed.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const page = readFileSync(new URL("./ProjectRequirementPage.jsx", import.meta.url), "utf8");

test("the ideas list loads whether or not the brief is funded", () => {
  const call = page.match(/useListProjectRequirementIdeasQuery\(requirementId, \{([\s\S]*?)\}\)/);
  assert.ok(call, "the brief page lists ideas");
  assert.doesNotMatch(call[1], /isFunded|funded/);
});

test("saved ideas show even when the brief is still unfunded", () => {
  assert.match(page, /\(requirement\.funded \|\| canGenerateOnWallet \|\| ideaOptions\?\.length > 0\) && !lockedResult/);
});
