// @ts-nocheck
// Films on the profile: the project's film is one item, and each version put there on its own
// (sourceRenderId) is another, with its own YouTube upload. Plain functions, so they test under node.

/** The showcase path for a film: a project id (the project's film) or { projectId, renderId } (one version). */
export function filmPath(film, action) {
  const { projectId, renderId } = typeof film === "object" && film ? film : { projectId: film };
  return `/tenants/me/showcase/projects/${projectId}/${action}${renderId ? `?renderId=${renderId}` : ""}`;
}

/** Whether the project's own film (not a version of it) is live on the profile. */
export const filmOnProfile = (items, projectId) =>
  items.some((item) => item.sourceProjectId === projectId && !item.sourceRenderId && item.status === "LIVE");

/** The versions of a project's film on the profile on their own. */
export const versionsOnProfile = (items, projectId) =>
  items.filter((item) => item.sourceProjectId === projectId && item.sourceRenderId && item.status !== "REMOVED");

/** Newest first from the API: the latest attempt per channel says where a film stands. */
export const latestPerChannel = (jobs) => jobs.filter((j, i, all) => all.findIndex((k) => k.connectionId === j.connectionId) === i);
