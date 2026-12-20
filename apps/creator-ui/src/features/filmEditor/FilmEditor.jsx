// @ts-nocheck
import React from "react";
import { AlertTriangle, Film, Loader2 } from "lucide-react";
import {
  useListFilmDubsQuery,
  useListPreProductionProjectsQuery,
  useListProjectClipsQuery,
} from "../../api/creatorEndpoints.js";
import FilmFinishOptions from "../../components/creator/FilmFinishOptions.jsx";
import FilmVersionPicker from "../../components/creator/FilmVersionPicker.jsx";
import MusicPlanPanel from "../../components/creator/MusicPlanPanel.jsx";
import useFilmCombine from "../../components/creator/useFilmCombine.js";
import { CaptionSample } from "../../components/creator/CaptionLookPicker.jsx";
import CaptionEditor from "./CaptionEditor.jsx";
import CutList from "./CutList.jsx";
import CutTimeline from "./CutTimeline.jsx";
import LanguageVersions from "./LanguageVersions.jsx";
import { playableVersions } from "./dubs.js";
import { captionsToBurn, captionLookChanged, changedSinceJoin, cutAt, cutsOf, lineLook, placementClass, sizeScale } from "./cuts.js";

/**
 * Finishing a project's combined film in the AI editor: pick the project, watch the film with its
 * cut points, put a caption on any cut, choose the transition and caption look and movement, fix or
 * replace a shot, and recombine. The same join as the project page's film bar (useFilmCombine), so
 * either place can pick up where the other left off.
 *
 * <p>{@code onRepair(url, name)} opens a shot's clip in the section-repair editor.
 */
export default function FilmEditor({ initialProjectId, onRepair, dubsLocked = false }) {
  const { data: projects = [], isLoading: projectsLoading } = useListPreProductionProjectsQuery();
  const [projectId, setProjectId] = React.useState(initialProjectId ? String(initialProjectId) : "");
  React.useEffect(() => {
    if (!projectId && projects.length) setProjectId(String(projects[0].id));
  }, [projectId, projects]);

  const { ready, disabledReason, film, finish, setFinish, joining, combine, versions: filmVersions, view: viewFilmVersion, versionName, setVersionName } = useFilmCombine(projectId);
  const { data: clips = [], refetch: refetchClips } = useListProjectClipsQuery(projectId, { skip: !projectId });
  const cuts = React.useMemo(() => cutsOf(film, clips), [film, clips]);
  const changed = React.useMemo(() => changedSinceJoin(film, clips), [film, clips]);

  const videoRef = React.useRef(null);
  const [currentTime, setCurrentTime] = React.useState(0);
  const active = cutAt(cuts, currentTime);
  const duration = Number(film?.durationSeconds) || 0;
  const seek = (seconds) => {
    const video = videoRef.current;
    if (!video) return;
    video.currentTime = seconds + 0.01;
    video.play().catch(() => {});
  };
  const captionEditor = React.useRef(null);
  const playable = film?.status === "COMPLETED" && film?.videoUrl;
  // The player shows the film as made, or one of its language versions.
  const { data: dubs = [] } = useListFilmDubsQuery(projectId, { skip: !projectId });
  const versions = playableVersions(dubs);
  const [versionId, setVersionId] = React.useState("");
  React.useEffect(() => { setVersionId(""); }, [projectId]);
  const version = versions.find((dub) => dub.dubId === versionId) || null;
  const showVersion = (dub) => {
    setVersionId(dub.dubId);
    videoRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  };
  // The active shot's caption drawn over the film while it differs from the one burned in, so a
  // typed caption or a new look is seen at once, before recombining.
  const activeLine = active && finish?.captionsOn ? (finish.lines[active.shotNumber - 1] || "").trim() : "";
  const previewCaption = !version && activeLine && (captionsToBurn(film, finish).includes(active.shotNumber) || captionLookChanged(film, finish))
    ? activeLine : "";
  const previewLook = active && finish ? lineLook(finish, active.shotNumber - 1) : null;
  // The player takes the film's own shape (9:16, 1:1, 16:9...) so a vertical film is not lost in a
  // wide black box, and the caption preview sits on the picture rather than the bars.
  const [shape, setShape] = React.useState(null);
  React.useEffect(() => { setShape(null); }, [film?.videoUrl]);

  return (
    <section className="creator-panel space-y-4 p-4 sm:p-5">
      <label className="flex flex-wrap items-center gap-2 text-xs font-bold text-slate-300">
        Project
        <select value={projectId} onChange={(event) => setProjectId(event.target.value)} disabled={projectsLoading || joining}
                className="creator-input min-w-[16rem] flex-1 px-2 py-1.5 text-sm sm:flex-none">
          {projects.map((project) => <option key={project.id} value={String(project.id)}>{project.name || "Untitled project"}</option>)}
        </select>
      </label>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div>
          {playable && versions.length > 0 && (
            <label className="mb-2 flex items-center justify-end gap-2 text-[11px] font-bold text-slate-300">
              Watching
              <select value={versionId} onChange={(event) => setVersionId(event.target.value)} className="creator-input px-2 py-1 text-xs">
                <option value="">Original</option>
                {versions.map((dub) => <option key={dub.dubId} value={dub.dubId}>{dub.languageLabel}</option>)}
              </select>
            </label>
          )}
          {playable ? (
            <div className="relative mx-auto overflow-hidden rounded-lg bg-black"
                 style={{ aspectRatio: shape ? `${shape.width} / ${shape.height}` : "16 / 9",
                          width: `min(100%, calc(62vh * ${shape ? shape.width / shape.height : 16 / 9}))` }}>
              <video ref={videoRef} src={version?.videoUrl || film.videoUrl} controls playsInline preload="metadata"
                     onLoadedMetadata={(event) => {
                       const { videoWidth: width, videoHeight: height } = event.currentTarget;
                       if (width && height) setShape({ width, height });
                     }}
                     onTimeUpdate={(event) => setCurrentTime(event.currentTarget.currentTime)}
                     className="h-full w-full object-contain" aria-label="The combined film" />
              {previewCaption && (
                <div className={`pointer-events-none absolute inset-x-4 flex flex-col gap-1 ${placementClass(previewLook.position)}`}>
                  <CaptionSample key={`${active.shotNumber}-${previewLook.position}-${previewLook.size}-${previewLook.colour}`} text={previewCaption}
                                 style={previewLook.style} font={previewLook.font}
                                 motion={finish.captionMotion || "LOOK"} scale={1.25 * sizeScale(previewLook.size)}
                                 colour={previewLook.colour} />
                  <span className="rounded bg-black/60 px-1.5 py-0.5 text-[9px] font-black uppercase text-amber-200">Preview · recombine to keep</span>
                </div>
              )}
            </div>
          ) : (
            <div className="flex min-h-[16rem] items-center justify-center rounded-lg border border-dashed border-white/15 p-6 text-center text-sm text-slate-400">
              {film?.status === "QUEUED" || film?.status === "PROCESSING" || joining
                ? <span className="flex items-center gap-2"><Loader2 size={14} className="animate-spin" /> Combining the shots…</span>
                : "This project has no combined film yet. Set the finish on the right and combine."}
            </div>
          )}
          <CutTimeline cuts={cuts} duration={duration} currentTime={currentTime} activeIndex={active?.index ?? -1}
                       captioned={(cut) => !!finish?.lines[cut.shotNumber - 1]?.trim()} onSeek={seek} />
          {playable && !cuts.length && (
            <p className="mt-2 text-[11px] text-slate-500">Cut points appear after the next combine.</p>
          )}
          {finish && cuts.length > 0 && (
            <CaptionEditor projectId={projectId} film={film} cuts={cuts} activeIndex={active?.index ?? -1} finish={finish} setFinish={setFinish}
                           disabled={joining} onSeek={seek} focusRef={captionEditor} />
          )}
          {finish && cuts.length > 0 && (
            <CutList projectId={projectId} cuts={cuts} activeIndex={active?.index ?? -1} lines={finish.lines}
                     disabled={joining} onSeek={seek}
                     onEditCaption={(cut) => { seek(cut.startSeconds); captionEditor.current?.edit(cut.index); }}
                     onRepair={(cut) => onRepair(cut.clip.videoUrl, `shot-${cut.shotNumber}.mp4`)}
                     onReplaced={refetchClips} />
          )}
          {/* The project's score -- the same planner as the project page's Shots tab. It is mixed
              under every combine from the first frame, so planning or regenerating it here and
              combining a new version is how a film gets its music. */}
          {playable && <MusicPlanPanel projectId={projectId} shotsReady />}
          {playable && (
            <LanguageVersions projectId={projectId} filmSeconds={duration} disabled={joining} locked={dubsLocked}
                              onPlay={showVersion} />
          )}
        </div>

        <aside className="space-y-3">
          {changed.length > 0 && (
            <p className="flex items-start gap-2 rounded-md border border-amber-400/30 bg-amber-500/[0.08] px-3 py-2 text-[11px] font-semibold text-amber-100">
              <AlertTriangle size={13} className="mt-0.5 shrink-0" />
              {changed.length === 1 ? "1 shot has" : `${changed.length} shots have`} a new clip since this film was combined. Recombine to see it.
            </p>
          )}
          {finish && <FilmFinishOptions value={finish} onChange={setFinish} disabled={joining} showLines={cuts.length === 0}
                                       showCaptions={cuts.length === 0} stacked />}
          <FilmVersionPicker projectId={projectId} film={film} versions={filmVersions} onView={viewFilmVersion} showPublish
                             versionName={versionName} onVersionName={setVersionName} disabled={joining} />
          <button type="button" onClick={combine} disabled={!ready || joining} title={disabledReason || undefined}
                  className="creator-primary flex min-h-10 w-full items-center justify-center gap-2 text-sm font-black text-white disabled:cursor-not-allowed disabled:opacity-50">
            {joining ? <Loader2 size={15} className="animate-spin" /> : <Film size={15} />}
            {joining ? "Combining…" : film ? "Combine as a new version" : "Combine into one video"}
          </button>
          {!ready && disabledReason && <p className="text-[11px] font-bold text-amber-200/90">{disabledReason}</p>}
        </aside>
      </div>
    </section>
  );
}
