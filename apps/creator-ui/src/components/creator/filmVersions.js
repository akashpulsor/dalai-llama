// How a version of the film is named in a list. Pure, so it is tested with node --test.

const STATUS_WORD = { QUEUED: "queued", PROCESSING: "joining", FAILED: "failed" };

/** "Bridal · 20 Dec, 11:21 pm · published", or "Version 3 · …" for an unnamed one; the base film
 * says so ("Base · Version 1 · …"). */
export function versionLabel(version, number, base = null) {
  const when = version.createdAt
    ? new Date(version.createdAt).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })
    : "";
  return [
    base && base.renderId === version.renderId ? "Base" : "",
    version.versionName || `Version ${number}`,
    when,
    version.published ? "published" : STATUS_WORD[version.status],
  ].filter(Boolean).join(" · ");
}

/** The base film every other version is edited from: the first one that finished (versions come
 * newest first). Null until one has. */
export function baseVersionOf(versions) {
  const finished = (versions || []).filter((version) => version.status === "COMPLETED");
  return finished.length ? finished[finished.length - 1] : null;
}
