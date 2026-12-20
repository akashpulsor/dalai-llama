// @ts-nocheck
import React from "react";
import { useDispatch } from "react-redux";
import { showFlash } from "@dalaillama/shared-store";
import {
  useAssembleFilmMutation,
  useGetFilmReadinessQuery,
  useGetLatestFilmQuery,
  useListFilmVersionsQuery,
} from "../../api/creatorEndpoints.js";
import { finishRequest, initialFinish } from "./FilmFinishOptions.jsx";

const POLL_INTERVAL_MS = 4000;
const POLL_MAX_ATTEMPTS = 225; // ~15 minutes, an ffmpeg join of a long project

/** Polls the latest film until it is done (COMPLETED or FAILED); null if it is still going after
 * ~15 minutes. Joins and upscales are queued on the server, so every one of them ends here. */
export async function waitForFilm(refetchFilm) {
  for (let attempt = 0; attempt < POLL_MAX_ATTEMPTS; attempt += 1) {
    // eslint-disable-next-line no-await-in-loop
    await new Promise((resolve) => { setTimeout(resolve, POLL_INTERVAL_MS); });
    // eslint-disable-next-line no-await-in-loop
    const latest = await refetchFilm().unwrap();
    if (latest?.status === "COMPLETED" || latest?.status === "FAILED") return latest;
  }
  return null;
}

/**
 * Joining a project's shots into its film, shared by the film bar on the project page and the AI
 * editor: whether it can be joined (and why not), the latest film, how the next one is finished
 * (taken from the last film once both have loaded, then left to the creator), and combine -- which
 * is queued on the server, so it polls until the film is done or failed.
 *
 * <p>Every combine is a version of the film with its own id, and can be given a name. The creator
 * picks which version is on screen ({@code view}); publishing then acts on that one, and the one
 * published last is what the client and the profile see -- so a new version changes nothing there.
 */
export default function useFilmCombine(projectId) {
  const dispatch = useDispatch();
  const flash = React.useCallback((message, type) => dispatch(showFlash({ message, type })), [dispatch]);
  const { data: readiness } = useGetFilmReadinessQuery(projectId, { skip: !projectId });
  const { data: latestFilm, isLoading: filmLoading, refetch: refetchFilm } = useGetLatestFilmQuery(projectId, { skip: !projectId });
  const { data: versions = [] } = useListFilmVersionsQuery(projectId, { skip: !projectId });
  const [viewingId, setViewingId] = React.useState(null);
  const [versionName, setVersionName] = React.useState("");
  const film = (viewingId && versions.find((version) => version.renderId === viewingId)) || latestFilm;
  const [assemble] = useAssembleFilmMutation();
  const [joining, setJoining] = React.useState(false);
  const [finish, setFinish] = React.useState(null);
  const shotCount = readiness?.totalShots || 0;

  React.useEffect(() => { setFinish(null); setViewingId(null); setVersionName(""); }, [projectId]);
  // Showing another version also brings back how it was finished, to start the next one from.
  const view = (renderId) => { setViewingId(renderId || null); setFinish(null); };
  React.useEffect(() => {
    if (finish === null && shotCount > 0 && !filmLoading) setFinish(initialFinish(film, shotCount));
  }, [finish, shotCount, film, filmLoading]);

  const ready = readiness?.ready === true;
  const missing = readiness?.missingShotRefs || [];
  // Shots the client films need their footage uploaded, not generating -- said separately so the
  // creator knows which ones are waiting on someone else.
  const awaitingClient = readiness?.awaitingClientFootageShotRefs || [];
  const toGenerate = missing.filter((ref) => !awaitingClient.includes(ref));
  const disabledReason = ready
    ? null
    : missing.length
      ? [
          toGenerate.length ? `Please generate: ${toGenerate.join(", ")}` : null,
          awaitingClient.length ? `Waiting for client footage: ${awaitingClient.join(", ")}` : null,
        ].filter(Boolean).join(" · ")
      : "Please generate all shots";

  const combine = async () => {
    if (!ready || joining) return;
    setJoining(true);
    try {
      const name = versionName.trim();
      const body = finish ? finishRequest(finish) : undefined;
      await assemble({ projectId, finish: name ? { ...(body || {}), versionName: name } : body }).unwrap();
      setViewingId(null);
      setVersionName("");
      flash("Joining the shots into one film…", "info");
      const latest = await waitForFilm(refetchFilm);
      if (latest?.status === "COMPLETED") flash("The film is ready.", "success");
      else if (latest?.status === "FAILED") flash(latest.lastError || "Joining the shots failed.", "error");
      else flash("Still joining — it will appear here when it finishes.", "info");
    } catch (error) {
      flash(error?.data?.message || error?.data?.error || "Could not join the shots", "error");
    } finally {
      setJoining(false);
    }
  };

  return {
    readiness, ready, disabledReason, shotCount, film, filmLoading, refetchFilm, finish, setFinish, joining, combine,
    versions, view, versionName, setVersionName,
  };
}
