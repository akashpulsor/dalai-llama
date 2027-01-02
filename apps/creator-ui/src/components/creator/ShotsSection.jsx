// @ts-nocheck
import ProCta from "../common/ProCta.jsx";
import useCreatorVideoEntitlements from "../../hooks/useCreatorVideoEntitlements.js";
import React, { useEffect, useMemo, useState } from "react";
import { useDispatch } from "react-redux";
import { AlertTriangle, Check, CheckCircle2, ChevronDown, ChevronUp, Film, FileDown, ImageIcon, Loader2, MessageSquareQuote, Mic, Pencil, Plus, RefreshCw, Save, Sparkles, Trash2, Upload, Video, X } from "lucide-react";
import { showFlash } from "@dalaillama/shared-store";
import {
  useCreatePreProductionShotMutation,
  useExportShotsPdfMutation,
  useGeneratePreProductionShotListMutation,
  useDeletePreProductionShotMutation,
  useGetAnimatedPreviewHtmlMutation,
  useGetLatestPreProductionShotListJobQuery,
  useGetPreProductionShotListJobQuery,
  useGetScreenplayQuery,
  useListClipVersionsQuery,
  useListSoundLayersQuery,
  useListPreProductionShotsQuery,
  useUploadClientFootageMutation,
  useListShotAssetCompletionQuery,
  useListShotPlanIssuesQuery,
  useReanalyzePreProductionShotImagesForProjectMutation,
  useUpdatePreProductionShotMutation,
} from "../../api/creatorEndpoints.js";
import ShotImagesPanel from "./ShotImagesPanel.jsx";
import VoiceTimeline, { SpeechChip } from "./VoiceTimeline.jsx";
import SoundLayersPanel from "./SoundLayersPanel.jsx";
import { buildVoiceTimeline, formatTime } from "../../utils/voiceTimeline.js";
import ShotReferenceImagesPanel from "./ShotReferenceImagesPanel.jsx";
import ShotReorderControl from "./ShotReorderControl.jsx";
import ShotProductReferencePanel from "./ShotProductReferencePanel.jsx";
import LightingCameraPlanPanel from "./LightingCameraPlanPanel.jsx";
import ShotAssetBatchPanel from "./ShotAssetBatchPanel.jsx";

/** Turns the raw LLM-side error string on a FAILED shot_list_job into something a creator can
 * act on. The Reactor timeout message ("Did not observe any item or terminal signal within
 * 90000ms in 'flatMap' (and no fallback has been configured)") is the specific one Pragya hit --
 * V103 raised the model's timeout to 300s so it should not recur, but if it does the creator sees
 * a readable line instead of framework noise. Every other case falls through to the raw message,
 * so nothing gets swallowed: unknown errors are still shown verbatim. */
function friendlyShotListError(raw) {
  if (!raw) return "Shot list generation failed.";
  if (raw.includes("Did not observe any item") || /within\s+\d+ms/.test(raw)) {
    return "The model took too long to write the shot list. Please try again — the timeout has been raised, so a retry should succeed.";
  }
  if (raw.startsWith("Gemini call failed status=")) {
    return "Google Gemini returned an error. Please try again in a moment; if it keeps failing, check the API key or quota.";
  }
  if (raw.startsWith("Post-response persistence failed:")) {
    return "The shot list was generated but could not be saved. Please try again.";
  }
  return raw;
}

/** Shots, the stage after Cast: one shot list per project (destructive regenerate, no versioning
 * yet -- same as Script), each shot expandable into its 4 image kinds plus an optional per-shot
 * product/subject reference. */
/** Renders only the fields that actually have a value -- most shots won't have all ~26 of these
 * filled in, and an empty group (or a group full of blank rows) is worse than no group at all. */
function FieldGroup({ title, fields }) {
  const visible = fields.filter(([, value]) => value !== null && value !== undefined && value !== "");
  if (!visible.length) return null;
  return (
    <div className="rounded-md border border-white/10 bg-white/[0.02] p-2.5">
      <p className="mb-1.5 text-[9px] font-extrabold uppercase tracking-wide text-purple-300">{title}</p>
      <div className="grid gap-1.5 sm:grid-cols-2">
        {visible.map(([label, value]) => (
          <p key={label} className="text-[11px] font-medium leading-4 text-slate-400">
            {label}: <span className="text-slate-200">{String(value)}</span>
          </p>
        ))}
      </div>
    </div>
  );
}

const SHOT_SIZE_OPTIONS = [
  { value: "", label: "—" },
  { value: "EWS", label: "EWS (extreme wide)" },
  { value: "VWS", label: "VWS (very wide)" },
  { value: "WS", label: "WS (wide)" },
  { value: "MWS", label: "MWS (medium-wide)" },
  { value: "MS", label: "MS (medium)" },
  { value: "MCU", label: "MCU (medium close-up)" },
  { value: "CU", label: "CU (close-up)" },
  { value: "ECU", label: "ECU (extreme close-up)" },
  { value: "INSERT", label: "INSERT" },
  { value: "OTS", label: "OTS (over-the-shoulder)" },
];
const MOOD_OPTIONS = [
  { value: "", label: "—" },
  { value: "HIGH_KEY", label: "High key (bright, even)" },
  { value: "LOW_KEY", label: "Low key (dark, contrasty)" },
  { value: "CHIAROSCURO", label: "Chiaroscuro (deep shadows)" },
  { value: "SOFT", label: "Soft (diffused)" },
];
const TIME_OF_DAY_OPTIONS = [
  { value: "", label: "—" },
  { value: "DAWN", label: "Dawn" },
  { value: "GOLDEN_HOUR", label: "Golden hour" },
  { value: "MIDDAY", label: "Midday" },
  { value: "BLUE_HOUR", label: "Blue hour" },
  { value: "MAGIC_HOUR", label: "Magic hour" },
  { value: "NIGHT", label: "Night" },
];

/** Upload of the client's actual footage for a tagged shot. It becomes the shot's clip in the film
 * straight away (post-production's client-footage cut); the status line reads the shot's current
 * cut, so it says plainly whether the film has the footage yet. */
function ClientFootageUpload({ shot, projectId }) {
  const dispatch = useDispatch();
  const fileRef = React.useRef(null);
  const { data: cuts = [] } = useListClipVersionsQuery({ projectId, shotId: shot.id }, { skip: !projectId });
  const [upload, { isLoading: uploading }] = useUploadClientFootageMutation();
  const current = cuts.find((cut) => cut.status === "ACTIVE" && cut.origin === "CLIENT_FOOTAGE");

  const handleFile = async (file) => {
    if (!file) return;
    try {
      await upload({ projectId, shotId: shot.id, shotRef: shot.shotRef, file }).unwrap();
      dispatch(showFlash({ message: "Client footage added -- the film will use it for this shot", type: "success" }));
    } catch (error) {
      dispatch(showFlash({ message: error?.data?.message || "Could not use that file", type: "error" }));
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  return (
    <div className="mt-2 flex flex-wrap items-center gap-2">
      <input ref={fileRef} type="file" accept="video/*" className="hidden" onChange={(e) => handleFile(e.target.files?.[0])} />
      <button type="button" disabled={uploading} onClick={() => fileRef.current?.click()}
        className="flex items-center gap-1 rounded-md border border-amber-400/40 bg-amber-500/15 px-2.5 py-1 text-[10px] font-bold text-amber-100 disabled:opacity-50">
        {uploading ? <Loader2 size={11} className="animate-spin" /> : <Upload size={11} />}
        {uploading ? "Uploading…" : current ? "Replace client footage" : "Upload client footage"}
      </button>
      {current ? (
        <span className="flex items-center gap-1 text-[10px] font-semibold text-emerald-300">
          <CheckCircle2 size={11} /> Footage in the film
          {current.durationSeconds ? ` · ${Number(current.durationSeconds).toFixed(1)}s` : ""}
          {current.width && current.height ? ` · ${current.width}×${current.height}` : ""}
          {current.videoUrl && (
            <a href={current.videoUrl} target="_blank" rel="noreferrer" className="ml-1 text-amber-200 underline">watch</a>
          )}
        </span>
      ) : (
        <span className="text-[10px] font-semibold text-amber-300">Waiting for the client's footage</span>
      )}
    </div>
  );
}

/** One-click tag for a shot the client supplies themselves. The note says what footage is needed
 * and is what the client sees on the review page next to "Your own footage goes here". */
function ClientFootageControl({ shot, onSave, saving, projectId }) {
  const [note, setNote] = useState(shot.clientFootageNote || "");
  React.useEffect(() => { setNote(shot.clientFootageNote || ""); }, [shot.clientFootageNote]);
  const noteDirty = (note || "") !== (shot.clientFootageNote || "");

  return (
    <div className={`rounded-md border p-2.5 ${shot.clientFootage ? "border-amber-400/30 bg-amber-500/[0.06]" : "border-white/10 bg-white/[0.02]"}`}>
      <label className="flex cursor-pointer items-center gap-2 text-[11px] font-bold text-slate-200">
        <input type="checkbox" checked={Boolean(shot.clientFootage)} disabled={saving}
          onChange={(e) => onSave({ clientFootage: e.target.checked }).catch(() => {})} />
        <Video size={12} className={shot.clientFootage ? "text-amber-300" : "text-slate-500"} />
        Client footage — the client supplies this shot
      </label>
      {shot.clientFootage && (
        <div className="mt-2 flex gap-2">
          <input value={note} onChange={(e) => setNote(e.target.value)}
            placeholder="What footage is needed, e.g. real travellers speaking to camera about their stay"
            className="creator-input flex-1 px-2.5 py-1.5 text-[11px]" />
          <button type="button" disabled={!noteDirty || saving} onClick={() => onSave({ clientFootageNote: note }).catch(() => {})}
            className="rounded-md border border-amber-400/40 bg-amber-500/15 px-2.5 py-1 text-[10px] font-bold text-amber-100 disabled:opacity-50">
            Save note
          </button>
        </div>
      )}
      {shot.clientFootage && <ClientFootageUpload shot={shot} projectId={projectId} />}
    </div>
  );
}

/** Hand-edit a shot's plan -- same click-pencil-to-edit pattern as the Lighting/Camera plan
 * panels below (LightingCameraPlanPanel): a compact read summary by default, and clicking the
 * pencil swaps it for the editable form with Cancel/Save inline at the bottom -- no permanent
 * header/save bar sitting open all the time. Every field is PATCH-optional server-side, so an
 * untouched field is sent as undefined and left alone. Deep cinematography (cine_*) still lives
 * in the Lighting/Camera plan editors below; this covers the practical shot-plan surface a
 * creator reaches for when the AI-generated draft got something wrong. */
function EditShotFields({ shot, onSave, saving }) {
  const initial = React.useMemo(() => ({
    scriptLine: shot.scriptLine || "",
    durationSeconds: shot.durationSeconds ?? "",
    action: shot.action || "",
    voiceOver: shot.voiceOver || "",
    emotion: shot.emotion || "",
    textOverlay: shot.textOverlay || "",
    soundDesign: shot.soundDesign || "",
    editingNotes: shot.editingNotes || "",
    location: shot.location || "",
    timeOfDay: shot.timeOfDay || "",
    lightingMood: shot.lightingMood || "",
    cameraShotSize: shot.cameraShotSize || "",
    cameraAngle: shot.cameraAngle || "",
    cameraMovement: shot.cameraMovement || "",
    cameraNote: shot.cameraNote || "",
  }), [shot]);
  const { entitlements } = useCreatorVideoEntitlements();
  const [draft, setDraft] = useState(initial);
  const [editing, setEditing] = useState(false);
  React.useEffect(() => { setDraft(initial); }, [initial]);

  const dirty = Object.keys(initial).some((key) => String(draft[key] ?? "") !== String(initial[key] ?? ""));
  const set = (patch) => setDraft((d) => ({ ...d, ...patch }));

  const startEdit = () => {
    setDraft(initial);
    setEditing(true);
  };

  const cancel = () => {
    setDraft(initial);
    setEditing(false);
  };

  const submit = async () => {
    const payload = {};
    Object.keys(initial).forEach((key) => {
      if (String(draft[key] ?? "") !== String(initial[key] ?? "")) {
        if (key === "durationSeconds") {
          payload[key] = draft[key] === "" ? undefined : Number(draft[key]);
        } else {
          // Send the literal string, including "" -- the server's PATCH only applies non-null
          // fields, and "" is how a free-text field like text overlay gets cleared on purpose.
          payload[key] = draft[key];
        }
      }
    });
    try {
      await onSave(payload);
      setEditing(false);
    } catch (_) {
      // Keep the form open with the unsaved draft so a failed save doesn't lose the edit.
    }
  };

  const label = "mb-1 block text-[9px] font-bold uppercase tracking-wide text-slate-500";
  const field = "creator-input w-full text-[11px] font-medium";

  const summaryRows = [
    ["Script line", shot.scriptLine],
    ["Duration", shot.durationSeconds ? `${shot.durationSeconds}s` : null],
    ["Shot size", shot.cameraShotSize],
    ["Action", shot.action],
    ["Voice-over", shot.voiceOver],
    ["Emotion / delivery", shot.emotion],
    ["Text overlay", shot.textOverlay],
    ["Location", shot.location],
    ["Time of day", shot.timeOfDay],
    ["Lighting mood", shot.lightingMood],
    ["Camera angle", shot.cameraAngle],
    ["Camera movement", shot.cameraMovement],
    ["Camera note", shot.cameraNote],
    ["Sound design", shot.soundDesign],
    ["Editing notes", shot.editingNotes],
  ].filter(([, value]) => value !== null && value !== undefined && value !== "");

  return (
    <div className="rounded-md border border-purple-400/20 bg-purple-500/[0.04] p-3">
      <div className="mb-2 flex items-center justify-between">
        <p className="text-[9px] font-extrabold uppercase tracking-wide text-purple-300">Shot plan</p>
        {!editing && (
          <ProCta
            unlocked={entitlements.editsEnabled}
            feature="Editing the shot plan"
            onClick={startEdit}
            className="flex items-center rounded border border-white/10 p-1 text-slate-400 hover:border-purple-400/30 hover:text-slate-200"
          >
            <Pencil size={10} />
          </ProCta>
        )}
      </div>

      {editing ? (
        <div className="space-y-1.5">
          <div>
            <label className={label}>Script line</label>
            <textarea rows={2} value={draft.scriptLine} onChange={(e) => set({ scriptLine: e.target.value })}
                      placeholder="What's said or shown in this shot" className={`${field} resize-y`} />
          </div>

          <div className="grid gap-2 sm:grid-cols-4">
            <div>
              <label className={label}>Duration (s)</label>
              <input type="number" min={1} value={draft.durationSeconds}
                     onChange={(e) => set({ durationSeconds: e.target.value })} className={field} />
            </div>
            <div>
              <label className={label}>Shot size</label>
              <select value={draft.cameraShotSize} onChange={(e) => set({ cameraShotSize: e.target.value })} className={field}>
                {SHOT_SIZE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>
            <div>
              <label className={label}>Lighting mood</label>
              <select value={draft.lightingMood} onChange={(e) => set({ lightingMood: e.target.value })} className={field}>
                {MOOD_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>
            <div>
              <label className={label}>Time of day</label>
              <select value={draft.timeOfDay} onChange={(e) => set({ timeOfDay: e.target.value })} className={field}>
                {TIME_OF_DAY_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <div>
              <label className={label}>Action (what happens on screen)</label>
              <textarea rows={2} value={draft.action} onChange={(e) => set({ action: e.target.value })} className={`${field} resize-y`} />
            </div>
            <div>
              <label className={label}>Voice-over (what's spoken)</label>
              <textarea rows={2} value={draft.voiceOver} onChange={(e) => set({ voiceOver: e.target.value })} className={`${field} resize-y`} />
            </div>
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <div>
              <label className={label}>Location</label>
              <input value={draft.location} onChange={(e) => set({ location: e.target.value })} className={field} />
            </div>
            <div>
              <label className={label}>Emotion / delivery</label>
              <input value={draft.emotion} onChange={(e) => set({ emotion: e.target.value })}
                     placeholder="e.g. warm, confident, playful" className={field} />
            </div>
          </div>

          <div className="grid gap-2 sm:grid-cols-3">
            <div>
              <label className={label}>Camera angle</label>
              <input value={draft.cameraAngle} onChange={(e) => set({ cameraAngle: e.target.value })}
                     placeholder="eye-level, low, high…" className={field} />
            </div>
            <div>
              <label className={label}>Camera movement</label>
              <input value={draft.cameraMovement} onChange={(e) => set({ cameraMovement: e.target.value })}
                     placeholder="static, dolly-in, whip pan…" className={field} />
            </div>
            <div>
              <label className={label}>Camera note</label>
              <input value={draft.cameraNote} onChange={(e) => set({ cameraNote: e.target.value })} className={field} />
            </div>
          </div>

          <div className="grid gap-2 sm:grid-cols-3">
            <div>
              <label className={label}>On-screen text</label>
              <textarea rows={2} value={draft.textOverlay} onChange={(e) => set({ textOverlay: e.target.value })} className={`${field} resize-y`} />
            </div>
            <div>
              <label className={label}>Sound design</label>
              <textarea rows={2} value={draft.soundDesign} onChange={(e) => set({ soundDesign: e.target.value })} className={`${field} resize-y`} />
            </div>
            <div>
              <label className={label}>Editing notes</label>
              <textarea rows={2} value={draft.editingNotes} onChange={(e) => set({ editingNotes: e.target.value })} className={`${field} resize-y`} />
            </div>
          </div>

          <div className="flex gap-1.5 pt-0.5">
            <button type="button" onClick={cancel} className="flex items-center gap-1 rounded border border-white/10 px-2 py-1 text-[10px] font-bold text-slate-300">
              <X size={10} /> Cancel
            </button>
            <button type="button" disabled={!dirty || saving} onClick={submit} className="creator-primary flex flex-1 items-center justify-center gap-1 py-1 text-[10px] font-bold text-white disabled:opacity-60">
              {saving ? <Loader2 size={10} className="animate-spin" /> : <Save size={10} />}
              Save
            </button>
          </div>
        </div>
      ) : summaryRows.length ? (
        <div className="grid gap-1 sm:grid-cols-2">
          {summaryRows.map(([rowLabel, value]) => (
            <p key={rowLabel} className="text-[11px] font-medium leading-4 text-slate-400">
              {rowLabel}: <span className="text-slate-200">{String(value)}</span>
            </p>
          ))}
        </div>
      ) : (
        <p className="text-[11px] font-medium text-slate-500">No shot plan details yet — click the pencil to add some.</p>
      )}
    </div>
  );
}

export default function ShotsSection({ projectId }) {
  const dispatch = useDispatch();
  const [openShotId, setOpenShotId] = useState(null);
  const openShotFromTimeline = (shotId) => {
    setOpenShotId(shotId);
    requestAnimationFrame(() => document.getElementById(`shot-row-${shotId}`)?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  const [showIssues, setShowIssues] = useState(false);
  const { data: shots = [], isLoading, refetch: refetchShots } = useListPreProductionShotsQuery(projectId, { skip: !projectId });
  const { data: screenplay } = useGetScreenplayQuery(projectId, { skip: !projectId });
  const { data: soundLayers = [] } = useListSoundLayersQuery(projectId, { skip: !projectId });
  // The spoken track, read off the shots: sections by screenplay scene, timed by shot durations.
  const voiceTimeline = useMemo(() => buildVoiceTimeline(shots, screenplay?.scenes || []), [shots, screenplay]);
  const spokenLineByShot = useMemo(() => new Map(
    voiceTimeline.sections.flatMap((section) => section.lines).map((line) => [line.shotId, line])
  ), [voiceTimeline]);
  const { data: issues = [] } = useListShotPlanIssuesQuery(projectId, { skip: !projectId });
  const { data: completion = [] } = useListShotAssetCompletionQuery(projectId, { skip: !projectId });
  const [reanalyzeMissing] = useReanalyzePreProductionShotImagesForProjectMutation();
  // One-shot per project mount: proactively backfill on_screen_text on every legacy image at once,
  // so a creator visiting a project locked before the on_screen_text feature shipped doesn't have
  // to open each tile individually to unlock its Download button. Server-side skips any image
  // whose field is already set, so re-runs are cheap; the sessionStorage guard prevents this
  // from re-firing on every tab back-and-forth in the same browser session.
  useEffect(() => {
    if (!projectId) return;
    const guardKey = `reanalyze-missing-fired-${projectId}`;
    if (typeof window !== "undefined") {
      try {
        if (sessionStorage.getItem(guardKey)) return;
        sessionStorage.setItem(guardKey, "1");
      } catch (_) { /* ignore private-mode / disabled storage */ }
    }
    reanalyzeMissing(projectId).unwrap().catch(() => {});
  }, [projectId, reanalyzeMissing]);
  const completeShotIds = new Set(completion.filter((c) => c.complete).map((c) => c.shotId));
  // Shots whose final image exists (generated or uploaded) -- the production frame, or the
  // motion graphic on a motion-graphic shot. The ones not to revisit.
  const framedShotIds = new Set(completion.filter((c) => c.hasFinalFrame).map((c) => c.shotId));
  const [generateList, { isLoading: submitting }] = useGeneratePreProductionShotListMutation();
  // Opt-in cache bypass. The backend idempotency key covers the screenplay + script but not the
  // prompt-template version, so after a template change the same inputs replay the old answer.
  // Ticking this appends a nonce server-side and forces a real (billed) LLM call.
  const [forceRegenerate, setForceRegenerate] = useState(false);
  // Generate all makes only the two plans and the production frame per shot when ticked (the
  // frame the video starts from); sketches and diagrams stay on demand per shot.
  const [productionFramesOnly, setProductionFramesOnly] = useState(false);
  const [deleteShot, { isLoading: deletingShot }] = useDeletePreProductionShotMutation();

  // Destructive and not undoable -- the shot's images, uploaded tagged assets, dialogue beats and
  // plans cascade with it -- so this confirms first. Server renumbers the rest.
  const handleDeleteShot = async (shot) => {
    const ok = window.confirm(
      `Delete shot ${shot.shotNumber}? Its images, uploaded assets and dialogue beats go with it. This cannot be undone.`
    );
    if (!ok) return;
    try {
      await deleteShot({ shotId: shot.id, projectId }).unwrap();
      dispatch(showFlash({ message: `Shot ${shot.shotNumber} deleted`, type: "success" }));
    } catch (error) {
      dispatch(showFlash({ message: error?.data?.message || "Could not delete the shot", type: "error" }));
    }
  };

  // Async job pattern: submitting only kicks off the LLM call on llm-gateway's Kafka worker;
  // we poll this until it reaches SUCCEEDED (then refetch the shot list itself, which is what
  // the user actually cares about) or FAILED (show the error). Polling is skipped once we have
  // no active job id or the job is already terminal, so no polling happens at rest.
  const [activeJobId, setActiveJobId] = useState(null);
  const { data: shotListJob } = useGetPreProductionShotListJobQuery(
    { projectId, jobId: activeJobId },
    { skip: !projectId || !activeJobId, pollingInterval: 3000 },
  );
  // On mount / after a submit: the latest terminal-or-pending job for this project. Persists past
  // reload so a FAILED run's banner + retry come back, instead of the empty-shot-list panel
  // hiding that a generation was already attempted (Pragya's project sat empty for exactly this
  // reason -- her job was FAILED but the section rendered as if nothing had ever been submitted).
  const { data: latestShotListJob, refetch: refetchLatestJob } =
    useGetLatestPreProductionShotListJobQuery(projectId, { skip: !projectId });
  const generating = submitting || (!!activeJobId && shotListJob?.status === "PENDING")
    || (!activeJobId && latestShotListJob?.status === "PENDING");

  useEffect(() => {
    if (!shotListJob) return;
    if (shotListJob.status === "SUCCEEDED") {
      refetchShots();
      refetchLatestJob();
      dispatch(showFlash({ message: "Shot list ready", type: "success" }));
      setActiveJobId(null);
    } else if (shotListJob.status === "FAILED") {
      refetchLatestJob();
      dispatch(showFlash({
        message: friendlyShotListError(shotListJob.errorMessage), type: "error",
      }));
      setActiveJobId(null);
    }
  }, [shotListJob, dispatch, refetchShots, refetchLatestJob]);
  const [exportPdf, { isLoading: exporting }] = useExportShotsPdfMutation();
  const [getAnimatedPreview, { isLoading: loadingPreview }] = useGetAnimatedPreviewHtmlMutation();
  const [createShot, { isLoading: creatingShot }] = useCreatePreProductionShotMutation();
  const [updateShot, { isLoading: updatingShot }] = useUpdatePreProductionShotMutation();

  const [addingShot, setAddingShot] = useState(false);
  const [showShotListErrorDetails, setShowShotListErrorDetails] = useState(false);
  const [newScriptLine, setNewScriptLine] = useState("");
  const [newDurationSeconds, setNewDurationSeconds] = useState("4");
  // New shots need an existing screenplay scene to belong to -- default to the same scene the
  // last shot in the list is already in, since "add one more shot" almost always means "one more
  // beat in the scene I'm already looking at", not a brand new scene (creating one of those is a
  // separate, screenplay-level action, not a shot-level one).
  const lastScreenplaySceneId = shots.length ? shots[shots.length - 1].screenplaySceneId : null;

  const handleGenerate = async () => {
    try {
      const job = await generateList({ projectId, force: forceRegenerate }).unwrap();
      setActiveJobId(job.jobId);
      refetchLatestJob();
      dispatch(showFlash({
        message: forceRegenerate
          ? "Forcing a fresh shot list (ignoring cached result)…"
          : shots.length ? "Regenerating shot list…" : "Generating shot list…",
        type: "info",
      }));
    } catch (error) {
      dispatch(showFlash({ message: error?.data?.message || "Could not submit shot list generation", type: "error" }));
    }
  };

  const handleExportPdf = async () => {
    try {
      const result = await exportPdf(projectId).unwrap();
      window.open(result.signedUrl, "_blank");
    } catch (error) {
      dispatch(showFlash({ message: error?.data?.message || "Could not export the PDF", type: "error" }));
    }
  };

  const handleAnimatedPreview = async () => {
    try {
      const html = await getAnimatedPreview(projectId).unwrap();
      const blob = new Blob([html], { type: "text/html" });
      window.open(URL.createObjectURL(blob), "_blank");
    } catch (error) {
      dispatch(showFlash({ message: error?.data?.message || "Could not build the preview", type: "error" }));
    }
  };

  const handleAddShot = async () => {
    if (!lastScreenplaySceneId) return;
    try {
      await createShot({
        projectId,
        screenplaySceneId: lastScreenplaySceneId,
        scriptLine: newScriptLine || undefined,
        durationSeconds: newDurationSeconds === "" ? undefined : Number(newDurationSeconds),
      }).unwrap();
      dispatch(showFlash({ message: "Shot added", type: "success" }));
      setAddingShot(false);
      setNewScriptLine("");
      setNewDurationSeconds("4");
    } catch (error) {
      dispatch(showFlash({ message: error?.data?.message || "Could not add the shot", type: "error" }));
    }
  };

  const handleUpdateShot = async (shotId, patch) => {
    try {
      await updateShot({ projectId, shotId, ...patch }).unwrap();
      dispatch(showFlash({ message: "Shot updated", type: "success" }));
    } catch (error) {
      dispatch(showFlash({ message: error?.data?.message || "Could not update the shot", type: "error" }));
      throw error;
    }
  };

  if (isLoading) return null;

  return (
    <div className="creator-panel mt-6 p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-widest text-purple-300">Shots</p>
          <p className="mt-0.5 text-xs font-medium text-slate-400">
            Regenerating replaces the shot list — there's no version history yet, same as the script.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {shots.length > 0 && (
            <>
              <button
                type="button"
                disabled={loadingPreview}
                onClick={handleAnimatedPreview}
                className="flex items-center gap-1.5 rounded-md border border-white/10 bg-white/5 px-3.5 py-2 text-xs font-bold text-slate-200 hover:border-purple-400/30 disabled:opacity-60"
              >
                {loadingPreview ? <Loader2 size={13} className="animate-spin" /> : <Film size={13} />}
                Animated preview
              </button>
              <button
                type="button"
                disabled={exporting}
                onClick={handleExportPdf}
                className="flex items-center gap-1.5 rounded-md border border-white/10 bg-white/5 px-3.5 py-2 text-xs font-bold text-slate-200 hover:border-purple-400/30 disabled:opacity-60"
              >
                {exporting ? <Loader2 size={13} className="animate-spin" /> : <FileDown size={13} />}
                Export PDF
              </button>
            </>
          )}
          {shots.length > 0 && (
            <button
              type="button"
              onClick={() => setAddingShot((open) => !open)}
              className="flex items-center gap-1.5 rounded-md border border-white/10 bg-white/5 px-3.5 py-2 text-xs font-bold text-slate-200 hover:border-purple-400/30"
            >
              <Plus size={13} />
              Add shot
            </button>
          )}
          {/* Cache bypass. Only meaningful once a list exists -- a first generate has nothing
              cached to skip. See forceRegenerate's declaration for why this is needed. */}
          {shots.length > 0 && (
            <label
              className="flex cursor-pointer items-center gap-1.5 rounded-md border border-amber-400/25 bg-amber-400/[0.06] px-2.5 py-2 text-[11px] font-semibold text-amber-200"
              title="Ignore any cached LLM result for these exact inputs and force a fresh (billed) generation. Use after a prompt-template change."
            >
              <input
                type="checkbox"
                checked={forceRegenerate}
                onChange={(event) => setForceRegenerate(event.target.checked)}
                className="h-3.5 w-3.5 accent-amber-500"
              />
              Force fresh
            </label>
          )}
          <label
            className="flex cursor-pointer items-center gap-1.5 rounded-md border border-purple-400/25 bg-purple-500/[0.06] px-2.5 py-2 text-[11px] font-semibold text-purple-200"
            title="Generate all then makes only the lighting plan, camera plan and production frame for each shot (the frame the video starts from). Storyboard sketches and the lighting and camera diagrams can still be made per shot."
          >
            <input
              type="checkbox"
              checked={productionFramesOnly}
              onChange={(event) => setProductionFramesOnly(event.target.checked)}
              className="h-3.5 w-3.5 accent-purple-500"
            />
            Production frames only
          </label>
          <button
            type="button"
            disabled={generating}
            onClick={handleGenerate}
            className="creator-primary flex items-center gap-2 px-4 py-2 text-xs font-bold text-white disabled:opacity-60"
          >
            {shots.length ? <RefreshCw size={13} /> : <Sparkles size={13} />}
            {generating
              ? "Generating…"
              : shots.length
                ? (forceRegenerate ? "Force regenerate" : "Regenerate shot list")
                : "Generate shot list"}
          </button>
        </div>
      </div>

      {/* Persistent failure banner: shows when the latest shot-list generation ended in FAILED
       * and no shots exist yet. Survives page reload because it comes from the latest-list-job
       * endpoint, not from an in-memory activeJobId. Retry re-submits via the same handleGenerate
       * path -- the backend's resubmitIfTerminal resets the row to PENDING and republishes the
       * Kafka event, so no duplicate row is created. */}
      {shots.length === 0 && latestShotListJob?.status === "FAILED" && !generating && (
        <div className="mb-3 rounded-lg border border-rose-400/25 bg-rose-500/[0.06] p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wide text-rose-300">
                <AlertTriangle size={12} />
                Shot list generation failed
              </p>
              <p className="mt-1.5 text-xs font-medium text-slate-200">
                {friendlyShotListError(latestShotListJob.errorMessage)}
              </p>
              <button
                type="button"
                onClick={() => setShowShotListErrorDetails((v) => !v)}
                className="mt-2 text-[10px] font-bold uppercase tracking-wide text-slate-400 hover:text-slate-200"
              >
                {showShotListErrorDetails ? "Hide details" : "Show details"}
              </button>
              {showShotListErrorDetails && (
                <pre className="mt-1.5 max-h-32 overflow-auto whitespace-pre-wrap rounded border border-white/10 bg-black/30 p-2 text-[10px] font-mono text-slate-400">
                  {latestShotListJob.errorMessage || "(no detail returned by the backend)"}
                </pre>
              )}
            </div>
            <button
              type="button"
              disabled={generating}
              onClick={handleGenerate}
              className="creator-primary flex shrink-0 items-center gap-1.5 px-3 py-1.5 text-[11px] font-black text-white disabled:opacity-60"
            >
              <RefreshCw size={12} />
              Try again
            </button>
          </div>
        </div>
      )}

      {shots.length === 0 && latestShotListJob?.status !== "FAILED" && (
        <p className="rounded-lg border border-dashed border-white/10 py-8 text-center text-xs font-medium text-slate-500">
          No shots yet — generate the shot list from the screenplay above.
        </p>
      )}

      {addingShot && (
        <div className="mb-3 rounded-lg border border-purple-400/25 bg-purple-500/[0.05] p-3">
          <p className="mb-2 text-[11px] font-extrabold uppercase tracking-wide text-purple-300">
            New shot — added to the same scene as the last shot below
          </p>
          <textarea
            value={newScriptLine}
            onChange={(event) => setNewScriptLine(event.target.value)}
            rows={2}
            placeholder="Script line for this shot"
            className="creator-input w-full resize-y text-xs"
          />
          <div className="mt-2 flex items-center gap-2">
            <input
              type="number"
              min={1}
              value={newDurationSeconds}
              onChange={(event) => setNewDurationSeconds(event.target.value)}
              className="creator-input h-8 w-20 text-xs"
            />
            <span className="text-[10px] font-bold text-slate-500">seconds</span>
            <button
              type="button"
              onClick={handleAddShot}
              disabled={creatingShot || !lastScreenplaySceneId}
              className="creator-primary ml-auto flex h-8 items-center gap-1.5 px-3 text-[11px] font-black text-white disabled:opacity-55"
            >
              {creatingShot ? <Loader2 size={12} className="animate-spin" /> : <Plus size={12} />} Add shot
            </button>
          </div>
        </div>
      )}

      <ShotAssetBatchPanel projectId={projectId} shots={shots} productionFramesOnly={productionFramesOnly} />

      {issues.length > 0 && (
        <div className="mb-3 rounded-lg border border-amber-400/20 bg-amber-500/[0.04] p-3">
          <button type="button" onClick={() => setShowIssues((v) => !v)} className="flex w-full items-center justify-between gap-2 text-left">
            <span className="flex items-center gap-1.5 text-[11px] font-extrabold text-amber-300">
              <AlertTriangle size={12} />
              {issues.length} shot plan issue{issues.length > 1 ? "s" : ""} found
            </span>
            {showIssues ? <ChevronUp size={13} className="text-amber-300" /> : <ChevronDown size={13} className="text-amber-300" />}
          </button>
          {showIssues && (
            <div className="mt-2.5 space-y-1.5">
              {issues.map((issue, i) => (
                <p key={i} className="text-[11px] font-medium text-amber-200/90">
                  <span className="font-bold">{issue.shotRef}</span> — {issue.message}
                </p>
              ))}
            </div>
          )}
        </div>
      )}

      <VoiceTimeline timeline={voiceTimeline} soundLayers={soundLayers} onOpenShot={openShotFromTimeline} />

      <div className="space-y-2.5">
        {shots.map((shot) => {
          const isOpen = openShotId === shot.id;
          const spoken = spokenLineByShot.get(shot.id);
          return (
            <div key={shot.id} id={`shot-row-${shot.id}`} className="scroll-mt-4 rounded-lg border border-white/10 bg-white/[0.02]">
              <button
                type="button"
                onClick={() => setOpenShotId(isOpen ? null : shot.id)}
                className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  {shot.cast?.castFaceImageUrl && (
                    <img
                      src={shot.cast.castFaceImageUrl}
                      alt={shot.cast.castDisplayName}
                      className="h-8 w-8 shrink-0 rounded-full border border-white/10 object-cover"
                      title={`${shot.cast.characterName} — ${shot.cast.castDisplayName}`}
                    />
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white">
                      Shot {shot.shotNumber} <span className="ml-1.5 font-medium text-slate-500">{shot.shotType}</span>
                      {framedShotIds.has(shot.id) && (
                        <span className="ml-1.5 inline-flex items-center gap-0.5 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-1.5 py-0.5 align-text-bottom text-[9px] font-bold text-emerald-200"
                          title={shot.shotType === "MOTION_GRAPHIC" ? "Motion graphic ready" : "Production frame ready"}>
                          <ImageIcon size={9} /> Frame <Check size={9} />
                        </span>
                      )}
                      {completeShotIds.has(shot.id) && (
                        <CheckCircle2 size={13} className="ml-1.5 inline-block shrink-0 align-text-bottom text-emerald-400" title="All assets generated" />
                      )}
                      {shot.productShotType && (
                        <span className="ml-1.5 rounded-full border border-purple-400/20 bg-purple-500/10 px-1.5 py-0.5 text-[9px] font-bold text-purple-200">
                          {shot.productShotType}
                        </span>
                      )}
                      {shot.cast?.castDisplayName && (
                        <span className="ml-1.5 rounded-full border border-emerald-400/20 bg-emerald-500/10 px-1.5 py-0.5 text-[9px] font-bold text-emerald-200">
                          {shot.cast.castDisplayName}
                        </span>
                      )}
                      <SpeechChip line={spoken} />
                      {shot.clientFootage && (
                        <span className="ml-1.5 inline-flex items-center gap-0.5 rounded-full border border-amber-400/30 bg-amber-500/10 px-1.5 py-0.5 align-text-bottom text-[9px] font-bold text-amber-200"
                          title={shot.clientFootageNote || "The client supplies this shot"}>
                          <Video size={9} /> Client footage
                        </span>
                      )}
                    </p>
                    {spoken ? (
                      <p className={`mt-0.5 line-clamp-1 text-[11px] font-semibold ${spoken.kind === "DIALOGUE" ? "text-sky-200" : "text-purple-200"}`}>
                        {spoken.kind === "DIALOGUE" ? `“${spoken.text}”` : spoken.text}
                      </p>
                    ) : (
                      <p className="mt-0.5 line-clamp-1 text-[11px] font-medium text-slate-400">{shot.scriptLine || shot.cameraNote}</p>
                    )}
                    {/* Reordering belongs here, on the shot list, because this is where the edit
                        is decided -- and it says what the move would do before it does it. */}
                    <div className="mt-1.5 flex items-center gap-2" onClick={(event) => event.stopPropagation()}>
                      <ShotReorderControl
                        shot={shot}
                        projectId={projectId}
                        totalShots={shots.length}
                      />
                      <button
                        type="button"
                        onClick={() => handleDeleteShot(shot)}
                        disabled={deletingShot}
                        title="Delete this shot"
                        className="flex h-6 w-6 items-center justify-center rounded border border-white/10 text-slate-400 hover:border-red-400/40 hover:text-red-300 disabled:opacity-40"
                      >
                        <Trash2 size={11} />
                      </button>
                    </div>
                  </div>
                </div>
                {isOpen ? <ChevronUp size={15} className="shrink-0 text-slate-400" /> : <ChevronDown size={15} className="shrink-0 text-slate-400" />}
              </button>

              {isOpen && (
                <div className="space-y-3 border-t border-white/10 px-4 py-3.5">
                  {spoken && (
                    <div className={`rounded-md border p-2.5 ${spoken.kind === "DIALOGUE"
                      ? "border-sky-400/25 bg-sky-500/[0.06]" : "border-purple-400/25 bg-purple-500/[0.06]"}`}>
                      <p className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wide text-slate-300">
                        {spoken.kind === "DIALOGUE" ? <MessageSquareQuote size={11} /> : <Mic size={11} />}
                        {spoken.kind === "DIALOGUE" ? `Dialogue${spoken.speaker ? ` · ${spoken.speaker}` : ""}` : "Voice-over"}
                        <span className="font-semibold normal-case tracking-normal text-slate-500">
                          {formatTime(spoken.start)}–{formatTime(spoken.end)} in the film
                        </span>
                      </p>
                      <p className="mt-1 text-xs font-medium leading-relaxed text-slate-100">
                        {spoken.kind === "DIALOGUE" ? `“${spoken.text}”` : spoken.text}
                      </p>
                    </div>
                  )}
                  {shot.cast && (
                    <div className="flex items-center gap-3 rounded-md border border-emerald-400/20 bg-emerald-500/[0.04] p-2.5">
                      {shot.cast.castFaceImageUrl ? (
                        <img src={shot.cast.castFaceImageUrl} alt="" className="h-11 w-11 shrink-0 rounded-full border border-white/10 object-cover" />
                      ) : (
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/5 text-[10px] font-bold text-slate-500">
                          {shot.cast.characterType === "NARRATOR" ? "VO" : "?"}
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-white">
                          {shot.cast.characterName}
                          <span className="ml-1.5 text-[10px] font-medium text-slate-500">
                            {shot.cast.characterType === "NARRATOR" ? "Narrator" : "Character"}
                          </span>
                        </p>
                        <p className="text-[11px] font-medium text-emerald-200">
                          {shot.cast.castDisplayName
                            ? `Cast: ${shot.cast.castDisplayName}${shot.cast.hasVoiceSample ? " · voice cloned" : ""}`
                            : "Not cast yet — assign in the Character tab"}
                        </p>
                      </div>
                    </div>
                  )}
                  <ClientFootageControl
                    shot={shot}
                    projectId={projectId}
                    saving={updatingShot}
                    onSave={(patch) => handleUpdateShot(shot.id, patch)}
                  />
                  <SoundLayersPanel projectId={projectId} shot={shot} />
                  <EditShotFields
                    shot={shot}
                    saving={updatingShot}
                    onSave={(patch) => handleUpdateShot(shot.id, patch)}
                  />
                  <FieldGroup
                    title="Direction"
                    fields={[
                      ["Composition", shot.composition],
                      ["Retention goal", shot.retentionGoal],
                      ["Creator direction", shot.creatorDirection],
                      ["Director's note", shot.directorNote],
                    ]}
                  />
                  <FieldGroup
                    title="Performance"
                    fields={[
                      ["Expression", shot.expression],
                      ["Body language", shot.bodyLanguage],
                    ]}
                  />
                  <FieldGroup
                    title="Camera & lighting"
                    fields={[
                      ["Lens suggestion", shot.lensSuggestion],
                      ["FPS", shot.fps],
                    ]}
                  />
                  <FieldGroup
                    title="Production detail"
                    fields={[
                      ["Coverage", shot.coverageType],
                      ["Screen direction", shot.screenDirection],
                      ["People in frame", shot.peopleInFrame],
                      ["Shoot day", shot.shootDay],
                      ["Shoot block", shot.shootBlock],
                      ["Execution difficulty", shot.executionDifficulty],
                      ["Rookie guide", shot.rookieFriendlyGuide],
                      ["Cinematic execution", shot.cinematicExecution],
                      ["Cultural references", shot.culturalReferences],
                      ["Safe zone notes", shot.safeZoneNotes],
                      ["Mobile focus area", shot.mobileFocusArea],
                      ["Sketch prompt", shot.sketchPrompt],
                    ]}
                  />
                  <ShotImagesPanel shotId={shot.id} shotRef={shot.shotRef} projectId={projectId} aspectRatio={shot.aspectRatio} shotType={shot.shotType}
                    earlierShots={shots.filter((other) => other.shotNumber < shot.shotNumber)} />
                  <ShotReferenceImagesPanel shot={shot} />
                  <LightingCameraPlanPanel shotId={shot.id} />
                  <ShotProductReferencePanel shotId={shot.id} />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
