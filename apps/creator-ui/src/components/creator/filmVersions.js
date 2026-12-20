// How a version of the film is named in a list. Pure, so it is tested with node --test.

const STATUS_WORD = { QUEUED: "queued", PROCESSING: "joining", FAILED: "failed" };

/** "Bridal · 20 Dec, 11:21 pm · published", or "Version 3 · …" for an unnamed one. */
export function versionLabel(version, number) {
  const when = version.createdAt
    ? new Date(version.createdAt).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })
    : "";
  return [
    version.versionName || `Version ${number}`,
    when,
    version.published ? "published" : STATUS_WORD[version.status],
  ].filter(Boolean).join(" · ");
}
