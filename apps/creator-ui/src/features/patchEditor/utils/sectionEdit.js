// What Kling O3 Pro's video-to-video edit accepts, as the editor checks it before sending.
// Pure, so it is tested with node --test. The server checks the same limits (SectionEditService).

export const MIN_SECONDS = 3;
export const MAX_SECONDS = 15;
export const MAX_REFERENCE_IMAGES = 4;

/** Whether the timeline selection can be sent to Kling, and what to tell the creator. */
export function selectionCheck(selection) {
  if (!selection) {
    return { ok: false, seconds: 0, message: "Drag across the timeline, or press I and O, to select the part to change." };
  }
  const seconds = Math.max(0, selection.outPoint - selection.inPoint);
  if (seconds < MIN_SECONDS) {
    return { ok: false, seconds, message: `Select at least ${MIN_SECONDS} seconds: Kling edits 3 to 15 s.` };
  }
  if (seconds > MAX_SECONDS) {
    return { ok: false, seconds, message: `Select at most ${MAX_SECONDS} seconds: Kling edits 3 to 15 s.` };
  }
  return { ok: true, seconds, message: "Ready to edit." };
}
