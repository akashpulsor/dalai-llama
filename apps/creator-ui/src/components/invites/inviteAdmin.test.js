// @ts-nocheck
// Run with: node --test apps/creator-ui/src/components/invites/inviteAdmin.test.js
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { cardsQuery, coupleOf, kb, ownerOf, progress, tally, uploadsQuery } from "./inviteAdmin.js";

const read = (file) => readFileSync(new URL(file, import.meta.url), "utf8");

test("the cards list asks for every card unless narrowed to live or drafts", () => {
  assert.equal(cardsQuery("ALL"), "?limit=300");
  assert.equal(cardsQuery("PUBLISHED"), "?limit=300&status=PUBLISHED");
  assert.equal(cardsQuery("DRAFT"), "?limit=300&status=DRAFT");
});

test("uploads: songs are asked of the server, both photo kinds come with everything", () => {
  assert.equal(uploadsQuery("MUSIC"), "?limit=300&kind=MUSIC");
  assert.equal(uploadsQuery("PHOTOS"), "?limit=300");
  assert.equal(uploadsQuery("ALL"), "?limit=300");
});

test("how far a card got, in the studio's order", () => {
  assert.equal(progress({ status: "PUBLISHED" }).label, "Live");
  assert.equal(progress({ status: "DRAFT", brideName: " ", groomName: "R" }).label, "Draft · no names yet");
  assert.equal(progress({ status: "DRAFT", brideName: "P", groomName: "R", functions: 0 }).label, "Draft · names only");
  assert.equal(progress({ status: "DRAFT", brideName: "P", groomName: "R", functions: 1, photos: 0 }).label, "Draft · no photo");
  assert.equal(progress({ status: "DRAFT", brideName: "P", groomName: "R", functions: 1, photos: 2 }).label, "Draft · nearly done");
  assert.equal(progress({ status: "TAKEN_DOWN" }).tone, "off");
});

test("the maker shows their name, relation and phone; a guest's made-up email is left out", () => {
  assert.equal(ownerOf({ guest: true, phone: "9876543210", email: "guest-1@guests.dalaillama.in" }), "9876543210");
  assert.equal(ownerOf({ name: "Asha", relation: "BRIDE", email: "a@b.com" }), "Asha · bride · a@b.com");
  assert.equal(ownerOf({ guest: true, email: "guest-2@guests.dalaillama.in" }), "guest, no contact");
  assert.equal(ownerOf(null), "—");
});

test("names, sizes and the summary line", () => {
  assert.equal(coupleOf({ brideName: "Priya", groomName: "Rahul" }), "Priya & Rahul");
  assert.equal(coupleOf({}), "(no names)");
  assert.equal(kb(5772153), "5.5 MB");
  assert.equal(kb(142438), "139 KB");
  assert.deepEqual(tally([{ status: "PUBLISHED", brideName: "a", groomName: "b", photos: 1, songs: 0 }, { status: "DRAFT", photos: 0, songs: 1 }]),
    { total: 2, live: 1, named: 1, withPhotos: 1, withSong: 1 });
});

test("the ops page carries the Cards and Uploads tabs, reading the ops admin API", () => {
  const page = read("../../pages/AdminOpsPage.jsx");
  assert.match(page, /\{ key: "invite-cards", label: "Cards", component: <InviteCardsTab \/> \}/);
  assert.match(page, /\{ key: "invite-uploads", label: "Uploads", component: <InviteUploadsTab \/> \}/);
  const api = read("../../api/inviteAdminEndpoints.js");
  assert.match(api, /opsAdminUrl\(`\/invites\/cards\$\{cardsQuery\(status\)\}`\)/);
  assert.match(api, /opsAdminUrl\(`\/invites\/uploads\$\{uploadsQuery\(kind\)\}`\)/);
  assert.match(read("./InviteAdminTabs.jsx"), /<audio controls preload="none" src=\{file\.url\}/);
});
