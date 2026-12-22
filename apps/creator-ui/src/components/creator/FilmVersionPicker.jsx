// @ts-nocheck
import React from "react";
import { useDispatch } from "react-redux";
import { Layers, Loader2, Send } from "lucide-react";
import { showFlash } from "@dalaillama/shared-store";
import { usePublishFilmMutation, useRenameFilmVersionMutation } from "../../api/creatorEndpoints.js";
import { baseVersionOf, versionLabel } from "./filmVersions.js";

/**
 * Which version of the film is on screen, and its name. Every combine is a version with its own id;
 * a name ("Invitation", "Bridal") tells them apart. Publishing acts on the version on screen, and
 * the one published last is what the client and the profile see. Shared by the project page's film
 * bar and the AI editor.
 */
export default function FilmVersionPicker({ projectId, film, versions, onView, versionName, onVersionName, disabled, showPublish = false, viewOnly = false }) {
  const dispatch = useDispatch();
  const [rename] = useRenameFilmVersionMutation();
  const [publish, publishState] = usePublishFilmMutation();
  const togglePublish = async () => {
    try {
      await publish({ projectId, renderId: film.renderId, published: !film.published }).unwrap();
      dispatch(showFlash({
        message: film.published ? "Taken down from the review page." : "Published — the client and your profile now show this version.",
        type: "success",
      }));
    } catch (error) {
      dispatch(showFlash({ message: error?.data?.message || "Could not change whether this is published", type: "error" }));
    }
  };
  const [name, setName] = React.useState(film?.versionName || "");
  React.useEffect(() => { setName(film?.versionName || ""); }, [film?.renderId, film?.versionName]);

  const saveName = async () => {
    if (!film?.renderId || name.trim() === (film.versionName || "")) return;
    try {
      await rename({ projectId, renderId: film.renderId, name: name.trim() }).unwrap();
    } catch (error) {
      dispatch(showFlash({ message: error?.data?.message || "Could not rename this version", type: "error" }));
    }
  };

  return (
    <div className="mt-2 grid gap-2 rounded-md border border-white/10 bg-black/20 p-2.5 sm:grid-cols-2" aria-label="Film versions">
      {versions.length > 0 && (
        <label className="flex flex-col gap-1 text-[10px] font-black uppercase tracking-normal text-slate-500">
          <span className="flex items-center gap-1"><Layers size={11} /> Version on screen</span>
          <select value={film?.renderId || ""} onChange={(event) => onView(event.target.value)}
                  className="creator-input px-2 py-1 text-xs normal-case">
            {versions.map((version, index) => (
              <option key={version.renderId} value={version.renderId}>{versionLabel(version, versions.length - index, baseVersionOf(versions))}</option>
            ))}
          </select>
        </label>
      )}
      {film?.renderId && !viewOnly && (
        <label className="flex flex-col gap-1 text-[10px] font-black uppercase tracking-normal text-slate-500">
          This version's name
          <input value={name} maxLength={80} onChange={(event) => setName(event.target.value)} onBlur={saveName}
                 onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()}
                 placeholder="e.g. Invitation" className="creator-input px-2 py-1 text-xs normal-case" />
        </label>
      )}
      {!viewOnly && <label className="flex flex-col gap-1 text-[10px] font-black uppercase tracking-normal text-slate-500 sm:col-span-2">
        Name for the next version
        <input value={versionName} maxLength={80} disabled={disabled} onChange={(event) => onVersionName(event.target.value)}
               placeholder="Optional — e.g. Bridal. Combining makes a new version; the published one stays as it is."
               className="creator-input px-2 py-1 text-xs normal-case" />
      </label>}
      {showPublish && film?.status === "COMPLETED" && film?.videoUrl && (
        <button type="button" onClick={togglePublish} disabled={publishState.isLoading}
                className={`flex min-h-8 items-center justify-center gap-1.5 rounded-md px-3 text-[11px] font-black disabled:opacity-60 sm:col-span-2 ${
                  film.published ? "border border-white/10 bg-white/5 text-slate-200" : "border border-purple-400/30 bg-purple-500/15 text-purple-200"}`}>
          {publishState.isLoading ? <Loader2 size={12} className="animate-spin" /> : <Send size={12} />}
          {film.published ? "Published · take this version down" : "Publish this version"}
        </button>
      )}
    </div>
  );
}
