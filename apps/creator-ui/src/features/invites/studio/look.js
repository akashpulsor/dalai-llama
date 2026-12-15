// @ts-nocheck
// The composed look a couple or their creator puts on top of a design. Plain JS so it is testable without a bundler.

/** The sections a couple (or their creator) can reorder, hide and retitle; the hero and footer stay put. */
export const SECTIONS = [["story", "Our story"], ["families", "Families"], ["events", "Functions"], ["gallery", "Photos"], ["rsvp", "RSVP"]];
export const HEADING_WORD = { story: "story", families: "family", events: "events", gallery: "gallery", rsvp: "rsvp" };

/** The composed look on top of the design: { order, hidden, headings, fonts: [display, body], colours: {deep, accent, paper} }. */
export function lookOf(design) {
  const d = design || {};
  const known = SECTIONS.map(([k]) => k);
  const order = [...(d.order || []).filter((k) => known.includes(k)), ...known.filter((k) => !(d.order || []).includes(k))];
  return { order, hidden: d.hidden || [], headings: d.headings || {}, fonts: d.fonts || null, colours: d.colours || null };
}
