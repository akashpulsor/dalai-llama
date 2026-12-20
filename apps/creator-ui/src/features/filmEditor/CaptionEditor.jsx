// @ts-nocheck
import React from "react";
import { Captions, ChevronLeft, ChevronRight, MessageSquareText } from "lucide-react";
import { useListSoundLayersQuery } from "../../api/creatorEndpoints.js";
import CaptionLookPicker from "../../components/creator/CaptionLookPicker.jsx";
import CaptionPlacement from "./CaptionPlacement.jsx";
import SoundLayersPanel from "../../components/creator/SoundLayersPanel.jsx";
import { CAPTION_STYLES } from "../../utils/captionLooks.js";
import { captionLookChanged, captionsToBurn, clock, lineLook } from "./cuts.js";

/**
 * Everything said or written over the film, shot by shot, in one card under it:
 * <ul>
 *   <li><b>Text captions</b> -- words on screen that nobody speaks (a title, a name, a date). One per
 *   shot, each in the film's look or its own.</li>
 *   <li><b>Dialogue &amp; sound</b> -- spoken lines with a voice and emotion, each captioned in its own
 *   look while it is said, plus music and sound effects; checked against the film's length before
 *   they are made.</li>
 * </ul>
 * A tab per shot follows the playhead. Text shows over the video straight away; recombining burns
 * captions in and mixes the sound.
 *
 * <p>{@code focusRef} lets the cut list's "Add caption" put the cursor in the text box.
 */
export default function CaptionEditor({ projectId, film, cuts, activeIndex, finish, setFinish, disabled, onSeek, focusRef }) {
  const inputRef = React.useRef(null);
  const [tab, setTab] = React.useState("text");
  const [editIndex, setEditIndex] = React.useState(Math.max(0, activeIndex));
  const typing = React.useRef(false);
  const { data: layers = [] } = useListSoundLayersQuery(projectId, { skip: !projectId });
  // Follow the playhead, except while the creator is typing.
  React.useEffect(() => {
    if (!typing.current && activeIndex >= 0) setEditIndex(activeIndex);
  }, [activeIndex]);
  React.useImperativeHandle(focusRef, () => ({
    edit: (index) => {
      setTab("text");
      setEditIndex(index);
      requestAnimationFrame(() => inputRef.current?.focus());
    },
  }));

  const cut = cuts[editIndex] || cuts[0];
  if (!cut) return null;
  const lineIndex = cut.shotNumber - 1;
  const text = finish.lines[lineIndex] || "";
  const look = lineLook(finish, lineIndex);
  const captioned = finish.lines.filter((line) => line.trim()).length;
  const spoken = layers.filter((layer) => layer.kind === "DIALOGUE").length;
  const pending = captionsToBurn(film, finish).length + (captionLookChanged(film, finish) ? 1 : 0);

  const set = (patch) => setFinish({ ...finish, ...patch });
  const setText = (value) => {
    const lines = [...finish.lines];
    lines[lineIndex] = value;
    set({ lines, captionsOn: finish.captionsOn || value.trim().length > 0 });
  };
  const setLook = (value) => {
    const looks = Array.from({ length: finish.lines.length }, (_, index) => finish.looks?.[index] || { style: null, font: null });
    // The look picker hands back only look and lettering; the place and size are kept.
    looks[lineIndex] = { ...looks[lineIndex], ...value };
    set({ looks });
  };
  const go = (index) => {
    const next = cuts[Math.max(0, Math.min(cuts.length - 1, index))];
    setEditIndex(next.index);
    onSeek(next.startSeconds);
  };
  const tabClass = (active) => `flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[11px] font-black ${
    active ? "bg-purple-500/25 text-white" : "text-slate-400 hover:text-slate-100"}`;

  return (
    <section className="mt-3 rounded-lg border border-white/10 bg-black/25 p-3" aria-label="Captions and dialogue">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1 rounded-lg border border-white/10 bg-black/30 p-0.5" role="tablist">
          <button type="button" role="tab" aria-selected={tab === "text"} onClick={() => setTab("text")} className={tabClass(tab === "text")}>
            <Captions size={13} /> Text captions <span className="font-semibold text-slate-500">{captioned}</span>
          </button>
          <button type="button" role="tab" aria-selected={tab === "sound"} onClick={() => setTab("sound")} className={tabClass(tab === "sound")}>
            <MessageSquareText size={13} /> Dialogue &amp; sound <span className="font-semibold text-slate-500">{spoken}</span>
          </button>
        </div>
        {tab === "text" && (
          <label className="flex items-center gap-2 text-[11px] font-bold text-slate-300">
            <input type="checkbox" disabled={disabled} checked={finish.captionsOn}
                   onChange={(event) => set({ captionsOn: event.target.checked })} className="accent-purple-500" />
            Show captions in the film
          </label>
        )}
      </div>

      <div className="mt-2 flex flex-wrap gap-1" role="tablist" aria-label="Shot">
        {cuts.map((item) => {
          const hasText = !!finish.lines[item.shotNumber - 1]?.trim();
          const hasSound = layers.some((layer) => layer.shotId === item.shotId);
          return (
            <button key={item.shotId || item.index} type="button" role="tab" aria-selected={item.index === cut.index}
                    onClick={() => go(item.index)} title={hasText ? finish.lines[item.shotNumber - 1] : `Shot ${item.shotNumber}`}
                    className={`relative min-w-[2rem] rounded-md border px-2 py-1 text-[11px] font-black ${
                      item.index === cut.index ? "border-purple-400/60 bg-purple-500/25 text-white" : "border-white/10 text-slate-400 hover:text-slate-100"}`}>
              {item.shotNumber}
              <span className="absolute -right-0.5 -top-0.5 flex gap-0.5">
                {hasText && <span className="h-2 w-2 rounded-full bg-amber-300" aria-label="has a caption" />}
                {hasSound && <span className="h-2 w-2 rounded-full bg-sky-300" aria-label="has dialogue or sound" />}
              </span>
            </button>
          );
        })}
      </div>

      {tab === "text" ? (
        <>
          <label className="mt-3 block">
            <span className="mb-1 flex items-center justify-between text-[10px] font-black uppercase tracking-normal text-slate-500">
              <span>Text on shot {cut.shotNumber}</span>
              <span className="font-semibold normal-case">starts {clock(cut.startSeconds)} · Enter for the next shot</span>
            </span>
            <div className="flex items-stretch gap-1.5">
              <button type="button" onClick={() => go(cut.index - 1)} disabled={cut.index === 0} aria-label="Previous shot"
                      className="rounded-md border border-white/10 px-2 text-slate-300 hover:text-white disabled:opacity-30">
                <ChevronLeft size={16} />
              </button>
              <input
                ref={inputRef}
                type="text"
                maxLength={300}
                disabled={disabled}
                value={text}
                onFocus={() => { typing.current = true; }}
                onBlur={() => { typing.current = false; }}
                onChange={(event) => setText(event.target.value)}
                onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); go(cut.index + 1); } }}
                placeholder={cut.index === 0 ? "e.g. Shubho Bibaho · Riya weds Arjun" : "Words to show on this shot, or leave it empty"}
                className="min-w-0 flex-1 rounded-md border border-white/15 bg-black/40 px-3 py-2 text-sm font-semibold text-slate-100 placeholder:text-slate-600 focus:border-purple-400/60 focus:outline-none disabled:opacity-60"
              />
              <button type="button" onClick={() => go(cut.index + 1)} disabled={cut.index === cuts.length - 1} aria-label="Next shot"
                      className="rounded-md border border-white/10 px-2 text-slate-300 hover:text-white disabled:opacity-30">
                <ChevronRight size={16} />
              </button>
            </div>
            <span className="mt-1 block text-[10px] text-slate-500">For words someone says, use Dialogue &amp; sound: the line is spoken and captioned together.</span>
          </label>

          <div className={`mt-3 grid gap-3 lg:grid-cols-2 ${finish.captionsOn ? "" : "pointer-events-none opacity-40"}`}>
            <div>
              <p className="mb-1 text-[10px] font-black uppercase tracking-normal text-slate-500">This caption's look</p>
              <CaptionLookPicker
                inherit
                style={finish.looks?.[lineIndex]?.style || null}
                font={finish.looks?.[lineIndex]?.font || null}
                filmStyle={finish.captionStyle}
                filmFont={finish.captionFont}
                disabled={disabled || !finish.captionsOn || !text.trim()}
                sample={text.trim() || "Type the caption above"}
                onChange={setLook}
              />
              <p className="mt-1 text-[10px] text-slate-500">
                {look.own ? "Its own look — the film's look no longer changes it." : "Film's: follows the film's look."}
              </p>
              <CaptionPlacement position={finish.looks?.[lineIndex]?.position || null} size={finish.looks?.[lineIndex]?.size || null}
                                colour={finish.looks?.[lineIndex]?.colour || null}
                                disabled={disabled || !finish.captionsOn || !text.trim()}
                                onChange={(patch) => setLook(patch)} />
            </div>
            <div>
              <p className="mb-1 text-[10px] font-black uppercase tracking-normal text-slate-500">Film's look · every caption without its own</p>
              <CaptionLookPicker
                style={finish.captionStyle}
                font={finish.captionFont}
                disabled={disabled || !finish.captionsOn}
                sample={finish.lines.find((line, index) => line.trim() && !lineLook(finish, index).own) || "Forever starts today"}
                onChange={({ style, font }) => set({ captionStyle: style || "REEL", captionFont: font })}
                motion={finish.captionMotion || "LOOK"}
                onMotionChange={(captionMotion) => set({ captionMotion })}
              />
              <p className="mt-1 text-[10px] text-slate-500">{CAPTION_STYLES.find((option) => option.value === finish.captionStyle)?.hint}.</p>
            </div>
          </div>
        </>
      ) : (
        <div className="mt-3">
          <SoundLayersPanel key={cut.shotId} projectId={projectId}
                            shot={{ id: cut.shotId, shotNumber: cut.shotNumber, durationSeconds: Math.round((cut.endSeconds - cut.startSeconds) * 10) / 10 }} />
        </div>
      )}

      <p className={`mt-2 text-[11px] font-bold ${pending ? "text-amber-200" : "text-slate-500"}`}>
        {pending
          ? "The preview on the video shows your caption changes. Recombine to burn them into the film."
          : "Captions are burned in and sound is mixed when the film is combined."}
      </p>
    </section>
  );
}
