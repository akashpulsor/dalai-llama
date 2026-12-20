// Language versions of a film, as the editor shows them. Pure, so it is tested with node --test.
import { estimateSpokenSeconds } from "../../utils/soundLayers.js";

/** fal's price per second of lip-synced video -- post-production's LipSyncModel. */
export const LIPSYNC_USD_PER_SECOND = { STANDARD: 0.05, PRO: 0.0833 };

/** The padding and shortest stretch post-production's DubSpans uses around each spoken line. */
const PAD_SECONDS = 0.5;
const MIN_SECONDS = 1.5;

/** Roughly how many seconds will be lip-synced, and what that costs: the whole film, or about each
 * spoken line plus a little either side (close lines merge, so this errs high). */
export function lipSyncEstimate({ scope, quality, filmSeconds = 0, lineSeconds = [] }) {
  const spoken = lineSeconds.reduce((total, seconds) => total + Math.max(MIN_SECONDS, (Number(seconds) || 0) + PAD_SECONDS), 0);
  const seconds = Math.round((scope === "WHOLE" ? filmSeconds : Math.min(filmSeconds || spoken, spoken)) * 10) / 10;
  return { seconds, usd: Math.round(seconds * (LIPSYNC_USD_PER_SECOND[quality] || LIPSYNC_USD_PER_SECOND.STANDARD) * 100) / 100 };
}

/** Whether a translated line is likely to run longer than the original it replaces. */
export function lineFit(translation, originalSeconds) {
  const estimate = estimateSpokenSeconds(translation || "");
  const room = Number(originalSeconds) || 0;
  return { estimate, over: room > 0 && estimate > room + 0.5 };
}

export const isDubActive = (dub) => dub?.status === "QUEUED" || dub?.status === "PROCESSING";

/** What the editor's player can switch to: the newest finished version in each language. */
export function playableVersions(dubs = []) {
  const seen = new Set();
  return dubs
    .filter((dub) => dub.status === "COMPLETED" && dub.videoUrl)
    .filter((dub) => (seen.has(dub.language) ? false : seen.add(dub.language)));
}
