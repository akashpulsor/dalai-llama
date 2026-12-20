// @ts-nocheck
import React from "react";
import { useDispatch } from "react-redux";
import { AlertTriangle, Bell, Captions, Info, Loader2, MessageSquareText, Music, Sparkles, Trash2, Upload } from "lucide-react";
import { showFlash } from "@dalaillama/shared-store";
import {
  useDeleteSoundLayerMutation,
  useGenerateSoundLayerMutation,
  useGetLatestFilmQuery,
  useListBuiltinVoicesQuery,
  useListSoundLayersQuery,
  useUpdateSoundLayerMutation,
  useUploadSoundLayerMutation,
  useRevoiceSoundLayerMutation,
  useListCastProfilesQuery,
  useListPreProductionShotsQuery,
  useGetClonedVoiceAudioQuery,
  useGetShotBackgroundMusicQuery,
  useGetProjectScoreQuery,
} from "../../api/creatorEndpoints.js";
import { castVoices, existingAudioNotes, captionWords, estimateSpokenSeconds, insertCue, isSoundLayerPending, SPOKEN_CUES, msToSeconds, secondsToMs, shotPlacement, soundFit } from "../../utils/soundLayers.js";
import { EMOTIONS } from "../../utils/captionLooks.js";
import BuiltinVoicePicker from "./BuiltinVoicePicker.jsx";
import CaptionLookPicker from "./CaptionLookPicker.jsx";
import CaptionPlacement from "../../features/filmEditor/CaptionPlacement.jsx";

const KIND = {
  DIALOGUE: { label: "Dialogue", Icon: MessageSquareText, tone: "text-sky-200", placeholder: "The words to say, e.g. Maa, aaj main bahut khush hoon" },
  SOUND_EFFECT: { label: "Sound effect", Icon: Bell, tone: "text-amber-200", placeholder: "e.g. a single temple bell, long ring" },
  MUSIC: { label: "Music", Icon: Music, tone: "text-emerald-200", placeholder: "e.g. soft tanpura drone, no percussion" },
};

/** A shot's sound layers: dialogue lines, music cues and sound effects placed on the film's
 * timeline from this shot. A dialogue line is typed and spoken by a chosen voice with an emotion
 * (or uploaded as your own recording), and can carry its own caption in its own look. Each can be moved, levelled, switched out of the film or deleted; nothing is baked into
 * the shot's clip -- the film render mixes whatever is switched on, where it is placed. */
export default function SoundLayersPanel({ projectId, shot }) {
  const dispatch = useDispatch();
  // Sounds are made on the server's worker queue, one at a time; poll only while one is waiting.
  const [pollMs, setPollMs] = React.useState(0);
  const { data: allLayers = [] } = useListSoundLayersQuery(projectId, { skip: !projectId, pollingInterval: pollMs });
  const anyPending = allLayers.some(isSoundLayerPending);
  React.useEffect(() => { setPollMs(anyPending ? 4000 : 0); }, [anyPending]);
  const layers = allLayers.filter((layer) => layer.shotId === shot.id);
  const [generate, { isLoading: generating }] = useGenerateSoundLayerMutation();
  const [uploadLayer, { isLoading: uploading }] = useUploadSoundLayerMutation();
  const [updateLayer] = useUpdateSoundLayerMutation();
  const [deleteLayer] = useDeleteSoundLayerMutation();
  const { data: builtinVoices = [] } = useListBuiltinVoicesQuery();
  // The cast's own voices come first: a line is usually said by someone in the film.
  const { data: castProfiles = [] } = useListCastProfilesQuery({ projectId }, { skip: !projectId });
  const cast = castVoices(castProfiles);
  const voices = [...cast, ...builtinVoices.filter((voice) => !cast.some((member) => member.providerVoiceId === voice.providerVoiceId))];
  const [revoiceLayer] = useRevoiceSoundLayerMutation();
  const [otherVoice, setOtherVoice] = React.useState(false);
  // What the shot already carries from the video page, so nothing is doubled by accident.
  const { data: shots = [] } = useListPreProductionShotsQuery(projectId, { skip: !projectId });
  const { currentData: dubs = [] } = useGetClonedVoiceAudioQuery(projectId, { skip: !projectId });
  const { currentData: shotMusic } = useGetShotBackgroundMusicQuery(shot.id, { skip: !shot.id });
  const { currentData: score } = useGetProjectScoreQuery(projectId, { skip: !projectId });
  const [kind, setKind] = React.useState("DIALOGUE");
  const [voice, setVoice] = React.useState(null);
  const [emotion, setEmotion] = React.useState("natural");
  const [caption, setCaption] = React.useState({ on: true, style: null, font: null });
  const [prompt, setPrompt] = React.useState("");
  const [startAt, setStartAt] = React.useState("0");
  const [lengthSeconds, setLengthSeconds] = React.useState(shot.durationSeconds || "");
  const fileRef = React.useRef(null);
  const promptRef = React.useRef(null);
  const addCue = (cue) => {
    const input = promptRef.current;
    const next = insertCue(prompt, cue, input?.selectionStart ?? prompt.length);
    setPrompt(next.text);
    requestAnimationFrame(() => { input?.focus(); input?.setSelectionRange(next.cursor, next.cursor); });
  };
  const busy = generating || uploading;
  // Checked against the film before anything is made: the render cuts sound past the film's end.
  const { data: film } = useGetLatestFilmQuery(projectId, { skip: !projectId });
  const placement = shotPlacement(film, shot);
  const draftSeconds = kind === "DIALOGUE" ? estimateSpokenSeconds(prompt) : kind === "MUSIC" ? Number(lengthSeconds) : 0;
  const draftFit = soundFit(placement, Number(startAt), draftSeconds);

  const flashError = (error, fallback) =>
    dispatch(showFlash({ message: error?.data?.message || fallback, type: "error" }));

  const dialogue = kind === "DIALOGUE";
  const existing = existingAudioNotes({
    kind, shot: shots.find((candidate) => candidate.id === shot.id), dub: dubs.find((audio) => audio.shotId === shot.id),
    shotMusic, score,
  });
  // A line must end inside the film: the render cuts whatever runs past its end.
  const pastFilmEnd = draftFit?.level === "error" && !!placement.filmSeconds;
  const dialogueFields = () => (dialogue ? {
    voiceId: voice?.providerVoiceId,
    emotion: emotion === "natural" ? undefined : emotion,
    captioned: caption.on,
    captionStyle: caption.style || undefined,
    captionFont: caption.font || undefined,
  } : {});

  const handleGenerate = async () => {
    const offsetMs = secondsToMs(startAt);
    if (!prompt.trim() || offsetMs == null || (dialogue && !voice)) return;
    try {
      await generate({
        projectId,
        shotId: shot.id,
        kind,
        prompt: prompt.trim(),
        offsetMs,
        durationSeconds: kind === "MUSIC" && lengthSeconds ? Number(lengthSeconds) : undefined,
        ...dialogueFields(),
      }).unwrap();
      dispatch(showFlash({ message: `${KIND[kind].label} queued for shot ${shot.shotNumber} -- it appears here when ready`, type: "success" }));
      setPrompt("");
    } catch (error) {
      flashError(error, "Could not generate that sound");
    }
  };

  const handleUpload = async (file) => {
    const offsetMs = secondsToMs(startAt);
    if (!file || offsetMs == null) return;
    try {
      await uploadLayer({ projectId, shotId: shot.id, kind, offsetMs, file, text: dialogue ? prompt.trim() : undefined }).unwrap();
      dispatch(showFlash({ message: `File received -- checking it for sound`, type: "success" }));
    } catch (error) {
      flashError(error, "Could not use that file");
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const patch = (layer, change) =>
    updateLayer({ projectId, layerId: layer.layerId, ...change }).unwrap().catch((error) => flashError(error, "Could not change that sound"));

  const revoice = (layer, voiceId) =>
    revoiceLayer({ projectId, layerId: layer.layerId, voiceId }).unwrap().catch((error) => flashError(error, "Could not say it in that voice"));

  const remove = (layer) =>
    deleteLayer({ projectId, layerId: layer.layerId }).unwrap().catch((error) => flashError(error, "Could not delete that sound"));

  return (
    <div className="rounded-md border border-white/10 bg-white/[0.02] p-2.5">
      <p className="text-[10px] font-extrabold uppercase tracking-wide text-slate-300">Sound</p>
      <p className="mt-0.5 text-[10px] text-slate-500">
        Dialogue, music and sound effects placed from this shot. They are mixed into the film when it renders — switch one off or move it, then render again.
      </p>

      {layers.length > 0 && (
        <div className="mt-2 space-y-1.5">
          {layers.map((layer) => {
            const { label, Icon, tone } = KIND[layer.kind] || KIND.SOUND_EFFECT;
            return (
              <div key={layer.layerId} className={`rounded border border-white/10 p-2 ${layer.included ? "bg-white/[0.03]" : "opacity-60"}`}>
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`flex items-center gap-1 text-[10px] font-bold ${tone}`}><Icon size={11} /> {label}</span>
                  <span className="min-w-0 flex-1 truncate text-[11px] text-slate-200" title={layer.prompt || "Uploaded"}>
                    {layer.kind === "DIALOGUE" && layer.prompt ? `“${layer.prompt}”` : layer.prompt || "Uploaded file"}
                  </span>
                  {layer.kind === "DIALOGUE" && layer.source === "GENERATED" && (
                    <label className="flex items-center gap-1 text-[10px] text-slate-500" title="Pick another voice to say this line again">
                      Said by
                      <select value={layer.voiceId || ""} disabled={isSoundLayerPending(layer)}
                              onChange={(e) => e.target.value && e.target.value !== layer.voiceId && revoice(layer, e.target.value)}
                              className="creator-input max-w-[9rem] px-1 py-0.5 text-[10px]" aria-label="Said by">
                        {!voices.some((voice) => voice.providerVoiceId === layer.voiceId) && <option value={layer.voiceId || ""}>Voice</option>}
                        {voices.map((voice) => (
                          <option key={voice.providerVoiceId} value={voice.providerVoiceId}>
                            {voice.cast ? `${voice.displayName} (cast)` : voice.displayName?.split(" - ")[0]}
                          </option>
                        ))}
                      </select>
                      {layer.emotion ? `· ${layer.emotion}` : ""}
                    </label>
                  )}
                  <label className="flex items-center gap-1 text-[10px] font-semibold text-slate-300">
                    <input type="checkbox" checked={layer.included} onChange={(e) => patch(layer, { included: e.target.checked })} />
                    In the film
                  </label>
                  <button type="button" onClick={() => remove(layer)} title="Delete this sound"
                    className="flex h-6 w-6 items-center justify-center rounded border border-white/10 text-slate-400 hover:border-red-400/40 hover:text-red-300">
                    <Trash2 size={11} />
                  </button>
                </div>
                <LayerStatus layer={layer} />
                <div className="mt-1.5 flex flex-wrap items-center gap-3">
                  {layer.audioUrl && <audio controls preload="none" src={layer.audioUrl} className="h-7 max-w-[14rem]" />}
                  <LayerNumber
                    label="Starts at (s)"
                    value={msToSeconds(layer.offsetMs)}
                    onCommit={(text) => { const ms = secondsToMs(text); if (ms != null) patch(layer, { offsetMs: ms }); }}
                  />
                  <LayerNumber
                    label="Volume (dB)"
                    value={String(layer.volumeDb)}
                    onCommit={(text) => { const db = Number(text); if (Number.isFinite(db) && db >= -60 && db <= 12) patch(layer, { volumeDb: db }); }}
                  />
                  {layer.durationSeconds && (
                    <span className="text-[10px] text-slate-500">{Number(layer.durationSeconds).toFixed(1)}s long</span>
                  )}
                </div>
                {layer.included && (
                  <FitNote fit={soundFit(placement, (layer.offsetMs || 0) / 1000, Number(layer.durationSeconds))} />
                )}
                {layer.kind === "DIALOGUE" && layer.prompt && (
                  <LayerCaption layer={layer} onPatch={(change) => patch(layer, change)} />
                )}
              </div>
            );
          })}
        </div>
      )}

      <div className="mt-2 space-y-1.5 border-t border-white/10 pt-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex gap-1 rounded-md border border-white/10 bg-white/5 p-0.5">
            {Object.entries(KIND).map(([key, { label, Icon }]) => (
              <button key={key} type="button" onClick={() => setKind(key)}
                className={`flex items-center gap-1 rounded px-2 py-1 text-[10px] font-bold ${kind === key ? "bg-purple-500/20 text-purple-200" : "text-slate-400"}`}>
                <Icon size={10} /> {label}
              </button>
            ))}
          </div>
          <LayerNumber label="Starts at (s)" value={startAt} onChange={setStartAt} />
          {kind === "MUSIC" && <LayerNumber label="Length (s)" value={String(lengthSeconds)} onChange={setLengthSeconds} />}
        </div>
        {dialogue && (
          <div className="space-y-1.5 rounded border border-sky-400/15 bg-sky-500/[0.03] p-2">
            <div className="flex flex-wrap items-center gap-1" aria-label="Who says it">
              <span className="text-[10px] font-semibold text-slate-400">Who says it:</span>
              {cast.map((member) => (
                <button key={member.providerVoiceId} type="button" onClick={() => { setVoice(member); setOtherVoice(false); }}
                        className={`rounded border px-2 py-0.5 text-[10px] font-bold ${voice?.providerVoiceId === member.providerVoiceId && !otherVoice
                          ? "border-sky-300/60 bg-sky-500/25 text-sky-50" : "border-white/10 text-slate-300 hover:text-white"}`}>
                  {member.displayName}
                </button>
              ))}
              <button type="button" onClick={() => setOtherVoice(true)}
                      className={`rounded border px-2 py-0.5 text-[10px] font-bold ${otherVoice || !cast.length ? "border-sky-300/60 bg-sky-500/25 text-sky-50" : "border-white/10 text-slate-300"}`}>
                Another voice
              </button>
              {!cast.length && <span className="w-full text-[10px] text-slate-500">No one in the cast has a voice yet — give them one in the Cast tab, or pick a voice below.</span>}
            </div>
            {(otherVoice || !cast.length) && (
              <BuiltinVoicePicker selectedVoiceId={voice?.providerVoiceId} onSelect={setVoice} label="Voice" showFaceImage={false} defaultLanguage="hi-IN" />
            )}
            <label className="flex items-center gap-2 text-[10px] font-semibold text-slate-400">
              Emotion
              <select value={emotion} onChange={(e) => setEmotion(e.target.value)} className="creator-input px-1.5 py-0.5 text-[11px]">
                {EMOTIONS.map((option) => <option key={option} value={option}>{option}</option>)}
              </select>
            </label>
            <label className="flex items-center gap-1.5 text-[10px] font-semibold text-slate-300">
              <input type="checkbox" checked={caption.on} onChange={(e) => setCaption({ ...caption, on: e.target.checked })} />
              <Captions size={11} /> Caption this line while it is spoken
            </label>
            {caption.on && (
              <CaptionLookPicker inherit style={caption.style} font={caption.font} sample={captionWords(prompt) || "Maa, aaj main bahut khush hoon"}
                onChange={({ style, font }) => setCaption({ ...caption, style, font })} />
            )}
          </div>
        )}
        {dialogue && (
          <div className="flex flex-wrap items-center gap-1" aria-label="Delivery cues">
            <span className="text-[10px] font-semibold text-slate-400">Act it:</span>
            {SPOKEN_CUES.map((cue) => (
              <button key={cue} type="button" onClick={() => addCue(cue)}
                      className="rounded border border-sky-400/20 bg-sky-500/10 px-1.5 py-0.5 text-[10px] text-sky-100 hover:bg-sky-500/20">
                {cue}
              </button>
            ))}
            <span className="w-full text-[10px] text-slate-500">
              Put a cue where it happens: "[whispers] You are beautiful… [short pause] we make you shine". Lines with cues use the
              expressive voice model; captions show only the words; dubs keep the cues.
            </span>
          </div>
        )}
        <div className="flex gap-2">
          <input ref={promptRef} value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder={KIND[kind].placeholder}
            className="creator-input flex-1 px-2.5 py-1.5 text-[11px]" />
          <button type="button" disabled={busy || !prompt.trim() || secondsToMs(startAt) == null || (dialogue && !voice) || (dialogue && pastFilmEnd)} onClick={handleGenerate}
            title={dialogue && !voice ? "Choose who says it first" : dialogue && pastFilmEnd ? "This line runs past the end of the film — shorten it or start it earlier" : undefined}
            className="flex items-center gap-1 rounded-md border border-purple-400/40 bg-purple-500/15 px-2.5 py-1 text-[10px] font-bold text-purple-100 disabled:opacity-50">
            {generating ? <Loader2 size={11} className="animate-spin" /> : <Sparkles size={11} />}
            {generating ? "Generating…" : `${dialogue ? "Speak" : "Generate"}${draftFit?.level === "error" && !dialogue ? " anyway" : ""}`}
          </button>
          <input ref={fileRef} type="file" accept="audio/*" className="hidden" onChange={(e) => handleUpload(e.target.files?.[0])} />
          <button type="button" disabled={busy} onClick={() => fileRef.current?.click()}
            title={dialogue ? "Upload your own recording of this line (the words above become its caption)" : "Upload your own sound file -- music from anywhere"}
            className="flex items-center gap-1 rounded-md border border-white/10 bg-white/5 px-2.5 py-1 text-[10px] font-bold text-slate-200 disabled:opacity-50">
            {uploading ? <Loader2 size={11} className="animate-spin" /> : <Upload size={11} />}
            {dialogue ? "Upload recording" : kind === "MUSIC" ? "Upload music" : "Upload sound"}
          </button>
        </div>
        {existing.map((note) => (
          <p key={note} className="flex gap-1 rounded border border-amber-400/25 bg-amber-500/10 px-2 py-1 text-[10px] text-amber-100">
            <AlertTriangle size={11} className="mt-0.5 shrink-0" /> {note}
          </p>
        ))}
        {dialogue && draftSeconds > 0 && !draftFit && (
          <p className="text-[10px] text-slate-500">About {draftSeconds} s to say — fits.</p>
        )}
        <FitNote fit={draftFit} prefix={dialogue ? "This line is about" : "This music is"}
                 onFix={kind === "MUSIC" && draftFit?.room >= 1 ? () => setLengthSeconds(String(Math.floor(draftFit.room * 10) / 10)) : null} />
        {placement.filmSeconds && (
          <p className="text-[10px] text-slate-600">
            This shot plays {placement.shotStart.toFixed(1)}–{placement.shotEnd.toFixed(1)} s of a {placement.filmSeconds.toFixed(1)} s film. Starts at is counted from the shot's start.
          </p>
        )}
      </div>
    </div>
  );
}

const EMPTY_PLACEMENT = { position: null, size: null, colour: null };

/** A spoken line's caption: on or off, its own look and lettering (or the film's), and where it
 * sits, how big and what colour. Changing it re-renders nothing until the film is combined again. */

function LayerCaption({ layer, onPatch }) {
  const [open, setOpen] = React.useState(false);
  return (
    <div className="mt-1.5">
      <div className="flex items-center gap-3">
        <label className="flex items-center gap-1 text-[10px] font-semibold text-slate-300">
          <input type="checkbox" checked={layer.captioned} onChange={(e) => onPatch({ captioned: e.target.checked })} />
          <Captions size={11} /> Caption
        </label>
        {layer.captioned && (
          <button type="button" onClick={() => setOpen(!open)} className="text-[10px] font-bold text-purple-300 hover:text-purple-200">
            {open ? "Hide look" : "Change look"}
          </button>
        )}
      </div>
      {layer.captioned && open && (
        <div className="mt-1.5">
          <CaptionLookPicker inherit style={layer.captionStyle} font={layer.captionFont} sample={captionWords(layer.prompt)}
            onChange={({ style, font }) => onPatch({ ...(style ? { captionStyle: style } : {}), ...(font ? { captionFont: font } : {}) })} />
          <CaptionPlacement position={layer.captionPlacement?.position || null} size={layer.captionPlacement?.size || null}
            colour={layer.captionPlacement?.colour || null}
            onChange={(change) => onPatch({ captionPlacement: { ...EMPTY_PLACEMENT, ...layer.captionPlacement, ...change } })} />
        </div>
      )}
    </div>
  );
}

/** While the worker makes or checks a sound, say so; if it failed, say why. */
function LayerStatus({ layer }) {
  if (isSoundLayerPending(layer)) {
    return (
      <p className="mt-1 flex items-center gap-1 text-[10px] font-semibold text-sky-200">
        <Loader2 size={10} className="animate-spin" />
        {layer.source === "UPLOADED" ? "Checking the file…" : "Generating…"}
      </p>
    );
  }
  if (layer.status === "FAILED") {
    return <p className="mt-1 text-[10px] font-semibold text-red-300">Failed: {layer.error || "unknown reason"} -- delete it and try again.</p>;
  }
  return null;
}

/** A small number box. Controlled (onChange) for the add form; commit-on-blur (onCommit) for a
 * saved layer, so typing "1.5" does not fire three saves. */
function LayerNumber({ label, value, onChange, onCommit }) {
  const [draft, setDraft] = React.useState(value);
  React.useEffect(() => { setDraft(value); }, [value]);
  return (
    <label className="flex items-center gap-1 text-[10px] font-semibold text-slate-400">
      {label}
      <input
        value={onCommit ? draft : value}
        onChange={(e) => (onCommit ? setDraft(e.target.value) : onChange(e.target.value))}
        onBlur={() => { if (onCommit && draft !== value) onCommit(draft); }}
        onKeyDown={(e) => { if (onCommit && e.key === "Enter") e.currentTarget.blur(); }}
        className="creator-input w-14 px-1.5 py-0.5 text-[11px]"
      />
    </label>
  );
}

/** Says, before rendering, that a sound will be cut off at the film's end (or, as a note, that it
 * runs on into the next shot). {@code onFix} offers to shorten it to the room left. */
function FitNote({ fit, prefix = "It is", onFix }) {
  if (!fit) return null;
  const error = fit.level === "error";
  return (
    <p className={`mt-1 flex items-start gap-1.5 rounded px-2 py-1 text-[10px] font-semibold ${
      error ? "border border-red-400/30 bg-red-500/10 text-red-200" : "text-sky-200/80"}`}>
      {error ? <AlertTriangle size={11} className="mt-px shrink-0" /> : <Info size={11} className="mt-px shrink-0" />}
      <span>
        {prefix} {fit.message}
        {onFix && (
          <button type="button" onClick={onFix} className="ml-1.5 font-black text-red-100 underline underline-offset-2">
            Fit it ({Math.floor(fit.room * 10) / 10} s)
          </button>
        )}
      </span>
    </p>
  );
}
