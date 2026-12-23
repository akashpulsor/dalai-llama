// The card plans, as the server sells them (pre-production-service CardPlan + InvitationProperties).
// Prices always come from the server's pricing; this only knows the order and what each plan includes.

/** Each plan includes everything below it. LINK is an earlier plan, no longer sold. */
const RANK = { FREE: 0, LINK: 1, GUESTS: 2, VIDEO: 3, VIDEO_MUSIC: 4 };

/** The free e-card lists at most this many guests (CardPlan.FREE_GUEST_LIMIT). */
export const FREE_GUEST_LIMIT = 100;

/** The plans on sale, cheapest first. */
export const ON_SALE = ["GUESTS", "VIDEO", "VIDEO_MUSIC"];

export const PLAN_NAMES = {
  FREE: "Free e-card",
  GUESTS: "Card + guest management",
  VIDEO: "Card video",
  VIDEO_MUSIC: "Card video + AI song",
};

export const PLAN_POINTS = {
  FREE: "Your card at your own link, with up to 100 guests and their WhatsApp numbers; send the card in one tap, RSVPs for every function. Shows our logo and our ads on your card.",
  GUESTS: "Your card at your own link, no logo. Each guest gets their own card with their name and only their functions, sent from here on WhatsApp; you see who opened and replied.",
  VIDEO: "Everything in card + guest management, and your card as a video for WhatsApp status with your own song. Preview the video free first.",
  VIDEO_MUSIC: "Everything in card video, and songs made for your card with AI (up to 5).",
};

/** Whether a card on `plan` (null = not paid) has what `wanted` gives. */
export const planIncludes = (plan, wanted) => (RANK[plan] ?? -1) >= RANK[wanted];

/** The plans a card on `plan` can still move up to. */
export const plansAbove = (plan) => ON_SALE.filter((p) => RANK[p] > (RANK[plan] ?? -1));

/** What moving up costs, as the server charges it: the new plan less what was paid for the old one
 * (an earlier LINK card counts as the guest plan; a free card paid nothing). */
export function stepUpPaise(plansPaise, from, to) {
  const credit = !from || from === "FREE" ? 0 : (plansPaise?.[from === "LINK" ? "GUESTS" : from] || 0);
  return Math.max(0, (plansPaise?.[to] || 0) - credit);
}

/** Set by the Video tab so Publish opens on the video plan. */
export const WANT_VIDEO_KEY = "invites.wantVideo";

/** The studio tab a move up to this plan unlocks, opened straight after paying. */
export const unlockedTab = (plan) => (plan === "VIDEO_MUSIC" ? "music" : plan === "VIDEO" ? "video" : "guests");

/** A card's name on the home list: the couple's names, or "Not named yet" for a draft with neither. */
export const cardName = (inv) => {
  const bride = inv.brideName?.trim(), groom = inv.groomName?.trim();
  return bride || groom ? `${bride || "Bride"} & ${groom || "Groom"}` : "Not named yet";
};
