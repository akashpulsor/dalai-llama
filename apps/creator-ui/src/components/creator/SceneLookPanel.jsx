// @ts-nocheck
import React, { useState } from "react";
import { Shirt } from "lucide-react";
import { useGetSceneLooksQuery, useSetSceneLookMutation } from "../../api/creatorEndpoints.js";
import { groupSceneLooks, lookKey } from "./sceneLooks.js";

/** How each scene must look -- every person's outfit and the details the moment needs -- planned
 * once for the whole film so a haldi has no jewellery and the pheras have full bridal finery.
 * Every shot image and video of a scene follows it. A creator's own line wins; clearing it hands
 * the line back to the plan. */
export default function SceneLookPanel({ projectId }) {
  const { data, isLoading, error } = useGetSceneLooksQuery(projectId, { skip: !projectId });
  const [setSceneLook, { isLoading: saving }] = useSetSceneLookMutation();
  const [drafts, setDrafts] = useState({});
  const [savingKey, setSavingKey] = useState(null);

  const scenes = groupSceneLooks(data);
  if (error || (!isLoading && scenes.length === 0)) return null;

  const save = async (sceneId, characterId, value) => {
    const key = lookKey(sceneId, characterId);
    setSavingKey(key);
    try {
      await setSceneLook({ projectId, sceneId, characterId, value }).unwrap();
      setDrafts((d) => {
        const next = { ...d };
        delete next[key];
        return next;
      });
    } finally {
      setSavingKey(null);
    }
  };

  const line = (scene, entry, label) => {
    const key = lookKey(scene.sceneId, entry.characterId);
    const draft = drafts[key];
    const value = draft ?? entry.value;
    const edited = draft !== undefined && draft !== entry.value;
    return (
      <div key={key} className="mt-2">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[10px] font-extrabold uppercase tracking-wide text-slate-500">{label}</p>
          {entry.source === "CREATOR" ? (
            <span className="text-[10px] font-bold text-amber-300">Yours</span>
          ) : entry.source === "PLANNED" ? (
            <span className="text-[10px] font-bold text-slate-500">Planned</span>
          ) : null}
        </div>
        <textarea
          className="mt-1 w-full rounded-md border border-white/10 bg-black/30 p-2 text-[11px] font-medium text-slate-200"
          rows={2}
          value={value}
          placeholder={entry.characterId ? "What they wear in this scene" : "What this moment needs (and must not show)"}
          onChange={(e) => setDrafts((d) => ({ ...d, [key]: e.target.value }))}
        />
        <div className="mt-1 flex gap-2">
          {edited && (
            <button type="button" className="rounded-md bg-purple-600 px-2.5 py-1 text-[11px] font-bold text-white disabled:opacity-50"
                    disabled={saving} onClick={() => save(scene.sceneId, entry.characterId, draft)}>
              {savingKey === key ? "Saving…" : "Save"}
            </button>
          )}
          {entry.source === "CREATOR" && !edited && (
            <button type="button" className="rounded-md border border-white/15 px-2.5 py-1 text-[11px] font-bold text-slate-300 disabled:opacity-50"
                    disabled={saving} onClick={() => save(scene.sceneId, entry.characterId, "")}>
              Use the plan
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="creator-panel mt-6 p-6">
      <p className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-widest text-purple-300">
        <Shirt size={12} />
        Look of each scene
      </p>
      <p className="mt-0.5 mb-4 text-xs font-medium text-slate-400">
        What everyone wears and what each moment needs, planned for the whole film. Every image and video of a scene follows it — change any line to make it yours.
      </p>
      {isLoading ? (
        <p className="text-xs font-semibold text-slate-500">Planning each scene's look…</p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {scenes.map((scene) => (
            <div key={scene.sceneId} className="rounded-lg border border-white/10 bg-white/[0.03] p-3">
              <p className="text-[11px] font-extrabold text-slate-200">
                Scene {scene.sceneNumber}{scene.sceneSlug ? ` · ${scene.sceneSlug}` : ""}
              </p>
              {scene.people.map((person) => line(scene, person, person.name))}
              {line(scene, scene.details || { characterId: null, value: "", source: null }, "This moment needs")}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
