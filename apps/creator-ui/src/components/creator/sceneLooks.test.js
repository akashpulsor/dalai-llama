import test from "node:test";
import assert from "node:assert/strict";
import { groupSceneLooks, lookKey } from "./sceneLooks.js";

const rows = [
  { sceneId: "s2", sceneNumber: 2, sceneSlug: "pheras", characterId: null, characterName: null, value: "sacred fire", source: "PLANNED" },
  { sceneId: "s2", sceneNumber: 2, sceneSlug: "pheras", characterId: "bride", characterName: "Priya", value: "red silk saree, full bridal jewellery", source: "PLANNED" },
  { sceneId: "s1", sceneNumber: 1, sceneSlug: "haldi", characterId: null, characterName: null, value: null, source: null },
  { sceneId: "s1", sceneNumber: 1, sceneSlug: "haldi", characterId: "bride", characterName: "Priya", value: "my grandmother's yellow saree", source: "CREATOR" },
  { sceneId: "s1", sceneNumber: 1, sceneSlug: "haldi", characterId: "mother", characterName: "Uma", value: "yellow cotton saree, no jewellery", source: "PLANNED" },
];

test("one card per scene, in scene order, with its details and each person's outfit", () => {
  const scenes = groupSceneLooks(rows);

  assert.deepEqual(scenes.map((s) => s.sceneNumber), [1, 2]);
  assert.deepEqual(scenes[0].details, { characterId: null, name: null, value: "", source: null, outfitPhotoUrl: null });
  assert.deepEqual(scenes[0].people.map((p) => [p.name, p.value, p.source]), [
    ["Priya", "my grandmother's yellow saree", "CREATOR"],
    ["Uma", "yellow cotton saree, no jewellery", "PLANNED"],
  ]);
  assert.equal(scenes[1].details.value, "sacred fire");
});

test("no rows (no shots yet) is no cards", () => {
  assert.deepEqual(groupSceneLooks(undefined), []);
  assert.deepEqual(groupSceneLooks([]), []);
});

test("a person's line and the details line of one scene never share a key", () => {
  assert.notEqual(lookKey("s1", "bride"), lookKey("s1", null));
  assert.equal(lookKey("s1", null), "s1:details");
});

test("an outfit given only as a photo keeps its photo link and an empty line of words", () => {
  const [haldi] = groupSceneLooks([
    { sceneId: "s1", sceneNumber: 1, characterId: "bride", characterName: "Priya", value: null, source: "CREATOR",
      outfitPhotoUrl: "https://media.example/outfits/priya.jpg" },
  ]);
  assert.equal(haldi.people[0].outfitPhotoUrl, "https://media.example/outfits/priya.jpg");
  assert.equal(haldi.people[0].value, "");
});
