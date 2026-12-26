// @ts-nocheck
// Run with: node --test apps/creator-ui/src/pages/requestsPage.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (file) => readFileSync(new URL(file, import.meta.url), "utf8");

test("creators reach their requests from the menu, not only from Profile", () => {
  const sidebar = read("../layout/Sidebar.jsx");
  assert.match(sidebar, /\{ id: "requests", label: "Requests", icon: Inbox, path: "\/requests" \}/);
  assert.match(read("../routes.jsx"), /path: "requests", element: <RequestsPage \/>/);
});

test("a request card never offers a way to reach the brand outside Dalaillama", () => {
  const page = read("./RequestsPage.jsx");
  assert.doesNotMatch(page, /mailto:/);
  assert.doesNotMatch(page, /brand\.email/);
  assert.doesNotMatch(page, /brand\.phone/);
});
