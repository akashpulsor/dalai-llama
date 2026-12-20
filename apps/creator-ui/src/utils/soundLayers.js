// Where each sound layer plays in the film -- the browser twin of post-production's FilmSoundtrack,
// so the timeline draws a layer exactly where the render will mix it.

/** Still being made or checked on the server's worker queue. */
export const isSoundLayerPending = (layer) => layer?.status === "QUEUED" || layer?.status === "PROCESSING";

/** Each layer's start and end in film seconds: its shot's start on the timeline plus its own
 * offset. Only ready layers are placed (the render mixes nothing else), and layers of shots not on
 * the timeline are dropped; switched-off layers are kept (and flagged) so the lane can show them
 * dimmed. */
export function placeSoundLayers(timeline, layers = []) {
  const shotStart = new Map();
  (timeline?.sections || []).forEach((section) => section.shots.forEach((shot) => shotStart.set(shot.shotId, shot.start)));
  return layers
    .filter((layer) => shotStart.has(layer.shotId) && (layer.status ?? "COMPLETED") === "COMPLETED")
    .map((layer) => {
      const start = shotStart.get(layer.shotId) + (layer.offsetMs || 0) / 1000;
      const length = Number(layer.durationSeconds) || 0;
      return { layer, start, end: start + length, included: layer.included !== false };
    })
    .sort((a, b) => a.start - b.start);
}

/** "1.5" for 1500 ms -- what the start-time box shows. */
export const msToSeconds = (ms) => String(Math.round((ms || 0) / 100) / 10);

/** 1500 for "1.5"; null when the text is not a usable time. */
export function secondsToMs(text) {
  const value = Number(String(text).trim());
  return Number.isFinite(value) && value >= 0 ? Math.round(value * 1000) : null;
}

// A voice speaks about 2.5 words a second (150 a minute) -- slower when emotional, so this errs short.
const SPOKEN_WORDS_PER_SECOND = 2.5;

/** About how long a typed line takes to say, before it is generated; 0 for no words. */
export function estimateSpokenSeconds(text = "") {
  const words = cueFree(text).split(/\s+/).filter(Boolean).length;
  if (!words) return 0;
  const pauses = countOf(text, /\[short pause]/gi) * 0.5 + countOf(text, /\[long pause]/gi) * 1.2
    + countOf(text, /\.\.\.|…/g) * 0.3;
  return Math.round((words / SPOKEN_WORDS_PER_SECOND + 0.4 + pauses) * 10) / 10;
}

const CUE = /\[[^[\]]{1,40}]/g;
const countOf = (text, pattern) => (String(text).match(pattern) || []).length;
const cueFree = (text) => String(text).replace(CUE, " ").trim();

/** Delivery cues ElevenLabs eleven_v3 acts out rather than reads; a line using one is voiced on
 * eleven_v3 and captioned without it (post-production's SpokenCues). "…" is a breath on any voice. */
export const SPOKEN_CUES = [
  "[whispers]", "[softly]", "[excited]", "[laughs]", "[sighs]", "[crying]", "[short pause]", "[long pause]", "…",
];

/** The line with {@code cue} put in at {@code at} (the cursor), spaced from the words around it;
 * returns the new text and where the cursor goes. */
export function insertCue(text = "", cue, at = text.length) {
  const before = text.slice(0, at).replace(/\s+$/, "");
  const after = text.slice(at).replace(/^\s+/, "");
  const joined = `${before}${before ? " " : ""}${cue}`;
  return { text: `${joined}${after ? ` ${after}` : ""}`, cursor: joined.length + (after ? 1 : 0) };
}

/** The words a line is captioned with: its cues taken out (as post-production does). */
export function captionWords(text = "") {
  return String(text).replace(CUE, " ").replace(/\s+/g, " ").replace(/ ([,.!?…])/g, "$1").trim();
}

/** Where a shot sits in the film -- its cut in the latest film -- or, before there is a film, just
 * the shot itself (filmSeconds null). */
export function shotPlacement(film, shot) {
  const cut = (film?.cuts || []).find((candidate) => candidate.shotId === shot?.id);
  const filmSeconds = Number(film?.durationSeconds) || null;
  if (cut && filmSeconds) return { shotStart: cut.startSeconds, shotEnd: cut.endSeconds, filmSeconds };
  return { shotStart: 0, shotEnd: Number(shot?.durationSeconds) || null, filmSeconds: null };
}

const s = (seconds) => `${Math.round(seconds * 10) / 10} s`;

/**
 * Whether a sound starting {@code offsetSeconds} into its shot and lasting {@code seconds} fits.
 * The render cuts anything past the end of the film, so running past it is an error; a sound
 * running on past its own shot (into the next) is only a note -- often what is wanted.
 * Returns null when it fits or the length is not known yet.
 */
export function soundFit({ shotStart = 0, shotEnd = null, filmSeconds = null }, offsetSeconds, seconds) {
  if (!(seconds > 0) || !Number.isFinite(offsetSeconds)) return null;
  const start = shotStart + offsetSeconds;
  const end = start + seconds;
  if (filmSeconds && end > filmSeconds + 0.05) {
    const room = Math.max(0, filmSeconds - start);
    return {
      level: "error",
      overBy: end - filmSeconds,
      room,
      message: `${s(seconds)} long but only ${s(room)} of film is left from where it starts — the last ${s(end - filmSeconds)} will be cut off. `
        + `Shorten it${room > 0 ? ` to ${s(room)}` : ""} or start it earlier.`,
    };
  }
  if (shotEnd && end > shotEnd + 0.05) {
    return {
      level: filmSeconds ? "note" : "error",
      overBy: end - shotEnd,
      room: Math.max(0, shotEnd - start),
      message: filmSeconds
        ? `${s(seconds)} long: it carries ${s(end - shotEnd)} into the next shot.`
        : `${s(seconds)} long but this shot has only ${s(Math.max(0, shotEnd - start))} from where it starts. Combine the film to check it against the whole film.`,
    };
  }
  return null;
}
