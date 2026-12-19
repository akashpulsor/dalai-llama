// @ts-nocheck
import React from "react";
import { useDispatch } from "react-redux";
import { Captions, Loader2, Play, Upload, Wrench } from "lucide-react";
import { showFlash } from "@dalaillama/shared-store";
import { useUploadShotClipMutation } from "../../api/creatorEndpoints.js";
import { clock } from "./cuts.js";

/**
 * Every cut of the film, in order: where it starts, its caption (typed in the caption card above;
 * "Add caption" takes you there), and how to fix the shot -- edit a part of its clip in the repair
 * editor, or replace it with a fixed one. A replaced clip shows in the film once it is recombined.
 */
export default function CutList({ projectId, cuts, activeIndex, lines, disabled, onEditCaption, onSeek, onRepair, onReplaced }) {
  const dispatch = useDispatch();
  const [uploadClip] = useUploadShotClipMutation();
  const [uploading, setUploading] = React.useState(null);

  const replace = async (cut, file) => {
    if (!file || !cut.shotId) return;
    setUploading(cut.shotId);
    try {
      await uploadClip({ projectId, shotId: cut.shotId, file }).unwrap();
      dispatch(showFlash({ message: `Shot ${cut.shotNumber} replaced. Recombine to see it in the film.`, type: "success" }));
      onReplaced();
    } catch (error) {
      dispatch(showFlash({ message: error?.data?.message || "Could not take that clip", type: "error" }));
    } finally {
      setUploading(null);
    }
  };

  return (
    <ol className="mt-3 space-y-1.5">
      {cuts.map((cut, index) => (
        <li key={cut.shotId || index}
            className={`flex flex-wrap items-center gap-2 rounded-md border px-2.5 py-2 ${
              index === activeIndex ? "border-purple-400/40 bg-purple-500/[0.08]" : "border-white/10 bg-black/20"}`}>
          <button type="button" onClick={() => onSeek(cut.startSeconds)}
                  className="flex items-center gap-1.5 text-[11px] font-black text-slate-200" title="Play from this cut">
            <Play size={12} /> Shot {cut.shotNumber}
            <span className="font-semibold text-slate-500">{clock(cut.startSeconds)}</span>
          </button>
          <button type="button" onClick={() => onEditCaption(cut)} disabled={disabled}
                  className="flex min-w-[10rem] flex-1 items-center gap-1.5 truncate rounded-md border border-dashed border-white/10 px-2 py-1 text-left text-[11px] hover:border-purple-300/40">
            <Captions size={12} className="shrink-0 text-slate-500" />
            {lines[cut.shotNumber - 1]?.trim()
              ? <span className="truncate font-semibold text-slate-200">{lines[cut.shotNumber - 1]}</span>
              : <span className="font-bold text-slate-500">Add caption</span>}
          </button>
          {cut.clip?.videoUrl && (
            <button type="button" onClick={() => onRepair(cut)} disabled={disabled}
                    className="flex items-center gap-1 rounded-md border border-white/10 px-2 py-1 text-[10px] font-bold text-slate-300 hover:text-white">
              <Wrench size={11} /> Edit part with AI
            </button>
          )}
          <label className={`flex cursor-pointer items-center gap-1 rounded-md border border-white/10 px-2 py-1 text-[10px] font-bold text-slate-300 hover:text-white ${disabled ? "pointer-events-none opacity-50" : ""}`}>
            {uploading === cut.shotId ? <Loader2 size={11} className="animate-spin" /> : <Upload size={11} />} Replace clip
            <input type="file" accept="video/*" className="hidden" disabled={disabled || !!uploading}
                   onChange={(event) => { replace(cut, event.target.files?.[0]); event.target.value = ""; }} />
          </label>
        </li>
      ))}
    </ol>
  );
}
