/** Groups pre-production's flat scene-look rows into one card per scene: the moment's details (the
 * row with no characterId) and each person's outfit, in the order the server sent them. */
export function groupSceneLooks(rows) {
  const scenes = new Map();
  for (const row of rows || []) {
    if (!scenes.has(row.sceneId)) {
      scenes.set(row.sceneId, {
        sceneId: row.sceneId,
        sceneNumber: row.sceneNumber,
        sceneSlug: row.sceneSlug,
        details: null,
        people: [],
      });
    }
    const scene = scenes.get(row.sceneId);
    const entry = { characterId: row.characterId || null, name: row.characterName || null, value: row.value || "", source: row.source || null,
      outfitPhotoUrl: row.outfitPhotoUrl || null };
    if (entry.characterId) scene.people.push(entry);
    else scene.details = entry;
  }
  return [...scenes.values()].sort((a, b) => (a.sceneNumber ?? 0) - (b.sceneNumber ?? 0));
}

/** A key for one editable line: a person in a scene, or the scene's details. */
export function lookKey(sceneId, characterId) {
  return `${sceneId}:${characterId || "details"}`;
}
