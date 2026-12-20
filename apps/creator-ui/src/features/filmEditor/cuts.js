// The film's cut points, as the AI editor shows them. Pure, so it is tested with node --test.

/** A film's cuts in order, each with its shot's current clip, or [] for a film joined before cut
 * points were kept (or an uploaded one). {@code clips} are the project's current shot clips. */
export function cutsOf(film, clips = []) {
  const cuts = film?.cuts || [];
  const clipFor = new Map(clips.filter((clip) => clip?.shotId).map((clip) => [clip.shotId, clip]));
  return cuts.map((cut, index) => ({
    ...cut,
    index,
    shotNumber: cut.shotNumber ?? index + 1,
    clip: clipFor.get(cut.shotId) || null,
  }));
}

/** The cut on screen at {@code seconds}: the last one started by then (a blend belongs to the shot
 * coming in). */
export function cutAt(cuts, seconds) {
  let current = null;
  for (const cut of cuts) {
    if (cut.startSeconds <= seconds + 1e-3) current = cut;
  }
  return current;
}

/** Shots whose clip changed since the film was joined: the film still shows the old take. */
export function changedSinceJoin(film, clips = []) {
  const builtFrom = new Set(film?.sourceVersionIds || []);
  if (!builtFrom.size) return [];
  return clips.filter((clip) => clip?.versionId && !builtFrom.has(clip.versionId));
}

/** 0:02.6 -- minutes, seconds and tenths, how an editor reads a cut. */
export function clock(seconds) {
  const tenths = Math.round(Math.max(0, seconds) * 10);
  const minutes = Math.floor(tenths / 600);
  const rest = (tenths % 600) / 10;
  return `${minutes}:${rest.toFixed(1).padStart(4, "0")}`;
}

/** The caption burned into the film on {@code shotNumber}, or "". */
export function burnedCaption(film, shotNumber) {
  return film?.captions?.find((line) => line.shotNumber === shotNumber)?.text || "";
}

/** The look a shot's caption is shown in: its own, else the film's; and where and how big. */
export function lineLook(finish, index) {
  const own = finish?.looks?.[index] || {};
  return {
    style: own.style || finish?.captionStyle || "REEL",
    font: own.font || finish?.captionFont || null,
    position: own.position || null,
    size: own.size || null,
    colour: own.colour || null,
    own: !!(own.style || own.font),
  };
}

/** Caption places, as post-production's CaptionPosition: rows top to bottom, left to right. */
export const CAPTION_POSITIONS = [
  "TOP_LEFT", "TOP", "TOP_RIGHT",
  "MIDDLE_LEFT", "MIDDLE", "MIDDLE_RIGHT",
  "BOTTOM_LEFT", "BOTTOM", "BOTTOM_RIGHT",
];

/** Caption sizes, as post-production's CaptionSize, with how much bigger than the look's own. */
export const CAPTION_SIZES = [
  { value: "SMALL", label: "S", scale: 0.75 },
  { value: null, label: "M", scale: 1 },
  { value: "LARGE", label: "L", scale: 1.3 },
  { value: "XL", label: "XL", scale: 1.6 },
];

/** Caption colours offered: the look's own, then colours that read on film. */
export const CAPTION_COLOURS = [
  { value: null, label: "Look's own" },
  { value: "#FFFFFF", label: "White" },
  { value: "#FFF4D6", label: "Cream" },
  { value: "#FFD166", label: "Gold" },
  { value: "#FFE14D", label: "Yellow" },
  { value: "#FF8FB1", label: "Pink" },
  { value: "#E63946", label: "Red" },
  { value: "#7FD8FF", label: "Sky" },
  { value: "#9BE564", label: "Green" },
  { value: "#111111", label: "Black" },
];

export const sizeScale = (size) => CAPTION_SIZES.find((option) => option.value === (size || null))?.scale || 1;

/** Where the editor's preview sits on the player for a caption place; null is the looks' low centre. */
export function placementClass(position) {
  const [row, column] = position
    ? [position.startsWith("TOP") ? "top" : position.startsWith("MIDDLE") ? "middle" : "bottom",
      position.endsWith("LEFT") ? "left" : position.endsWith("RIGHT") ? "right" : "centre"]
    : ["low", "centre"];
  const vertical = { top: "top-[6%]", middle: "top-1/2 -translate-y-1/2", bottom: "bottom-[6%]", low: "bottom-[18%]" }[row];
  const horizontal = { left: "items-start text-left", right: "items-end text-right", centre: "items-center text-center" }[column];
  return `${vertical} ${horizontal}`;
}

/** Whether the caption look, lettering or movement differs from the one the film was made with. */
export function captionLookChanged(film, finish) {
  if (!finish?.captionsOn) return false;
  return (film?.captionStyle || "NONE") !== finish.captionStyle
    || (film?.captionFont || null) !== (finish.captionFont || null)
    || (film?.captionMotion || "LOOK") !== (finish.captionMotion || "LOOK");
}

/** Shot numbers whose typed caption is not the one burned into the film: recombine to see them. */
export function captionsToBurn(film, finish) {
  if (!finish) return [];
  return finish.lines
    .map((text, index) => ({ text: finish.captionsOn ? text.trim() : "", shotNumber: index + 1, look: finish.looks?.[index] || {} }))
    .filter(({ text, shotNumber, look }) => {
      const burned = film?.captions?.find((line) => line.shotNumber === shotNumber);
      return text !== (burned?.text || "")
        || (text && ["style", "font", "position", "size", "colour"].some((key) => (look[key] || null) !== (burned?.[key] || null)));
    })
    .map(({ shotNumber }) => shotNumber);
}
