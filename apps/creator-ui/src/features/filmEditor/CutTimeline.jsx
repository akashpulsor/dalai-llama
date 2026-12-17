// @ts-nocheck
import React from "react";
import { clock } from "./cuts.js";

/**
 * The film as a strip of its shots, each segment as wide as the shot is long, with the playhead.
 * Clicking a segment plays from that cut; a dot marks a shot that has a caption.
 */
export default function CutTimeline({ cuts, duration, currentTime, activeIndex, captioned, onSeek }) {
  if (!cuts.length || !duration) return null;
  return (
    <div className="relative mt-3 select-none">
      <div className="flex h-12 overflow-hidden rounded-md border border-white/10">
        {cuts.map((cut, index) => {
          const next = cuts[index + 1];
          const width = (((next ? next.startSeconds : duration) - cut.startSeconds) / duration) * 100;
          return (
            <button
              key={cut.shotId || index}
              type="button"
              onClick={() => onSeek(cut.startSeconds)}
              title={`Shot ${cut.shotNumber} · ${clock(cut.startSeconds)}`}
              style={{ width: `${width}%` }}
              className={`relative flex shrink-0 items-end border-r border-black/60 px-1.5 pb-1 text-left text-[10px] font-black ${
                index === activeIndex ? "bg-purple-500/35 text-white" : index % 2 ? "bg-white/[0.06] text-slate-300" : "bg-white/[0.1] text-slate-300"
              }`}
            >
              {cut.shotNumber}
              {captioned(cut) && <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-amber-300" aria-label="has a caption" />}
            </button>
          );
        })}
      </div>
      <div className="pointer-events-none absolute inset-y-0 w-0.5 bg-white" style={{ left: `${Math.min(100, (currentTime / duration) * 100)}%` }} />
    </div>
  );
}
