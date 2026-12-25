// @ts-nocheck
// Pure helpers for the ops Cards and Uploads tabs (InviteAdminTabs.jsx), kept apart so node can test them.

export const ROWS = 300;

/** ?status=…&limit=…: "ALL" (or nothing) asks for every card. */
export const cardsQuery = (status) => `?limit=${ROWS}${status && status !== "ALL" ? `&status=${status}` : ""}`;

/** ?kind=…&limit=…: PHOTOS asks for both photo kinds, so it is filtered here, not by the server. */
export const uploadsQuery = (kind) => `?limit=${ROWS}${kind === "MUSIC" || kind === "COUPLE" || kind === "MEMORY" ? `&kind=${kind}` : ""}`;

export const isPhoto = (u) => u.kind === "COUPLE" || u.kind === "MEMORY";
export const isSong = (u) => u.kind === "MUSIC";

/** How far a card got, in the order the studio asks for things. */
export function progress(card) {
  if (card.status === "PUBLISHED") return { label: "Live", tone: "live" };
  if (card.status === "ENDED" || card.status === "TAKEN_DOWN") return { label: card.status === "ENDED" ? "Ended" : "Taken down", tone: "off" };
  const named = !!(card.brideName?.trim() && card.groomName?.trim());
  if (!named) return { label: "Draft · no names yet", tone: "cold" };
  if (!card.functions) return { label: "Draft · names only", tone: "warm" };
  if (!card.photos) return { label: "Draft · no photo", tone: "warm" };
  return { label: "Draft · nearly done", tone: "hot" };
}

/** "Priya & Rahul", or what is missing. */
export const coupleOf = (x) => [x.brideName, x.groomName].map((n) => n?.trim()).filter(Boolean).join(" & ") || "(no names)";

/** Who made it: their name, relation and how to reach them (guests often leave only a phone). */
export function ownerOf(owner) {
  if (!owner) return "—";
  const email = owner.email && !/@guests\.dalaillama\.in$/i.test(owner.email) ? owner.email : null;
  return [owner.name, owner.relation?.toLowerCase(), owner.phone, email].filter(Boolean).join(" · ") || (owner.guest ? "guest, no contact" : "—");
}

export const kb = (bytes) => (bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.round(bytes / 1024)} KB`);

export const when = (iso) => (iso ? new Date(iso).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—");

/** Counts for the summary line above the list. */
export function tally(cards) {
  return {
    total: cards.length,
    live: cards.filter((c) => c.status === "PUBLISHED").length,
    named: cards.filter((c) => c.brideName?.trim() && c.groomName?.trim()).length,
    withPhotos: cards.filter((c) => c.photos > 0).length,
    withSong: cards.filter((c) => c.songs > 0).length,
  };
}
