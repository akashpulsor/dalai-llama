// @ts-nocheck
import React from "react";
import {
  CAPTION_FONTS,
  CAPTION_MOTIONS,
  CAPTION_STYLES,
  loadCaptionFonts,
  resolveCaptionFont,
} from "../../utils/captionLooks.js";

/** The preview strip's look, roughly as the burned-in caption will be: colour, case and box. */
const PREVIEW = {
  REEL: { color: "#fff", textShadow: "0 0 3px #000, 2px 2px 0 #000", transform: "uppercase", highlight: "#FFD700" },
  KARAOKE: { color: "#fff", textShadow: "0 0 3px #000", highlight: "#FFD700" },
  BOXED: { color: "#fff", background: "rgba(0,0,0,0.75)", padding: "2px 10px", borderRadius: 6 },
  CLASSIC: { color: "#fff", textShadow: "0 0 2px #000", small: true },
  ELEGANT: { color: "#F5D880", textShadow: "0 1px 3px rgba(0,0,0,0.6)", large: true },
  TYPEWRITER: { color: "#fff", textShadow: "0 0 3px #000" },
  NEON: { color: "#fff", textShadow: "0 0 4px #ff69b4, 0 0 10px #ff69b4, 0 0 18px #ff69b4", transform: "uppercase" },
  HIGHLIGHT: { color: "#fff", textShadow: "0 0 3px #000, 2px 2px 0 #000", transform: "uppercase", markBg: "#8b36e0" },
};

/**
 * Choose a caption look and the lettering it is set in, with a live preview in the real face.
 *
 * <p>{@code inherit} adds a "Film's" choice for both, sent as null -- a dialogue line's caption
 * then follows whatever the film is set to. {@code onMotionChange} adds the film's entrance
 * (CaptionMotion), previewed by the sample entering the same way (keyframes in index.css).
 */
export default function CaptionLookPicker({ style, font, onChange, disabled, inherit = false, sample = "Forever starts today", filmStyle, filmFont, motion = "LOOK", onMotionChange }) {
  const shownStyle = style || filmStyle || "REEL";

  const chip = (active) => `rounded-md border px-2 py-0.5 text-[10px] font-bold ${
    active ? "border-purple-400/50 bg-purple-500/20 text-purple-100" : "border-white/10 text-slate-400 hover:text-slate-200"}`;

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap gap-1">
        {inherit && (
          <button type="button" disabled={disabled} onClick={() => onChange({ style: null, font })} className={chip(!style)}>
            Film's
          </button>
        )}
        {CAPTION_STYLES.map((option) => (
          <button key={option.value} type="button" disabled={disabled} title={option.hint}
            onClick={() => onChange({ style: option.value, font })} className={chip(style === option.value)}>
            {option.label}
          </button>
        ))}
      </div>
      <label className="flex items-center gap-2 text-[10px] font-semibold text-slate-400">
        Lettering
        <select value={font || ""} disabled={disabled} onChange={(event) => onChange({ style, font: event.target.value || null })}
          className="creator-input flex-1 px-1.5 py-0.5 text-[11px]">
          <option value="">{inherit ? "Film's lettering" : "The look's own"}</option>
          {["Clean", "Classic", "Calligraphy", "Hindi"].map((group) => (
            <optgroup key={group} label={group === "Hindi" ? "Hindi + English" : group}>
              {CAPTION_FONTS.filter((option) => option.group === group).map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>
      {onMotionChange && (
        <div className="flex flex-wrap items-center gap-1">
          <span className="text-[10px] font-semibold text-slate-400">Movement</span>
          {CAPTION_MOTIONS.map((option) => (
            <button key={option.value} type="button" disabled={disabled} onClick={() => onMotionChange(option.value)}
              className={chip(motion === option.value)}>
              {option.label}
            </button>
          ))}
        </div>
      )}
      {/* A dark strip standing in for the picture, the sample set in the real face. */}
      <div className="flex min-h-[3.25rem] items-center justify-center overflow-hidden rounded-md bg-gradient-to-br from-slate-700 to-slate-900 px-3 py-2 text-center">
        <CaptionSample text={sample} style={shownStyle} font={font} filmFont={inherit ? filmFont : null}
                       motion={onMotionChange ? motion : null} />
      </div>
    </div>
  );
}

/**
 * One caption set roughly as it will be burned in: the look's colour, case, box and marked word, in
 * the real face. {@code motion} replays that entrance each time the text, look or motion changes;
 * {@code scale} enlarges it, e.g. drawn over the video itself.
 */
export function CaptionSample({ text, style = "REEL", font = null, filmFont = null, motion = null, scale = 1, colour = null }) {
  React.useEffect(() => { loadCaptionFonts(); }, []);
  const face = resolveCaptionFont(style, font, filmFont, text);
  const look = PREVIEW[style] || PREVIEW.REEL;
  const shown = look.transform === "uppercase" && !face.script ? text.toUpperCase() : text;
  const words = shown.split(/\s+/);
  return (
    <span
      key={`${style}-${motion}`}
      className={motion ? `caption-motion caption-motion-${motion.toLowerCase()}` : undefined}
      style={{
        fontFamily: `"${face.family}", sans-serif`,
        fontWeight: face.weight || 400,
        fontSize: (look.large ? 26 : look.small ? 14 : 20) * scale,
        lineHeight: 1.25,
        color: colour || look.color,
        textShadow: look.textShadow,
        background: look.background,
        padding: look.padding,
        borderRadius: look.borderRadius,
      }}
    >
      {look.highlight
        ? words.map((word, index) => (
          <span key={index} style={index === 0 ? { color: look.highlight } : undefined}>{index ? " " : ""}{word}</span>
        ))
        : look.markBg
        ? words.map((word, index) => (
          <React.Fragment key={index}>{index ? " " : ""}<span style={index === 1 ? { background: look.markBg, borderRadius: 6, padding: "0 4px" } : undefined}>{word}</span></React.Fragment>
        ))
        : shown}
    </span>
  );
}
