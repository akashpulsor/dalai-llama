// @ts-nocheck
import React from "react";
import { CAPTION_COLOURS, CAPTION_POSITIONS, CAPTION_SIZES } from "./cuts.js";

const POSITION_LABEL = (position) => position.toLowerCase().replace("_", " ");

/** Where a caption sits on the picture (nine spots; "look's" keeps where its look puts it) and how
 * big it is against its look's own size, and its colour. */
export default function CaptionPlacement({ position, size, colour, disabled, onChange }) {
  const chip = (active) => `rounded border px-2 py-0.5 text-[10px] font-bold ${
    active ? "border-purple-400/50 bg-purple-500/20 text-purple-100" : "border-white/10 text-slate-400 hover:text-slate-200"}`;
  return (
    <div className={`mt-2 flex flex-wrap items-start gap-4 ${disabled ? "pointer-events-none opacity-40" : ""}`}>
      <div>
        <p className="mb-1 text-[10px] font-black uppercase tracking-normal text-slate-500">Place</p>
        <div className="flex items-start gap-2">
          <div className="grid w-[4.5rem] grid-cols-3 gap-0.5 rounded border border-white/10 bg-black/40 p-0.5" role="radiogroup" aria-label="Caption place">
            {CAPTION_POSITIONS.map((spot) => (
              <button key={spot} type="button" role="radio" aria-checked={position === spot} aria-label={POSITION_LABEL(spot)}
                      title={POSITION_LABEL(spot)} onClick={() => onChange({ position: spot })}
                      className={`h-5 rounded-sm ${position === spot ? "bg-purple-400" : "bg-white/10 hover:bg-white/25"}`} />
            ))}
          </div>
          <button type="button" onClick={() => onChange({ position: null })} className={chip(!position)}>Look's</button>
        </div>
      </div>
      <div>
        <p className="mb-1 text-[10px] font-black uppercase tracking-normal text-slate-500">Size</p>
        <div className="flex gap-1" role="radiogroup" aria-label="Caption size">
          {CAPTION_SIZES.map((option) => (
            <button key={option.label} type="button" role="radio" aria-checked={(size || null) === option.value}
                    onClick={() => onChange({ size: option.value })} className={chip((size || null) === option.value)}>
              {option.label}
            </button>
          ))}
        </div>
      </div>
      <div>
        <p className="mb-1 text-[10px] font-black uppercase tracking-normal text-slate-500">Colour</p>
        <div className="flex flex-wrap gap-1" role="radiogroup" aria-label="Caption colour">
          {CAPTION_COLOURS.map((option) => {
            const active = (colour || null) === option.value;
            return option.value ? (
              <button key={option.label} type="button" role="radio" aria-checked={active} aria-label={option.label} title={option.label}
                      onClick={() => onChange({ colour: option.value })} style={{ background: option.value }}
                      className={`h-5 w-5 rounded-full border-2 ${active ? "border-purple-300" : "border-white/20"}`} />
            ) : (
              <button key={option.label} type="button" role="radio" aria-checked={active}
                      onClick={() => onChange({ colour: null })} className={chip(active)}>{option.label}</button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
