// Run with: node --test apps/creator-ui/src/pages/WeddingCardsPage.test.mjs
// The Invitations page's states (loading, empty, error with Retry) and the boot behind them.
// The page and the real studio are bundled with esbuild and rendered to HTML; only the parts that
// need the app's Redux store and router (the shared API client, the video quote form) are stubbed.
import { test } from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));

const STUBS = {
  "shared-store": `export const api = { injectEndpoints: () => ({ endpoints: { invitesRequest: { initiate: () => () => ({}) } }, useMakeCardMusicMutation: () => [() => ({ unwrap: async () => ({}) })] }) };
    export default { dispatch: () => ({}) };`,
  creatorEndpoints: `export const platformUrl = (p) => "https://api.example.test/v1" + p;`,
  WeddingVideoQuote: `export default function WeddingVideoQuote() { return null; }`,
};

const stubs = {
  name: "stubs",
  setup(b) {
    b.onResolve({ filter: /^@dalaillama\/shared-store$/ }, () => ({ path: "shared-store", namespace: "stub" }));
    b.onResolve({ filter: /creatorEndpoints\.js$/ }, () => ({ path: "creatorEndpoints", namespace: "stub" }));
    b.onResolve({ filter: /WeddingVideoQuote\.jsx$/ }, () => ({ path: "WeddingVideoQuote", namespace: "stub" }));
    b.onLoad({ filter: /.*/, namespace: "stub" }, (a) => ({ contents: STUBS[a.path], loader: "js" }));
    b.onLoad({ filter: /\.css$/ }, () => ({ contents: "", loader: "js" }));
  },
};

const entry = `
  import React from "react";
  import { renderToStaticMarkup } from "react-dom/server";
  export { WeddingCardsView } from ${JSON.stringify(path.join(here, "WeddingCardsPage.tsx"))};
  export { loadStudio, bootStateFor, withTimeout } from ${JSON.stringify(path.join(here, "../features/invites/boot.ts"))};
  export const render = (el) => renderToStaticMarkup(el);
  export { React };
`;

// Written beside the page (and removed) so React loads from the app's own node_modules.
const dir = mkdtempSync(path.join(here, ".wedding-cards-test-"));
const out = path.join(dir, "bundle.mjs");
await build({
  stdin: { contents: entry, resolveDir: here, loader: "js" },
  bundle: true, format: "esm", platform: "node", outfile: out, jsx: "automatic",
  plugins: [stubs], logLevel: "error",
  external: ["react", "react/*", "react-dom", "react-dom/*"],
});
let bundle;
try {
  bundle = await import(pathToFileURL(out).href);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
const { WeddingCardsView, loadStudio, bootStateFor, withTimeout, render, React } = bundle;

const account = { id: "acc-1", email: "asha@example.com", phone: "+919800000000", name: "Asha Rao", walletBalancePaise: 0, creatorUserId: "user-1" };
const template = { code: "lotus", kind: "INVITATION", name: "Lotus", mood: "Soft", description: null, pricePaise: 0, byCreator: false, status: "LIVE",
  spec: { motif: "lotus", fonts: ["Lora", "Lora"], palettes: { rose: ["#7d2a45", "#e8a0b4", "#fffaf5"] } } };
const card = { id: "inv-1", status: "DRAFT", handle: null, url: null, templateCode: "lotus", brideName: "Priya", groomName: "Rahul",
  expiresAt: null, updatedAt: "2026-12-15T10:00:00Z", ownerAccountId: "acc-1" };

const pending = () => new Promise(() => {});
function fakeClient(role, overrides = {}) {
  return {
    role,
    account: async () => account,
    linkCouple: async () => ({ ...account, creatorUserId: null }),
    list: async () => [],
    templates: async () => [template],
    pricing: async () => ({ plansPaise: { LINK: 199900, GUESTS: 299900 }, pricesPaise: {}, minTopUpPaise: 14900 }),
    wallet: pending, openRequests: pending, mailCoupleCode: pending,
    ...overrides,
  };
}

const page = (state, role = "creator") => render(React.createElement(WeddingCardsView, {
  client: fakeClient(role), state, onRetry: () => {}, update: () => {}, onQuoteVideo: () => {},
}));

test("while loading it says so, and the creator still sees the AI wedding video banner", () => {
  const html = page({ kind: "loading" });
  assert.match(html, /role="status"/);
  assert.match(html, /Loading your invitations/);
  assert.match(html, /AI wedding video/);
  assert.match(html, /Quote &amp; send pay link/);
  assert.doesNotMatch(html, /<iframe/);
});

test("an error shows the message and a Retry button", () => {
  const html = page({ kind: "error", message: "Couldn't reach the server. Check your connection and try again." });
  assert.match(html, /role="alert"/);
  assert.match(html, /Couldn&#x27;t reach the server/);
  assert.match(html, /<button[^>]*>Retry<\/button>/);
  assert.doesNotMatch(html, /Loading your invitations/);
});

test("no invitations yet: an empty state with a create button, inside the studio", () => {
  const html = page({ kind: "ready", data: { account, invitations: [], templates: [template], pricing: null } });
  assert.match(html, /No invitations yet/);
  assert.match(html, /<button[^>]*>\+ Create an invitation<\/button>/);
  assert.match(html, /Share designs with your client/);
  assert.doesNotMatch(html, /<iframe/);
});

test("with invitations the list shows them and no empty state", () => {
  const html = page({ kind: "ready", data: { account, invitations: [card], templates: [template], pricing: null } });
  assert.match(html, /Priya &amp; Rahul/);
  assert.doesNotMatch(html, /No invitations yet/);
});

test("a couple sees no creator banner, and is asked for the mailed code when invitations wait under their email", () => {
  const html = page({ kind: "needsEmailCode", message: "There are invitations waiting for raina@example.com." }, "couple");
  assert.doesNotMatch(html, /AI wedding video/);
  assert.match(html, /Your invitations are waiting/);
  assert.match(html, /Email me the code/);
});

test("the boot loads the account, cards, designs and prices; a couple links first", async () => {
  const data = await loadStudio(fakeClient("creator", { list: async () => [card] }));
  assert.equal(data.account.id, "acc-1");
  assert.equal(data.invitations.length, 1);
  assert.equal(data.templates[0].code, "lotus");
  assert.equal(data.pricing.plansPaise.LINK, 199900);

  let linkedWith = "unset";
  await loadStudio(fakeClient("couple", { linkCouple: async (code) => { linkedWith = code; return account; } }), "123456");
  assert.equal(linkedWith, "123456");
});

test("missing prices don't stop the studio; a failed list does", async () => {
  const data = await loadStudio(fakeClient("creator", { pricing: async () => { throw { status: 500, message: "boom" }; } }));
  assert.equal(data.pricing, null);
  await assert.rejects(loadStudio(fakeClient("creator", { list: async () => { throw { status: 503, message: "Service unavailable" }; } })));
});

test("a hung request ends in an error with Retry, not a spinner forever", async () => {
  const hung = loadStudio(fakeClient("creator", { account: pending }));
  const error = await withTimeout(hung, 20).then(() => null, (e) => e);
  assert.equal(error.code, "TIMEOUT");
  const state = bootStateFor(error);
  assert.equal(state.kind, "error");
  assert.match(state.message, /taking too long/);
});

test("server errors and the email-code ask become the right page states", () => {
  assert.deepEqual(bootStateFor({ status: 409, code: "NEEDS_EMAIL_CODE", message: "Enter the code we mail you." }),
    { kind: "needsEmailCode", message: "Enter the code we mail you." });
  assert.equal(bootStateFor({ status: 500, message: "Internal error" }).message, "Couldn't load your invitations. Internal error");
  assert.match(bootStateFor({ status: 0, message: "Unhandled error" }).message, /Couldn't reach the server/);
});
