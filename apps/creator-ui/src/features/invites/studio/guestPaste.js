// Adding guests fast: a pasted list in any shape (one guest per line, "Neha 98333 33333", "Neha, +91 98333-33333",
// a WhatsApp list), and the phone's contact picker. Pure helpers; the Guests tab sends what they return.

const HEADER = /^(name|guest|whatsapp|phone|mobile|number|no|group|party|size|email|\s)+$/i;
const PHONE = /(\+?\d[\d\s\-().]{8,}\d)/;

/** The digits of a phone number, Indian 10-digit numbers kept as they are typed (the server stores what we send). */
export function cleanPhone(raw) {
  const plus = (raw || "").trim().startsWith("+");
  const digits = (raw || "").replace(/\D/g, "");
  if (digits.length < 10 || digits.length > 13) return "";
  return (plus ? "+" : "") + digits;
}

/** One line as a guest: its phone number wherever it sits, the rest is the name. Null for a line with no name. */
export function parseLine(line) {
  const text = (line || "").replace(/^\s*(\d+[.)]|[-*•])\s+/, "").trim(); // "1. Neha", "- Neha"
  if (!text) return null;
  const m = PHONE.exec(text);
  const phone = m ? cleanPhone(m[1]) : "";
  const name = (m ? text.replace(m[1], " ") : text).replace(/[,;:|\t]+/g, " ").replace(/\s+/g, " ").trim();
  if (!name || HEADER.test(name)) return null; // a header row ("name, whatsapp, group")
  return { name: name.slice(0, 120), phone };
}

/** A pasted list as guests: one per line, duplicates (same phone, or same name with no phone) and guests already on the list dropped. */
export function parseList(text, existing = []) {
  const seen = new Set(existing.map(keyOf));
  const out = [];
  for (const line of (text || "").split(/\r?\n/)) {
    const g = parseLine(line);
    if (!g || seen.has(keyOf(g))) continue;
    seen.add(keyOf(g));
    out.push(g);
  }
  return out;
}

/** Same guest: the same number (last 10 digits), or the same name when there is no number. */
export function keyOf(g) {
  const digits = (g.phone || "").replace(/\D/g, "");
  return digits ? `p:${digits.slice(-10)}` : `n:${(g.name || "").trim().toLowerCase()}`;
}

/** Contacts from the phone's picker (navigator.contacts.select) as guests. */
export function fromContacts(contacts, existing = []) {
  const text = (contacts || []).map((c) => `${(c.name || [])[0] || ""} ${(c.tel || [])[0] || ""}`).join("\n");
  return parseList(text, existing);
}

/** How many more guests the card takes: the free card holds `limit`, a guest plan any number (Infinity). */
export const roomFor = (count, limit) => (limit === Infinity ? Infinity : Math.max(0, limit - count));

/** The phone can open its contact list (Chrome on Android). */
export const canPickContacts = () => typeof navigator !== "undefined" && !!navigator.contacts?.select;
