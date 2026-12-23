// Venue search as you type: Photon (photon.komoot.io, OpenStreetMap places, no key, open to browsers),
// kept to India. Picking a place fills the venue's name, its address and a Google Maps pin at its exact spot.

const INDIA_BBOX = "68,6,98,37";

/** The search URL for what they typed, or null while it is too short to search. */
export function placeSearchUrl(text) {
  const q = (text || "").trim();
  if (q.length < 3) return null;
  return `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=6&lang=en&bbox=${INDIA_BBOX}`;
}

/** A Google Maps link to an exact spot. */
export const pinUrl = (lat, lon) => `https://www.google.com/maps/search/?api=1&query=${lat},${lon}`;

/** One search result as the venue fields it fills in, or null for a place outside India or with no name. */
export function toVenue(feature) {
  const p = feature?.properties || {};
  const [lon, lat] = feature?.geometry?.coordinates || [];
  if (!p.name || p.countrycode !== "IN" || lat == null || lon == null) return null;
  const street = [p.housenumber, p.street].filter(Boolean).join(" ");
  const address = [street, p.district || p.locality, p.city || p.county, p.state, p.postcode]
    .filter((x, i, all) => x && x !== p.name && all.indexOf(x) === i).join(", ");
  return { venueName: p.name.slice(0, 120), venueAddress: address.slice(0, 300), mapUrl: pinUrl(lat, lon) };
}

/** The venues for a Photon answer, duplicates (same name and address) dropped. */
export function venuesFrom(answer) {
  const seen = new Set();
  return (answer?.features || []).map(toVenue).filter((v) => {
    if (!v) return false;
    const key = `${v.venueName}|${v.venueAddress}`.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** The exact spot in a pin link made by pinUrl (or any Maps link ending in query=lat,lon), else null. */
export function pinOf(mapUrl) {
  const m = /[?&]query=(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)(?:&|$)/.exec(mapUrl || "");
  return m ? `${m[1]},${m[2]}` : null;
}
