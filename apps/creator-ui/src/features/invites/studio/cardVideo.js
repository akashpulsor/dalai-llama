// The card as a video: the words on it and when they show. Same rules as the server
// (CardCaption: up to 6 lines, 70 characters, from 0–60 s, for 1–10 s) and as the page the
// recorder plays (dalaillama.in/w/_render, cardAutoplay.js in the website).

export const MAX_CAPTIONS = 6;
export const MAX_CAPTION_CHARS = 70;

/** Trims, clamps and drops empty lines, as the server would. */
export function cleanCaptions(list) {
  return (list || [])
    .map((c) => ({ text: String(c.text || "").trim().slice(0, MAX_CAPTION_CHARS), at: Math.max(0, Math.min(60, Number(c.at) || 0)), for: Math.max(1, Math.min(10, Number(c.for) || 3)) }))
    .filter((c) => c.text)
    .slice(0, MAX_CAPTIONS);
}

/** The lines on screen at second s. */
export function captionsAt(captions, s) {
  return (captions || []).filter((c) => s >= c.at && s < c.at + c.for);
}

const first = (name) => String(name || "").trim().split(/\s+/)[0] || "";

function weddingDate(inv) {
  const events = inv.events || [];
  const wedding = events.find((e) => e.type === "WEDDING") || events[0];
  if (!wedding?.startsAt) return "";
  return new Date(wedding.startsAt).toLocaleDateString("en-IN", { day: "numeric", month: "long", timeZone: "Asia/Kolkata" });
}

/** Ready-made lines in the couple's own names and date, not yet on the video. */
export function captionIdeas(inv, existing = []) {
  const bride = first(inv.brideName);
  const groom = first(inv.groomName);
  const date = weddingDate(inv);
  const ideas = [
    { text: "You're invited", at: 0.5, for: 3 },
    bride && groom ? { text: `${bride} weds ${groom}`, at: 6, for: 3.5 } : null,
    date ? { text: `Save the date · ${date}`, at: 11, for: 3.5 } : null,
    { text: "We can't wait to celebrate with you", at: 20, for: 4 },
  ].filter(Boolean);
  const taken = new Set(existing.map((c) => c.text));
  return ideas.filter((i) => !taken.has(i.text));
}

/** Where a line of their own starts: a second after the last one ends. */
export function nextStart(captions) {
  const end = Math.max(0, ...captions.map((c) => (Number(c.at) || 0) + (Number(c.for) || 3)));
  return Math.min(60, captions.length ? end + 1 : 0.5);
}
