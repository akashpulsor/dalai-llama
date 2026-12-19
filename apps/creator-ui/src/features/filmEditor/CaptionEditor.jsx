// @ts-nocheck
import React from "react";
import { Captions, ChevronLeft, ChevronRight } from "lucide-react";
import CaptionLookPicker from "../../components/creator/CaptionLookPicker.jsx";
import { CAPTION_STYLES } from "../../utils/captionLooks.js";
import { captionLookChanged, captionsToBurn, clock } from "./cuts.js";

/**
 * Captions for the film, in one place under it: a tab per shot (following the playhead), one box to
 * type the shot's caption, previous/next, and the look, lettering and movement right below with a
 * live sample. What is typed shows over the video straight away; recombining burns it in.
 *
 * <p>{@code focusRef} lets the cut list's "Add caption" put the cursor in the box.
 */
export default function CaptionEditor({ film, cuts, activeIndex, finish, setFinish, disabled, onSeek, focusRef }) {
  const inputRef = React.useRef(null);
  const [editIndex, setEditIndex] = React.useState(Math.max(0, activeIndex));
  const typing = React.useRef(false);
  // Follow the playhead, except while the creator is typing in the box.
  React.useEffect(() => {
    if (!typing.current && activeIndex >= 0) setEditIndex(activeIndex);
  }, [activeIndex]);
  React.useImperativeHandle(focusRef, () => ({
    edit: (index) => {
      setEditIndex(index);
      requestAnimationFrame(() => inputRef.current?.focus());
    },
  }));

  const cut = cuts[editIndex] || cuts[0];
  if (!cut) return null;
  const lineIndex = cut.shotNumber - 1;
  const text = finish.lines[lineIndex] || "";
  const captioned = finish.lines.filter((line) => line.trim()).length;
  const pending = captionsToBurn(film, finish).length + (captionLookChanged(film, finish) ? 1 : 0);

  const set = (patch) => setFinish({ ...finish, ...patch });
  const setText = (value) => {
    const lines = [...finish.lines];
    lines[lineIndex] = value;
    set({ lines, captionsOn: finish.captionsOn || value.trim().length > 0 });
  };
  const go = (index) => {
    const next = cuts[Math.max(0, Math.min(cuts.length - 1, index))];
    setEditIndex(next.index);
    onSeek(next.startSeconds);
  };

  return (
    <section className="mt-3 rounded-lg border border-white/10 bg-black/25 p-3" aria-label="Captions">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-xs font-black uppercase tracking-normal text-slate-300">
          <Captions size={14} /> Captions
          <span className="font-semibold normal-case text-slate-500">· {captioned} of {cuts.length} shots</span>
        </p>
        <label className="flex items-center gap-2 text-[11px] font-bold text-slate-300">
          <input type="checkbox" disabled={disabled} checked={finish.captionsOn}
                 onChange={(event) => set({ captionsOn: event.target.checked })} className="accent-purple-500" />
          Show captions in the film
        </label>
      </div>

      <div className="mt-2 flex flex-wrap gap-1" role="tablist" aria-label="Shot">
        {cuts.map((item) => {
          const has = !!finish.lines[item.shotNumber - 1]?.trim();
          return (
            <button key={item.shotId || item.index} type="button" role="tab" aria-selected={item.index === cut.index}
                    onClick={() => go(item.index)} title={has ? finish.lines[item.shotNumber - 1] : "No caption yet"}
                    className={`relative min-w-[2rem] rounded-md border px-2 py-1 text-[11px] font-black ${
                      item.index === cut.index ? "border-purple-400/60 bg-purple-500/25 text-white" : "border-white/10 text-slate-400 hover:text-slate-100"}`}>
              {item.shotNumber}
              {has && <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-amber-300" aria-label="has a caption" />}
            </button>
          );
        })}
      </div>

      <label className="mt-3 block">
        <span className="mb-1 flex items-center justify-between text-[10px] font-black uppercase tracking-normal text-slate-500">
          <span>Caption on shot {cut.shotNumber}</span>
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
            placeholder={cut.index === 0 ? "e.g. Shubho Bibaho · Riya weds Arjun" : "Type this shot's caption, or leave it empty"}
            className="min-w-0 flex-1 rounded-md border border-white/15 bg-black/40 px-3 py-2 text-sm font-semibold text-slate-100 placeholder:text-slate-600 focus:border-purple-400/60 focus:outline-none disabled:opacity-60"
          />
          <button type="button" onClick={() => go(cut.index + 1)} disabled={cut.index === cuts.length - 1} aria-label="Next shot"
                  className="rounded-md border border-white/10 px-2 text-slate-300 hover:text-white disabled:opacity-30">
            <ChevronRight size={16} />
          </button>
        </div>
      </label>

      <div className={`mt-3 ${finish.captionsOn ? "" : "pointer-events-none opacity-40"}`}>
        <p className="mb-1 text-[10px] font-black uppercase tracking-normal text-slate-500">Look</p>
        <CaptionLookPicker
          style={finish.captionStyle}
          font={finish.captionFont}
          disabled={disabled || !finish.captionsOn}
          sample={text.trim() || finish.lines.find((line) => line.trim()) || "Forever starts today"}
          onChange={({ style, font }) => set({ captionStyle: style || "REEL", captionFont: font })}
          motion={finish.captionMotion || "LOOK"}
          onMotionChange={(captionMotion) => set({ captionMotion })}
        />
        <p className="mt-1 text-[10px] text-slate-500">{CAPTION_STYLES.find((option) => option.value === finish.captionStyle)?.hint}.</p>
      </div>

      <p className={`mt-2 text-[11px] font-bold ${pending ? "text-amber-200" : "text-slate-500"}`}>
        {pending
          ? "The preview on the video shows your changes. Recombine to burn them into the film."
          : "Captions are burned into the film when it is combined. Spoken lines are captioned from the Sound panel."}
      </p>
    </section>
  );
}
