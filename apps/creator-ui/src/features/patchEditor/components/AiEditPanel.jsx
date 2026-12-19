// @ts-nocheck
import React, { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, Clapperboard, ImagePlus, Loader2, Lock, Sparkles, X } from "lucide-react";
import { usePatchEditor } from "../state/PatchEditorProvider.jsx";
import { formatTimecode } from "../utils/time.js";
import { MAX_REFERENCE_IMAGES, selectionCheck } from "../utils/sectionEdit.js";

const IDEAS = [
  "Fix the hands and fingers in @Video1",
  "Make @Video1 warm golden-hour light",
  "Change the outfit in @Video1 to the one in @Image1",
  "Remove the glitch and keep the motion smooth",
];

/**
 * Edit the part selected on the timeline with Kling O3 Pro: say what to change, optionally add up to
 * four reference images, and the edited part is patched back over the same in/out points.
 *
 * <p>{@code locked} keeps the panel visible with the action swapped for a subscribe link.
 */
export default function AiEditPanel({ locked = false }) {
  const { state, actions } = usePatchEditor();
  const { aiEdit, selection } = state;
  const [prompt, setPrompt] = useState("");
  const [images, setImages] = useState([]); // [{ file, url }]
  const [keepAudio, setKeepAudio] = useState(true);
  const imageInput = useRef(null);

  const processing = aiEdit.status === "processing";
  const check = selectionCheck(selection);
  const canGenerate = !locked && check.ok && prompt.trim().length > 0 && !processing;

  const addImages = (fileList) => {
    const incoming = Array.from(fileList || []);
    setImages((current) => [
      ...current,
      ...incoming.slice(0, Math.max(0, MAX_REFERENCE_IMAGES - current.length)).map((file) => ({ file, url: URL.createObjectURL(file) })),
    ]);
  };
  const removeImage = (index) => setImages((current) => {
    URL.revokeObjectURL(current[index].url);
    return current.filter((_, i) => i !== index);
  });
  const addMention = (token) => setPrompt((text) => `${text}${text && !text.endsWith(" ") ? " " : ""}${token} `);

  const generate = () => {
    if (!canGenerate) return;
    actions.generateAiEdit({ prompt: prompt.trim(), referenceImages: images.map((item) => item.file), keepAudio });
  };

  return (
    <div className="rounded-lg border border-purple-300/20 bg-purple-500/[0.05] p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-black uppercase tracking-normal text-purple-100">Edit the selected part</p>
        <span className="rounded border border-white/10 bg-black/30 px-2 py-0.5 text-[10px] font-black text-slate-300">Kling O3 Pro</span>
      </div>

      <div className={`mt-2 flex items-start gap-2 rounded-lg border px-2 py-1.5 ${
        check.ok ? "border-emerald-300/25 bg-emerald-400/[0.07]" : "border-amber-300/25 bg-amber-400/[0.07]"}`}>
        <Clapperboard size={14} className={`mt-0.5 shrink-0 ${check.ok ? "text-emerald-200" : "text-amber-200"}`} />
        <p className="text-[11px] font-semibold text-slate-200">
          {selection ? (
            <><span className="font-black">@Video1</span> = {formatTimecode(selection.inPoint)} to {formatTimecode(selection.outPoint)}
              {" "}({check.seconds.toFixed(1)} s). </>
          ) : null}
          {check.message}
        </p>
      </div>

      <label className="mt-2 block">
        <span className="mb-1 block text-[10px] font-black uppercase tracking-normal text-slate-500">What should change?</span>
        <textarea
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
          maxLength={2500}
          placeholder="e.g. Make @Video1 warm golden-hour light and keep her face the same"
          className="min-h-[4.5rem] w-full resize-y rounded-lg border border-white/10 bg-black/40 px-2 py-1.5 text-xs font-semibold text-slate-100 focus:border-purple-400/60 focus:outline-none"
        />
      </label>
      <div className="mt-1 flex flex-wrap gap-1">
        {IDEAS.map((idea) => (
          <button key={idea} type="button" onClick={() => setPrompt(idea)}
                  className="rounded-full border border-white/10 px-2 py-0.5 text-[10px] font-bold text-slate-400 hover:border-purple-300/40 hover:text-slate-100">
            {idea.replace(/ in @Video1| @Video1/g, "").replace(/@Image1/, "a photo")}
          </button>
        ))}
      </div>

      <div className="mt-3">
        <div className="mb-1 flex items-center justify-between">
          <span className="text-[10px] font-black uppercase tracking-normal text-slate-500">Reference images (optional)</span>
          <span className="text-[10px] font-bold text-slate-600">{images.length}/{MAX_REFERENCE_IMAGES}</span>
        </div>
        {images.length > 0 && (
          <div className="mb-1.5 grid grid-cols-4 gap-1.5">
            {images.map((item, index) => (
              <div key={item.url} className="group relative">
                <button type="button" onClick={() => addMention(`@Image${index + 1}`)} title={`Add @Image${index + 1} to the instruction`} className="block w-full">
                  <img src={item.url} alt={`Reference ${index + 1}`} className="h-14 w-full rounded-md object-cover" />
                </button>
                <span className="pointer-events-none absolute bottom-0.5 left-0.5 rounded bg-black/70 px-1 text-[9px] font-black text-slate-200">@Image{index + 1}</span>
                <button type="button" onClick={() => removeImage(index)} aria-label={`Remove reference ${index + 1}`}
                        className="absolute -right-1 -top-1 grid h-5 w-5 place-items-center rounded-full bg-black/80 text-slate-300 hover:text-white">
                  <X size={11} />
                </button>
              </div>
            ))}
          </div>
        )}
        {images.length < MAX_REFERENCE_IMAGES && (
          <button type="button" onClick={() => imageInput.current?.click()}
                  className="flex h-9 w-full items-center justify-center gap-2 rounded-lg border border-dashed border-white/15 bg-black/40 text-xs font-bold text-slate-400 hover:border-purple-300/40 hover:text-slate-200">
            <ImagePlus size={14} /> Add an outfit, place or look to copy
          </button>
        )}
        <input ref={imageInput} type="file" accept="image/png,image/jpeg,image/webp" multiple className="hidden"
               onChange={(event) => { addImages(event.target.files); event.target.value = ""; }} />
      </div>

      <label className="mt-3 flex items-center gap-2 text-[11px] font-semibold text-slate-300">
        <input type="checkbox" checked={keepAudio} onChange={(event) => setKeepAudio(event.target.checked)} className="accent-purple-500" />
        Keep the original sound
      </label>

      {locked ? (
        <Link to="/subscription"
              className="mt-3 flex min-h-9 w-full items-center justify-center gap-2 rounded-md border border-amber-400/30 bg-amber-500/10 px-3 text-xs font-black text-amber-200 hover:border-amber-400/50">
          <Lock size={13} /> Subscribe to edit with AI
        </Link>
      ) : (
        <button type="button" onClick={generate} disabled={!canGenerate}
                className="creator-primary mt-3 flex min-h-9 w-full items-center justify-center gap-2 text-xs font-black text-white disabled:cursor-not-allowed disabled:opacity-55">
          {processing ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
          {processing ? `${aiEdit.statusLabel || "Editing"}${aiEdit.progress ? ` ${Math.round(aiEdit.progress * 100)}%` : "…"}` : "Edit this part"}
        </button>
      )}

      {aiEdit.status === "error" && (
        <p className="mt-2 flex items-start gap-1.5 text-[11px] font-semibold text-rose-300">
          <AlertTriangle size={12} className="mt-0.5 shrink-0" /> {aiEdit.error}
        </p>
      )}
      <p className="mt-2 text-[11px] font-semibold text-slate-600">
        Takes a few minutes. The edited part replaces the selection; switch to the patched view to compare, undo to go back.
      </p>
    </div>
  );
}
