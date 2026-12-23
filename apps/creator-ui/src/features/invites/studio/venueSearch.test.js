import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pinOf, pinUrl, placeSearchUrl, venuesFrom } from "./venueSearch.js";

const place = (name, extra = {}, coords = [77.1705891, 28.5954911]) => ({ geometry: { coordinates: coords }, properties: { name, countrycode: "IN", ...extra } });

test("searches only once there is enough to search, kept to India", () => {
  assert.equal(placeSearchUrl("Ta"), null);
  assert.match(placeSearchUrl("Taj Palace"), /photon\.komoot\.io\/api\/\?q=Taj%20Palace&limit=6&lang=en&bbox=68,6,98,37/);
});

test("a result fills the name, the address and an exact pin; foreign and repeated places are dropped", () => {
  const venues = venuesFrom({ features: [
    place("Taj Palace Hotel", { street: "Abai Marg", city: "New Delhi", state: "Delhi", postcode: "110021" }),
    place("Taj Palace Hotel", { street: "Abai Marg", city: "New Delhi", state: "Delhi", postcode: "110021" }),
    place("Taj Palace", { countrycode: "PK", city: "Bahawalpur" }),
    place("Delhi", { city: "Delhi", state: "Delhi" }),
  ] });
  assert.deepEqual(venues[0], { venueName: "Taj Palace Hotel", venueAddress: "Abai Marg, New Delhi, Delhi, 110021", mapUrl: pinUrl(28.5954911, 77.1705891) });
  assert.equal(venues.length, 2);
  assert.equal(venues[1].venueAddress, "");
});

test("the card's map shows the picked spot itself", () => {
  assert.equal(pinOf(pinUrl(28.59, 77.17)), "28.59,77.17");
  assert.equal(pinOf("https://maps.app.goo.gl/abc"), null);
  const view = readFileSync(new URL("./InviteView.jsx", import.meta.url), "utf8");
  assert.match(view, /const where = pinOf\(e\.mapUrl\) \|\| query/);
  const studio = readFileSync(new URL("./StudioApp.jsx", import.meta.url), "utf8");
  assert.match(studio, /<VenueSearch onPick=\{\(v\) => setF\(\{ \.\.\.f, \.\.\.v \}\)\} \/>/);
});
