// @ts-nocheck
import React, { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef } from "react";
import * as videoService from "../services/videoService.js";
import * as thumbnailService from "../services/thumbnailService.js";
import { canRedo, canUndo } from "../services/historyService.js";
import { computeSegments } from "../utils/edl.js";
import { clamp } from "../utils/time.js";
import { isCompletedJobStatus, isFailedJobStatus, jobErrorMessage, sleep } from "../utils/jobStatus.js";
import {
  useCreateDubbingJobMutation,
  useGenerateUpscaleMutation,
  useRequestSectionEditMutation,
  useLazyGetSectionEditQuery,
  useLazyGetDubbingJobQuery,
} from "../../../api/creatorEndpoints.js";
import { initialPatchEditorState, patchEditorReducer } from "./patchEditorReducer.js";

const JOB_POLL_INTERVAL_MS = 2000;

const PatchEditorContext = createContext(null);

function triggerBrowserDownload(url, filename) {
  const link = document.createElement("a");
  link.href = url;
  link.download = filename || "clip.mp4";
  document.body.appendChild(link);
  link.click();
  link.remove();
}

export function PatchEditorProvider({ children }) {
  const [state, dispatch] = useReducer(patchEditorReducer, initialPatchEditorState);
  const [triggerSectionEdit] = useRequestSectionEditMutation();
  const [triggerGetSectionEdit] = useLazyGetSectionEditQuery();
  const [triggerCreateDubbingJob] = useCreateDubbingJobMutation();
  const [triggerGetDubbingJob] = useLazyGetDubbingJobQuery();
  const [triggerGenerateUpscale] = useGenerateUpscaleMutation();
  const thumbnailRunId = useRef(0);
  // A hosted video plays straight from its URL; its bytes, which cutting and exporting need, are
  // fetched behind the player. sourceLoadId drops a download that a newer video has replaced.
  const sourceLoadId = useRef(0);
  const pendingFile = useRef(null);
  const sourceFile = useCallback(
    async () => state.sourceFile || (pendingFile.current ? pendingFile.current : null),
    [state.sourceFile]
  );

  useEffect(() => {
    if (state.status !== "ready" || !state.sourceFile || !state.duration) return undefined;

    const runId = ++thumbnailRunId.current;
    dispatch({ type: "THUMBNAILS_LOADING" });

    thumbnailService
      .generateThumbnails({
        file: state.sourceFile,
        duration: state.duration,
        count: 40,
        isCancelled: () => thumbnailRunId.current !== runId,
      })
      .then((items) => {
        if (thumbnailRunId.current === runId) dispatch({ type: "THUMBNAILS_READY", items });
      })
      .catch(() => {
        if (thumbnailRunId.current === runId) dispatch({ type: "THUMBNAILS_ERROR" });
      });

    return () => {
      thumbnailRunId.current += 1;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.status, state.sourceFile, state.duration]);

  useEffect(
    () => () => {
      if (state.sourceUrl) URL.revokeObjectURL(state.sourceUrl);
      if (state.extraction.url) URL.revokeObjectURL(state.extraction.url);
      if (state.exportState.url) URL.revokeObjectURL(state.exportState.url);
      state.history.present.forEach((entry) => {
        if (entry.replacementUrl) URL.revokeObjectURL(entry.replacementUrl);
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const readSource = useCallback(async (file, hostedUrl = null) => {
    sourceLoadId.current += 1;
    pendingFile.current = null;
    dispatch({ type: "SOURCE_LOADING" });
    try {
      const metadata = await videoService.probeMetadata(file);
      if (!metadata.duration || !Number.isFinite(metadata.duration)) {
        throw new Error("Could not determine video duration for this file.");
      }
      const url = URL.createObjectURL(file);
      dispatch({
        type: "SOURCE_READY",
        file,
        url,
        hostedUrl,
        name: file.name,
        duration: metadata.duration,
        width: metadata.width,
        height: metadata.height,
      });
    } catch (error) {
      dispatch({ type: "SOURCE_ERROR", error: error.message || "Could not load this video." });
    }
  }, []);

  const loadSource = readSource;

  // Opens a video generated elsewhere in the app (a shot, the combined film). It streams from its
  // URL at once, as the film tab does; the File that extractClip/exportVideo need (they key off
  // `file.name`) downloads in the background and is awaited only by the action that needs it.
  const loadSourceFromUrl = useCallback(
    async (assetUrl, assetName) => {
      const loadId = ++sourceLoadId.current;
      dispatch({ type: "SOURCE_LOADING" });
      const name = assetName || assetUrl.split("/").pop()?.split("?")[0] || "video.mp4";
      const download = fetch(assetUrl)
        .then((response) => {
          if (!response.ok) throw new Error(`Could not fetch the video (${response.status}).`);
          return response.blob();
        })
        .then((blob) => new File([blob], name, { type: blob.type || "video/mp4" }));
      pendingFile.current = download;
      try {
        const metadata = await videoService.probeMetadata(assetUrl);
        if (sourceLoadId.current !== loadId) return;
        if (!metadata.duration || !Number.isFinite(metadata.duration)) throw new Error("Could not determine video duration.");
        dispatch({
          type: "SOURCE_READY", file: null, url: assetUrl, hostedUrl: assetUrl, name,
          duration: metadata.duration, width: metadata.width, height: metadata.height,
        });
      } catch (error) {
        if (sourceLoadId.current !== loadId) return;
        dispatch({ type: "SOURCE_ERROR", error: error.message || "Could not load this video." });
        return;
      }
      download
        .then((file) => { if (sourceLoadId.current === loadId) dispatch({ type: "SOURCE_FILE_READY", file }); })
        .catch(() => {});
    },
    []
  );

  const setSelection = useCallback(
    (inPoint, outPoint) => {
      const duration = state.duration || 0;
      const clampedIn = clamp(Math.min(inPoint, outPoint), 0, duration);
      const clampedOut = clamp(Math.max(inPoint, outPoint), 0, duration);
      dispatch({ type: "SET_SELECTION", inPoint: clampedIn, outPoint: Math.max(clampedOut, clampedIn + 0.05) });
    },
    [state.duration]
  );

  const setCurrentTime = useCallback((time) => {
    dispatch({ type: "SET_CURRENT_TIME", time });
  }, []);

  const setPlaying = useCallback((isPlaying) => {
    dispatch({ type: "SET_PLAYING", isPlaying });
  }, []);

  const toggleLoop = useCallback(() => dispatch({ type: "TOGGLE_LOOP" }), []);

  const setViewMode = useCallback((mode) => dispatch({ type: "SET_VIEW_MODE", mode }), []);

  const downloadClip = useCallback(async () => {
    if (!state.selection) return;
    dispatch({ type: "EXTRACTION_START" });
    try {
      const file = await sourceFile();
      if (!file) throw new Error("The video has not loaded.");
      const { url, filename } = await videoService.extractClip({
        file,
        start: state.selection.inPoint,
        end: state.selection.outPoint,
        onProgress: (progress) => dispatch({ type: "EXTRACTION_PROGRESS", progress }),
      });
      dispatch({ type: "EXTRACTION_SUCCESS", url, filename });
      triggerBrowserDownload(url, filename);
    } catch (error) {
      dispatch({ type: "EXTRACTION_ERROR", error: error.message || "Could not extract the clip." });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sourceFile, state.selection]);

  const uploadReplacement = useCallback(
    async (file) => {
      if (!state.selection) return;
      dispatch({ type: "REPLACEMENT_START" });
      try {
        const metadata = await videoService.probeMetadata(file);
        const entry = {
          id: `patch-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          start: state.selection.inPoint,
          end: state.selection.outPoint,
          replacementUrl: URL.createObjectURL(file),
          replacementName: file.name,
          replacementDuration: metadata.duration,
          createdAt: Date.now(),
        };
        dispatch({ type: "APPLY_REPLACEMENT", entry });
        dispatch({ type: "SET_VIEW_MODE", mode: "patched" });
      } catch (error) {
        dispatch({ type: "REPLACEMENT_ERROR", error: error.message || "Could not read the uploaded clip." });
      }
    },
    [state.selection]
  );

  // Edit the selected section with Kling O3 Pro (post-production /section-edits): the selection is cut
  // here, sent with the instruction and any reference images (@Image1..), and the edited section
  // comes back patched over the same in/out points. Kling takes 3 to 15 seconds.
  const generateAiEdit = useCallback(
    async ({ prompt, referenceImages = [], keepAudio = true, projectId } = {}) => {
      if (!state.selection) return;
      const { inPoint, outPoint } = state.selection;
      dispatch({ type: "AI_EDIT_START" });
      try {
        dispatch({ type: "AI_EDIT_PROGRESS", progress: 0.05, statusLabel: "Cutting the selection…" });
        const file = await sourceFile();
        if (!file) throw new Error("The video has not loaded.");
        const { blob, filename } = await videoService.extractClip({ file, start: inPoint, end: outPoint });
        const section = new File([blob], filename, { type: "video/mp4" });

        dispatch({ type: "AI_EDIT_PROGRESS", progress: 0.15, statusLabel: "Sending to Kling…" });
        const started = await triggerSectionEdit({
          file: section, referenceImages, prompt, keepAudio, projectId,
          startSeconds: inPoint, endSeconds: outPoint,
        }).unwrap();
        if (!started?.editId) throw new Error("The edit was not accepted.");

        let edit = started;
        const startedAt = Date.now();
        while (edit.status !== "COMPLETED") {
          if (edit.status === "FAILED") throw new Error(edit.error || "Kling could not make this edit.");
          // Kling has no progress figure: show time passing against its usual few minutes.
          const elapsed = (Date.now() - startedAt) / 1000;
          dispatch({
            type: "AI_EDIT_PROGRESS",
            progress: 0.2 + Math.min(0.7, elapsed / 400),
            statusLabel: edit.status === "QUEUED" ? "Waiting its turn…" : "Kling is editing…",
          });
          // eslint-disable-next-line no-await-in-loop
          await sleep(JOB_POLL_INTERVAL_MS * 2);
          // eslint-disable-next-line no-await-in-loop
          edit = await triggerGetSectionEdit(started.editId).unwrap();
        }
        if (!edit.videoUrl) throw new Error("The edit finished but no video came back.");

        dispatch({ type: "AI_EDIT_PROGRESS", progress: 0.95, statusLabel: "Patching it in…" });
        const metadata = await videoService.probeMetadata(edit.videoUrl);
        dispatch({
          type: "APPLY_REPLACEMENT",
          entry: {
            id: `patch-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            start: inPoint,
            end: outPoint,
            replacementUrl: edit.videoUrl,
            replacementName: "Kling O3 Pro edit",
            replacementDuration: metadata.duration,
            createdAt: Date.now(),
          },
        });
        dispatch({ type: "SET_VIEW_MODE", mode: "patched" });
        dispatch({ type: "AI_EDIT_SUCCESS" });
      } catch (error) {
        dispatch({ type: "AI_EDIT_ERROR", error: error?.data?.error || error?.message || "AI edit failed." });
      }
    },
    [sourceFile, state.selection, triggerSectionEdit, triggerGetSectionEdit]
  );

  // Dub / change-language of the WHOLE current video: uploads it with a target language,
  // the backend re-voices the dialogue (clone -> synth -> lip-sync the speaking parts) and
  // re-muxes, then the dubbed result is loaded back in as a fresh source on the timeline.
  const dubVideo = useCallback(
    async (targetLanguage) => {
      if (!targetLanguage || state.dub.status === "processing") return;
      dispatch({ type: "DUB_START", targetLanguage });
      try {
        dispatch({ type: "DUB_PROGRESS", progress: 0.1, statusLabel: "Uploading video…" });
        const file = await sourceFile();
        if (!file) throw new Error("The video has not loaded.");
        const job = await triggerCreateDubbingJob({ file, targetLanguage }).unwrap();
        const jobId = job?.jobId || job?.id;
        if (!jobId) throw new Error("Backend did not return a job id.");

        let finishedJob = null;
        // eslint-disable-next-line no-constant-condition
        while (true) {
          // eslint-disable-next-line no-await-in-loop
          const polled = await triggerGetDubbingJob(jobId).unwrap();
          const status = polled?.status;
          if (isFailedJobStatus(status)) {
            throw new Error(jobErrorMessage(polled) || polled?.lastError || "The dubbing job failed.");
          }
          if (isCompletedJobStatus(status)) {
            finishedJob = polled;
            break;
          }
          // No numeric progress from this pipeline; show the coarse stage it reports.
          const label = status === "PROCESSING" ? "Transcribing, translating & re-voicing…" : "Queued…";
          dispatch({ type: "DUB_PROGRESS", progress: 0.4, statusLabel: label });
          // eslint-disable-next-line no-await-in-loop
          await sleep(JOB_POLL_INTERVAL_MS);
        }

        const resultUrl = finishedJob?.videoUrl;
        if (!resultUrl) throw new Error("Dubbing finished but no result video was returned.");
        dispatch({ type: "DUB_PROGRESS", progress: 0.9, statusLabel: "Loading dubbed video…" });
        dispatch({ type: "DUB_SUCCESS" });
        // Replaces the whole source with the dubbed cut (resets editor state, incl. dub).
        await loadSourceFromUrl(resultUrl, `dubbed-${targetLanguage}.mp4`);
      } catch (error) {
        dispatch({ type: "DUB_ERROR", error: error.message || "Dubbing failed." });
      }
    },
    [sourceFile, state.dub.status, triggerCreateDubbingJob, triggerGetDubbingJob, loadSourceFromUrl]
  );

  // Upscale the WHOLE current video through a chosen model. Unlike dub/AI-edit, post-production's
  // /v1/post-production/upscale blocks until the result is ready -- no job to poll. Only available
  // when the current source has a known hosted URL (loaded via ProjectPickerPanel or a prior
  // dub/upscale result) -- fal.ai needs a URL it can fetch, not a local blob: preview URL.
  const upscaleVideo = useCallback(
    async (modelId) => {
      if (!state.sourceHostedUrl || state.upscale.status === "processing") return;
      dispatch({ type: "UPSCALE_START", model: modelId });
      try {
        const result = await triggerGenerateUpscale({
          sourceVideoUrl: state.sourceHostedUrl,
          model: modelId,
          durationSeconds: state.duration,
        }).unwrap();
        const resultUrl = result?.videoUrl;
        if (!resultUrl) throw new Error("Upscale finished but no result video was returned.");
        dispatch({ type: "UPSCALE_SUCCESS" });
        // Replaces the whole source with the upscaled result (resets editor state, incl. upscale).
        await loadSourceFromUrl(resultUrl, `upscaled-${state.sourceName || "video.mp4"}`);
      } catch (error) {
        dispatch({ type: "UPSCALE_ERROR", error: error.message || "Upscale failed." });
      }
    },
    [state.sourceHostedUrl, state.sourceName, state.duration, state.upscale.status, triggerGenerateUpscale, loadSourceFromUrl]
  );

  // Cut/delete the current selection: drops [inPoint,outPoint] and closes the gap. Recorded as
  // a delete EDL entry so it previews/exports/undoes like any other edit (no re-encode yet).
  const deleteSelection = useCallback(() => {
    if (!state.selection) return;
    const entry = {
      id: `cut-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      start: state.selection.inPoint,
      end: state.selection.outPoint,
      kind: "delete",
      replacementName: "Deleted section",
      createdAt: Date.now(),
    };
    dispatch({ type: "APPLY_REPLACEMENT", entry });
    dispatch({ type: "SET_VIEW_MODE", mode: "patched" });
  }, [state.selection]);

  const removePatch = useCallback((id) => dispatch({ type: "REMOVE_PATCH", id }), []);
  const undo = useCallback(() => dispatch({ type: "UNDO" }), []);
  const redo = useCallback(() => dispatch({ type: "REDO" }), []);

  const exportFinal = useCallback(async () => {
    if (state.status !== "ready") return;
    const { segments } = computeSegments(state.duration, state.history.present);
    dispatch({ type: "EXPORT_START" });
    try {
      const file = await sourceFile();
      if (!file) throw new Error("The video has not loaded.");
      const { url, filename } = await videoService.exportVideo({
        file,
        duration: state.duration,
        segments,
        onProgress: (progress) => dispatch({ type: "EXPORT_PROGRESS", progress }),
      });
      dispatch({ type: "EXPORT_SUCCESS", url, filename });
      triggerBrowserDownload(url, filename);
    } catch (error) {
      dispatch({ type: "EXPORT_ERROR", error: error.message || "Export failed." });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sourceFile, state.status, state.duration, state.history.present]);

  const reset = useCallback(() => dispatch({ type: "RESET" }), []);

  const edl = state.history.present;
  const { segments, totalDuration: patchedDuration } = useMemo(
    () => computeSegments(state.duration, edl),
    [state.duration, edl]
  );

  const value = useMemo(
    () => ({
      state: { ...state, edl, segments, patchedDuration },
      canUndo: canUndo(state.history),
      canRedo: canRedo(state.history),
      actions: {
        loadSource,
        loadSourceFromUrl,
        setSelection,
        setCurrentTime,
        setPlaying,
        toggleLoop,
        setViewMode,
        downloadClip,
        uploadReplacement,
        generateAiEdit,
        dubVideo,
        upscaleVideo,
        deleteSelection,
        removePatch,
        undo,
        redo,
        exportFinal,
        reset,
      },
    }),
    [
      state,
      edl,
      segments,
      patchedDuration,
      loadSource,
      loadSourceFromUrl,
      setSelection,
      setCurrentTime,
      setPlaying,
      toggleLoop,
      setViewMode,
      downloadClip,
      uploadReplacement,
      generateAiEdit,
      dubVideo,
      upscaleVideo,
      deleteSelection,
      removePatch,
      undo,
      redo,
      exportFinal,
      reset,
    ]
  );

  return <PatchEditorContext.Provider value={value}>{children}</PatchEditorContext.Provider>;
}

export function usePatchEditor() {
  const ctx = useContext(PatchEditorContext);
  if (!ctx) throw new Error("usePatchEditor must be used within a PatchEditorProvider");
  return ctx;
}
