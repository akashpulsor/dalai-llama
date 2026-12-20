// @ts-nocheck
import React from "react";
import { useDispatch } from "react-redux";
import { AlertTriangle, Languages, Loader2, Mic, Play, Sparkles, Trash2, Upload, Wand2 } from "lucide-react";
import { showFlash } from "@dalaillama/shared-store";
import {
  useDeleteFilmDubMutation,
  useEditDubLineMutation,
  useGetDubTranslationsQuery,
  useListDubLanguagesQuery,
  useListFilmDubsQuery,
  useRequestFilmDubMutation,
  useTranslateDubLinesMutation,
} from "../../api/creatorEndpoints.js";
import { isDubActive, lineFit, lipSyncEstimate } from "./dubs.js";

/**
 * Language versions of the film, made here and saved as versions of it (the profile offers them in
 * a language dropdown):
 * <ul>
 *   <li><b>Translate the dialogue</b> -- the LLM translates every spoken line, each kept about as long
 *   to say as the original; the creator checks and edits them; the same voices speak them.</li>
 *   <li><b>Use my own voice</b> -- a recording of the creator speaking over the film, in any language.</li>
 * </ul>
 * Either way the film is rebuilt with the new dialogue and lip-synced (Sync Lipsync 2), only where
 * someone speaks or the whole film. {@code onPlay(dub)} shows a finished version in the player.
 */
export default function LanguageVersions({ projectId, filmSeconds, disabled, locked, onPlay }) {
  const dispatch = useDispatch();
  const flash = (message, type = "error") => dispatch(showFlash({ message, type }));
  const [pollMs, setPollMs] = React.useState(0);
  const { data: dubs = [] } = useListFilmDubsQuery(projectId, { skip: !projectId, pollingInterval: pollMs });
  const working = dubs.some(isDubActive);
  React.useEffect(() => { setPollMs(working ? 5000 : 0); }, [working]);
  const { data: languages = [] } = useListDubLanguagesQuery(projectId, { skip: !projectId });

  const [mode, setMode] = React.useState("TRANSLATED");
  const [language, setLanguage] = React.useState("hi");
  const [scope, setScope] = React.useState("SPOKEN");
  const [quality, setQuality] = React.useState("STANDARD");
  const [voice, setVoice] = React.useState(null);
  const voiceInput = React.useRef(null);

  const choosable = mode === "TRANSLATED" ? languages.filter((option) => option.voiced) : languages;
  React.useEffect(() => {
    if (choosable.length && !choosable.some((option) => option.code === language)) setLanguage(choosable[0].code);
  }, [choosable, language]);
  const label = languages.find((option) => option.code === language)?.label || language;

  const { data: translations, isFetching: loadingLines } = useGetDubTranslationsQuery(
    { projectId, language }, { skip: !projectId || mode !== "TRANSLATED" });
  const lines = translations?.lines || [];
  const translated = lines.length > 0 && lines.every((line) => line.translation);
  const [translate, { isLoading: translating }] = useTranslateDubLinesMutation();
  const [editLine] = useEditDubLineMutation();
  const [requestDub, { isLoading: requesting }] = useRequestFilmDubMutation();
  const [deleteDub] = useDeleteFilmDubMutation();

  const estimate = lipSyncEstimate({
    scope, quality, filmSeconds,
    lineSeconds: mode === "TRANSLATED" ? lines.map((line) => line.originalSeconds) : [filmSeconds * 0.6],
  });
  const ready = mode === "TRANSLATED" ? translated : !!voice;

  const runTranslate = async () => {
    try {
      await translate({ projectId, language }).unwrap();
    } catch (error) {
      flash(error?.data?.message || error?.data?.error || "Could not translate the lines");
    }
  };
  const make = async () => {
    try {
      await requestDub({ projectId, language, mode, scope, quality, voice: mode === "OWN_VOICE" ? voice : null }).unwrap();
      flash(`Making the ${label} version — it appears below when ready.`, "success");
      setVoice(null);
    } catch (error) {
      flash(error?.data?.message || error?.data?.error || "Could not start the language version");
    }
  };

  const chip = (active) => `rounded-md border px-2.5 py-1 text-[11px] font-bold ${
    active ? "border-purple-400/50 bg-purple-500/20 text-purple-100" : "border-white/10 text-slate-400 hover:text-slate-200"}`;

  return (
    <section className="mt-3 rounded-lg border border-white/10 bg-black/25 p-3" aria-label="Language versions">
      <p className="flex items-center gap-1.5 text-xs font-black uppercase tracking-normal text-slate-300">
        <Languages size={14} /> Language versions
      </p>
      <p className="mt-0.5 text-[11px] text-slate-500">
        The same film in another language, lip-synced, saved as a version. Your profile lets viewers pick the language.
      </p>

      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <button type="button" onClick={() => setMode("TRANSLATED")} className={chip(mode === "TRANSLATED")}>
          <Wand2 size={11} className="mr-1 inline" /> Translate the dialogue
        </button>
        <button type="button" onClick={() => setMode("OWN_VOICE")} className={chip(mode === "OWN_VOICE")}>
          <Mic size={11} className="mr-1 inline" /> Use my own voice
        </button>
        <select value={language} onChange={(event) => setLanguage(event.target.value)} disabled={disabled}
                className="creator-input ml-auto px-2 py-1 text-xs" aria-label="Language">
          {choosable.map((option) => <option key={option.code} value={option.code}>{option.label}</option>)}
        </select>
      </div>

      {mode === "TRANSLATED" ? (
        <div className="mt-2 space-y-1.5">
          <button type="button" onClick={runTranslate} disabled={disabled || locked || translating}
                  className="flex items-center gap-1.5 rounded-md border border-purple-400/40 bg-purple-500/15 px-3 py-1.5 text-[11px] font-bold text-purple-100 disabled:opacity-50">
            {translating ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />}
            {translating ? "Translating…" : lines.some((line) => line.translation) ? `Translate again into ${label}` : `Translate the lines into ${label}`}
          </button>
          {loadingLines && !lines.length && <p className="text-[11px] text-slate-500">Loading the lines…</p>}
          {!loadingLines && !lines.length && (
            <p className="text-[11px] text-amber-200/90">This film has no spoken lines yet. Add dialogue in Dialogue &amp; sound, or use your own voice.</p>
          )}
          {lines.map((line) => (
            <TranslatedLine key={line.layerId} line={line} disabled={disabled}
                            onSave={(text) => editLine({ projectId, layerId: line.layerId, language, text }).unwrap()
                              .catch((error) => flash(error?.data?.message || "Could not save that line"))} />
          ))}
        </div>
      ) : (
        <div className="mt-2 space-y-1.5">
          <p className="text-[11px] text-slate-400">
            Play the film and record yourself speaking over it from its first frame, in {label}. Upload the recording (or a video of it);
            the film is lip-synced to your voice. Music and sound effects stay; the original dialogue is replaced.
          </p>
          <input ref={voiceInput} type="file" accept="audio/*,video/*" className="hidden"
                 onChange={(event) => { setVoice(event.target.files?.[0] || null); event.target.value = ""; }} />
          <button type="button" onClick={() => voiceInput.current?.click()} disabled={disabled}
                  className="flex items-center gap-1.5 rounded-md border border-white/10 bg-white/5 px-3 py-1.5 text-[11px] font-bold text-slate-200">
            <Upload size={12} /> {voice ? voice.name : "Upload your recording"}
          </button>
        </div>
      )}

      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <div>
          <p className="mb-1 text-[10px] font-black uppercase tracking-normal text-slate-500">Lip-sync</p>
          <div className="flex flex-wrap gap-1">
            <button type="button" onClick={() => setScope("SPOKEN")} className={chip(scope === "SPOKEN")}>Only where someone speaks</button>
            <button type="button" onClick={() => setScope("WHOLE")} className={chip(scope === "WHOLE")}>Whole film</button>
          </div>
        </div>
        <div>
          <p className="mb-1 text-[10px] font-black uppercase tracking-normal text-slate-500">Quality</p>
          <div className="flex flex-wrap gap-1">
            <button type="button" onClick={() => setQuality("STANDARD")} className={chip(quality === "STANDARD")}>Standard</button>
            <button type="button" onClick={() => setQuality("PRO")} className={chip(quality === "PRO")} title="Sharper mouths and teeth in close-ups">Pro</button>
          </div>
        </div>
      </div>
      <p className="mt-1.5 text-[10px] text-slate-500">
        About {estimate.seconds} s lip-synced · about ${estimate.usd.toFixed(2)}. Both qualities follow the voice itself, so any language works.
      </p>

      <button type="button" onClick={make} disabled={disabled || locked || requesting || !ready}
              title={!ready ? (mode === "TRANSLATED" ? "Translate the lines first" : "Upload your recording first") : undefined}
              className="creator-primary mt-2 flex min-h-9 w-full items-center justify-center gap-2 text-xs font-black text-white disabled:cursor-not-allowed disabled:opacity-50">
        {requesting ? <Loader2 size={13} className="animate-spin" /> : <Languages size={13} />}
        {locked ? "Subscribe to make language versions" : `Make the ${label} version`}
      </button>

      {dubs.length > 0 && (
        <ul className="mt-3 space-y-1.5">
          {dubs.map((dub) => (
            <li key={dub.dubId} className="rounded-md border border-white/10 bg-white/[0.02] px-2.5 py-2 text-[11px]">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-black text-slate-100">{dub.languageLabel}</span>
                <span className="text-slate-500">
                  {dub.mode === "OWN_VOICE" ? "your voice" : "translated"} · {dub.scope === "WHOLE" ? "whole film" : "spoken parts"} · {dub.quality.toLowerCase()}
                </span>
                <span className="ml-auto flex items-center gap-1.5">
                  {isDubActive(dub) && <span className="flex items-center gap-1 font-bold text-sky-200"><Loader2 size={11} className="animate-spin" />{dub.stage || "Working"}…</span>}
                  {dub.status === "COMPLETED" && (
                    <button type="button" onClick={() => onPlay(dub)} className="flex items-center gap-1 rounded border border-white/10 px-2 py-0.5 font-bold text-slate-200 hover:text-white">
                      <Play size={11} /> Play
                    </button>
                  )}
                  {!isDubActive(dub) && (
                    <button type="button" aria-label="Delete this version" onClick={() => deleteDub({ projectId, dubId: dub.dubId })}
                            className="rounded border border-white/10 p-1 text-slate-400 hover:border-red-400/40 hover:text-red-300">
                      <Trash2 size={11} />
                    </button>
                  )}
                </span>
              </div>
              {dub.status === "FAILED" && <p className="mt-1 text-red-300">Failed: {dub.error || "unknown reason"}</p>}
              {dub.notes && <p className="mt-1 text-amber-200/90">{dub.notes}</p>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** One line: the original with its length, and the translation to check and edit (saved on blur),
 * flagged when it would take noticeably longer to say than the original it replaces. */
function TranslatedLine({ line, disabled, onSave }) {
  const [draft, setDraft] = React.useState(line.translation || "");
  React.useEffect(() => { setDraft(line.translation || ""); }, [line.translation]);
  const fit = lineFit(draft, line.originalSeconds);
  const seconds = Number(line.originalSeconds) || 0;
  return (
    <div className="rounded-md border border-white/10 bg-white/[0.02] p-2">
      <p className="text-[10px] text-slate-500">
        {line.shotNumber ? `Shot ${line.shotNumber} · ` : ""}{seconds ? `${seconds.toFixed(1)} s · ` : ""}“{line.original}”
        {line.stale && <span className="ml-1 font-bold text-amber-200">— the original changed: translate again</span>}
        {!line.voiceable && <span className="ml-1 text-slate-400">— your own recording: keeps its original sound</span>}
      </p>
      <textarea value={draft} disabled={disabled || line.translation == null} rows={1}
                onChange={(event) => setDraft(event.target.value)}
                onBlur={() => { if (draft.trim() && draft !== (line.translation || "")) onSave(draft.trim()); }}
                placeholder="Translate the lines to fill this in"
                className="mt-1 w-full resize-y rounded border border-white/10 bg-black/40 px-2 py-1 text-[12px] font-semibold text-slate-100" />
      {fit.over && (
        <p className="mt-0.5 flex items-center gap-1 text-[10px] font-semibold text-amber-200">
          <AlertTriangle size={10} /> About {fit.estimate} s to say against {seconds.toFixed(1)} s: shorten it so it fits its place.
        </p>
      )}
    </div>
  );
}
