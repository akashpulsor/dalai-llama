// @ts-nocheck
/** Where the couple will post the film: it sets the shape the video is made in. */
export const PLATFORMS = [
  ["WhatsApp status", "9:16 vertical"],
  ["Instagram Reel", "9:16 vertical"],
  ["YouTube Shorts", "9:16 vertical"],
  ["Facebook", "1:1 square"],
  ["YouTube / TV screen", "16:9 wide"],
];
/** The brief for one complete wedding invitation film, written from the card's details. Exported
 * for its test. */
export function weddingVideoBrief(f) {
  const couple = [f.bride, f.groom].filter(Boolean).join(" & ") || "the couple";
  const lines = [
    `One complete AI wedding invitation film for ${couple}: a single finished video from start to end, delivered whole, not in separate parts.`,
    f.date && `Wedding date: ${f.date}.`,
    f.city && `City: ${f.city}.`,
    f.functions && `Functions to show, in this order: ${f.functions}.`,
    "Made from the couple's own photos (they send them on the brief page): names, date and functions on screen, warm Indian wedding mood, music throughout.",
    f.platforms?.length && platformDirection(f.platforms),
    f.notes && `Couple's wishes: ${f.notes}.`,
  ];
  return lines.filter(Boolean).join(" ");
}

export function platformDirection(platforms) {
  if (!platforms.length) return "";
  const shapes = [...new Set(platforms.map((p) => PLATFORMS.find(([n]) => n === p)?.[1]).filter(Boolean))];
  return `Target platforms: ${platforms.join(", ")}. Deliver in ${shapes.join(" and ")}.`;
}

