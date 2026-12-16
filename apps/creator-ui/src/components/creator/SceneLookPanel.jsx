// @ts-nocheck
import React, { useState } from "react";
import { ImagePlus, Shirt, X } from "lucide-react";
import {
  useDeleteSceneOutfitPhotoMutation,
  useGetSceneLooksQuery,
  useSetSceneLookMutation,
  useUploadSceneOutfitPhotoMutation,
} from "../../api/creatorEndpoints.js";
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
  const [uploadOutfitPhoto] = useUploadSceneOutfitPhotoMutation();
  const [deleteOutfitPhoto] = useDeleteSceneOutfitPhotoMutation();
  const [photoKey, setPhotoKey] = useState(null);
  const [photoError, setPhotoError] = useState(null);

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

  const changePhoto = async (sceneId, characterId, file) => {
    const key = lookKey(sceneId, characterId);
    setPhotoKey(key);
    setPhotoError(null);
    try {
      if (file) await uploadOutfitPhoto({ projectId, sceneId, characterId, file }).unwrap();
      else await deleteOutfitPhoto({ projectId, sceneId, characterId }).unwrap();
    } catch (e) {
      setPhotoError({ key, message: e?.data?.message || "The outfit photo could not be saved" });
    } finally {
      setPhotoKey(null);
    }
  };

  const outfitPhoto = (scene, entry) => {
    const key = lookKey(scene.sceneId, entry.characterId);
    const busy = photoKey === key;
    return (
      <div className="mt-1.5 flex items-center gap-2">
        {entry.outfitPhotoUrl ? (
          <>
            <img src={entry.outfitPhotoUrl} alt={`${entry.name}'s outfit`} className="h-14 w-14 rounded-md border border-white/10 object-cover" />
            <button type="button" className="flex items-center gap-1 rounded-md border border-white/15 px-2 py-1 text-[11px] font-bold text-slate-300 disabled:opacity-50"
                    disabled={busy} onClick={() => changePhoto(scene.sceneId, entry.characterId, null)}>
              <X size={11} /> {busy ? "Removing…" : "Remove photo"}
            </button>
          </>
        ) : null}
        <label className={`flex cursor-pointer items-center gap-1 rounded-md border border-white/15 px-2 py-1 text-[11px] font-bold text-slate-300 ${busy ? "opacity-50" : ""}`}>
          <ImagePlus size={11} />
          {busy && !entry.outfitPhotoUrl ? "Uploading…" : entry.outfitPhotoUrl ? "Change photo" : "Upload outfit"}
          <input type="file" accept="image/*" className="hidden" disabled={busy}
                 onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) changePhoto(scene.sceneId, entry.characterId, file); }} />
        </label>
        {photoError?.key === key && <span className="text-[10px] font-semibold text-rose-300">{photoError.message}</span>}
      </div>
    );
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
          placeholder={entry.characterId
            ? (entry.outfitPhotoUrl ? "Dressed exactly as in the photo — add words only if needed" : "What they wear in this scene")
            : "What this moment needs (and must not show)"}
          onChange={(e) => setDrafts((d) => ({ ...d, [key]: e.target.value }))}
        />
        {entry.characterId && outfitPhoto(scene, entry)}
        <div className="mt-1 flex gap-2">
          {edited && (
            <button type="button" className="rounded-md bg-purple-600 px-2.5 py-1 text-[11px] font-bold text-white disabled:opacity-50"
                    disabled={saving} onClick={() => save(scene.sceneId, entry.characterId, draft)}>
              {savingKey === key ? "Saving…" : "Save"}
            </button>
          )}
          {entry.source === "CREATOR" && !edited && !entry.outfitPhotoUrl && (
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
        What everyone wears and what each moment needs, planned for the whole film. Every image and video of a scene follows it — change any line to make it yours, or upload a photo of the exact outfit.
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
