// @ts-nocheck
import React from "react";
import { Captions, Blend } from "lucide-react";
import CaptionLookPicker from "./CaptionLookPicker.jsx";
import { CAPTION_STYLES } from "../../utils/captionLooks.js";

/**
 * How the film is finished when the shots are joined: what happens at each join, and the
 * captions burned into it -- their look and lettering. Spoken dialogue lines carry their own
 * captions (from the Sound panel); a line set to "Film's" follows the look chosen here.
 *
 * <p>Controlled: the parent holds the value and sends it with the combine request. It starts from
 * whatever the last film was made with, so combining again keeps the same look.
 */

// The browser twin of post-production's FilmTransition enum.
export const TRANSITIONS = [
  { value: "CROSSFADE", label: "Crossfade" },
  { value: "DISSOLVE", label: "Dissolve" },
  { value: "DIP_TO_BLACK", label: "Dip to black" },
  { value: "DIP_TO_WHITE", label: "Dip to white" },
  { value: "SLIDE_LEFT", label: "Slide left" },
  { value: "SLIDE_UP", label: "Slide up" },
  { value: "SMOOTH_LEFT", label: "Smooth pan" },
  { value: "WIPE", label: "Wipe" },
  { value: "CIRCLE_OPEN", label: "Circle open" },
  { value: "ZOOM_IN", label: "Zoom in" },
  { value: "RADIAL", label: "Clock wipe" },
  { value: "BLUR", label: "Blur" },
  { value: "PIXELATE", label: "Pixelate" },
  { value: "CUT", label: "Straight cut" },
];

/** The finish a new film starts from: soft joins, no captions -- or the last film's choices. */
export function initialFinish(film, shotCount) {
  const saved = Array.from({ length: shotCount }, (_, index) => film?.captions?.find((line) => line.shotNumber === index + 1));
  const lines = saved.map((line) => line?.text || "");
  // Each shot's caption may have its own look, lettering, place and size; null follows the film's
  // look and lettering, and the look's own place and size.
  const looks = saved.map((line) => ({
    style: line?.style || null, font: line?.font || null, position: line?.position || null, size: line?.size || null,
    colour: line?.colour || null,
  }));
  return {
    // Films from before finishing existed report CUT, so a cut is not carried forward -- soft
    // joins are the better start for generated shots.
    transition: film?.transition && film.transition !== "CUT" ? film.transition : "CROSSFADE",
    transitionSeconds: Number(film?.transitionSeconds) || 0.4,
    captionsOn: Boolean(film?.captionStyle) && film.captionStyle !== "NONE",
    captionStyle: film?.captionStyle && film.captionStyle !== "NONE" ? film.captionStyle : "REEL",
    captionFont: film?.captionFont || null,
    captionMotion: film?.captionMotion || "LOOK",
    lines,
    looks,
  };
}

/** The request body the film endpoint takes. */
export function finishRequest(finish) {
  const captions = finish.captionsOn
    ? finish.lines
      .map((text, index) => ({
        text: text.trim(),
        shotNumber: index + 1,
        style: finish.looks?.[index]?.style || null,
        font: finish.looks?.[index]?.font || null,
        position: finish.looks?.[index]?.position || null,
        size: finish.looks?.[index]?.size || null,
        colour: finish.looks?.[index]?.colour || null,
      }))
      .filter((line) => line.text)
    : [];
  // The look is sent whenever captions are on, even with no lines typed: dialogue captions set to
  // the film's look use it.
  return {
    transition: finish.transition,
    transitionSeconds: finish.transitionSeconds,
    captionStyle: finish.captionsOn ? finish.captionStyle : "NONE",
    captionFont: finish.captionsOn ? finish.captionFont : null,
    captionMotion: finish.captionsOn ? finish.captionMotion || "LOOK" : null,
    captions,
  };
}

/** {@code showLines}: false when the lines are typed elsewhere. {@code showCaptions}: false when the
 * whole caption choice lives elsewhere -- the AI editor's caption card under the film. */
export default function FilmFinishOptions({ value, onChange, disabled, showLines = true, showCaptions = true, stacked = false }) {
  const set = (patch) => onChange({ ...value, ...patch });
  const blends = value.transition !== "CUT";

  return (
    <div className={`mt-3 grid gap-3 rounded-md border border-white/10 bg-black/20 p-3 ${stacked ? "" : "sm:grid-cols-2"}`}>
      <div>
        <p className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wide text-slate-400">
          <Blend size={12} /> Between shots
        </p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {TRANSITIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              disabled={disabled}
              onClick={() => set({ transition: option.value })}
              className={`rounded-md border px-2.5 py-1 text-[11px] font-bold ${
                value.transition === option.value
                  ? "border-purple-400/50 bg-purple-500/20 text-purple-100"
                  : "border-white/10 text-slate-400 hover:text-slate-200"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
        {blends && (
          <label className="mt-2 flex items-center gap-2 text-[11px] font-semibold text-slate-400">
            Length
            <input
              type="range"
              min="0.2"
              max="1"
              step="0.1"
              disabled={disabled}
              value={value.transitionSeconds}
              onChange={(event) => set({ transitionSeconds: Number(event.target.value) })}
              className="flex-1"
            />
            <span className="w-9 text-right text-slate-300">{value.transitionSeconds.toFixed(1)}s</span>
          </label>
        )}
        <p className="mt-1.5 text-[10px] leading-relaxed text-slate-500">
          A straight cut can feel abrupt between generated shots; a short crossfade smooths it.
        </p>
      </div>

      {showCaptions && <div>
        <label className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wide text-slate-400">
          <input
            type="checkbox"
            disabled={disabled}
            checked={value.captionsOn}
            onChange={(event) => set({ captionsOn: event.target.checked })}
          />
          <Captions size={12} /> Captions
        </label>
        {value.captionsOn && (
          <div className="mt-1.5 space-y-1.5">
            <CaptionLookPicker
              style={value.captionStyle}
              font={value.captionFont}
              disabled={disabled}
              sample={value.lines.find((line) => line.trim()) || "Forever starts today"}
              onChange={({ style, font }) => set({ captionStyle: style || "REEL", captionFont: font })}
              motion={value.captionMotion || "LOOK"}
              onMotionChange={(captionMotion) => set({ captionMotion })}
            />
            {showLines && value.lines.map((text, index) => (
              <input
                // eslint-disable-next-line react/no-array-index-key
                key={index}
                type="text"
                maxLength={300}
                disabled={disabled}
                value={text}
                placeholder={`Shot ${index + 1} — leave empty for no caption`}
                onChange={(event) => {
                  const lines = [...value.lines];
                  lines[index] = event.target.value;
                  set({ lines });
                }}
                className="w-full rounded-md border border-white/10 bg-black/30 px-2 py-1 text-[11px] text-slate-200 placeholder:text-slate-600"
              />
            ))}
            <p className="text-[10px] leading-relaxed text-slate-500">
              {CAPTION_STYLES.find((option) => option.value === value.captionStyle)?.hint}.{showLines
                ? " One line per shot; dialogue lines are captioned from the Sound panel."
                : " Type each shot's line on its cut."}
            </p>
          </div>
        )}
      </div>}
    </div>
  );
}
