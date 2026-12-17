// @ts-nocheck
import React from "react";
import { AlertTriangle, Film, Loader2 } from "lucide-react";
import {
  useListPreProductionProjectsQuery,
  useListProjectClipsQuery,
} from "../../api/creatorEndpoints.js";
import FilmFinishOptions from "../../components/creator/FilmFinishOptions.jsx";
import useFilmCombine from "../../components/creator/useFilmCombine.js";
import CutList from "./CutList.jsx";
import CutTimeline from "./CutTimeline.jsx";
import { changedSinceJoin, cutAt, cutsOf } from "./cuts.js";

/**
 * Finishing a project's combined film in the AI editor: pick the project, watch the film with its
 * cut points, put a caption on any cut, choose the transition and caption look and movement, fix or
 * replace a shot, and recombine. The same join as the project page's film bar (useFilmCombine), so
 * either place can pick up where the other left off.
 *
 * <p>{@code onRepair(url, name)} opens a shot's clip in the section-repair editor.
 */
export default function FilmEditor({ initialProjectId, onRepair }) {
  const { data: projects = [], isLoading: projectsLoading } = useListPreProductionProjectsQuery();
  const [projectId, setProjectId] = React.useState(initialProjectId ? String(initialProjectId) : "");
  React.useEffect(() => {
    if (!projectId && projects.length) setProjectId(String(projects[0].id));
  }, [projectId, projects]);

  const { ready, disabledReason, film, finish, setFinish, joining, combine } = useFilmCombine(projectId);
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
  const setCaption = (index, text) => {
    const lines = [...finish.lines];
    lines[index] = text;
    setFinish({ ...finish, lines, captionsOn: finish.captionsOn || text.trim().length > 0 });
  };
  const playable = film?.status === "COMPLETED" && film?.videoUrl;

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
          {playable ? (
            <video ref={videoRef} src={film.videoUrl} controls playsInline preload="metadata"
                   onTimeUpdate={(event) => setCurrentTime(event.currentTarget.currentTime)}
                   className="mx-auto max-h-[60vh] w-full rounded-lg bg-black" aria-label="The combined film" />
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
            <CutList projectId={projectId} cuts={cuts} activeIndex={active?.index ?? -1} lines={finish.lines}
                     captionsOn={finish.captionsOn} disabled={joining} onCaption={setCaption} onSeek={seek}
                     onRepair={(cut) => onRepair(cut.clip.videoUrl, `shot-${cut.shotNumber}.mp4`)}
                     onReplaced={refetchClips} />
          )}
        </div>

        <aside className="space-y-3">
          {changed.length > 0 && (
            <p className="flex items-start gap-2 rounded-md border border-amber-400/30 bg-amber-500/[0.08] px-3 py-2 text-[11px] font-semibold text-amber-100">
              <AlertTriangle size={13} className="mt-0.5 shrink-0" />
              {changed.length === 1 ? "1 shot has" : `${changed.length} shots have`} a new clip since this film was combined. Recombine to see it.
            </p>
          )}
          {finish && <FilmFinishOptions value={finish} onChange={setFinish} disabled={joining} showLines={cuts.length === 0} stacked />}
          <button type="button" onClick={combine} disabled={!ready || joining} title={disabledReason || undefined}
                  className="creator-primary flex min-h-10 w-full items-center justify-center gap-2 text-sm font-black text-white disabled:cursor-not-allowed disabled:opacity-50">
            {joining ? <Loader2 size={15} className="animate-spin" /> : <Film size={15} />}
            {joining ? "Combining…" : film ? "Recombine with these changes" : "Combine into one video"}
          </button>
          {!ready && disabledReason && <p className="text-[11px] font-bold text-amber-200/90">{disabledReason}</p>}
        </aside>
      </div>
    </section>
  );
}
