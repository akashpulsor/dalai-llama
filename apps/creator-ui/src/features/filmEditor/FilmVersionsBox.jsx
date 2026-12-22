// @ts-nocheck
import React from "react";
import { Film, Loader2, RotateCcw, UserCircle } from "lucide-react";
import FilmVersionPicker from "../../components/creator/FilmVersionPicker.jsx";
import PublishToProfileDialog from "../../components/showcase/PublishToProfileDialog.jsx";
import { baseVersionOf, versionLabel } from "../../components/creator/filmVersions.js";

/**
 * The AI editor's film and its versions in one place: the base film (the first one finished), every
 * version in a dropdown, and a new version made from the one on screen. Watching a version brings
 * back how it was finished (cuts, captions, music), so editing and saving makes a new version from
 * it and leaves it as it was. Publishing acts on the version on screen.
 */
export default function FilmVersionsBox({ projectId, film, versions, onView, versionName, onVersionName, combine, ready, joining, disabledReason }) {
  const [profileDialog, setProfileDialog] = React.useState(false);
  const base = baseVersionOf(versions);
  const onBase = base && film?.renderId === base.renderId;
  const number = (version) => versions.length - versions.findIndex((v) => v.renderId === version.renderId);
  const finished = film?.status === "COMPLETED" && film?.videoUrl;

  return (
    <div className="space-y-2 rounded-lg border border-white/10 bg-white/[0.02] p-3" aria-label="Film and versions">
      <p className="text-[10px] font-extrabold uppercase tracking-wide text-slate-400">Film &amp; versions</p>
      {base ? (
        <div className={`flex items-center justify-between gap-2 rounded-md border px-2.5 py-2 text-[11px] ${onBase ? "border-sky-400/40 bg-sky-500/10 text-sky-100" : "border-white/10 text-slate-300"}`}>
          <span className="min-w-0 truncate"><b>Base film</b> · {versionLabel(base, number(base))}</span>
          {onBase
            ? <span className="shrink-0 text-[10px] font-black uppercase text-sky-200">On screen</span>
            : <button type="button" onClick={() => onView(base.renderId)} disabled={joining}
                      className="flex shrink-0 items-center gap-1 text-[11px] font-black text-sky-200 hover:text-sky-100 disabled:opacity-50">
                <RotateCcw size={11} /> Start from base
              </button>}
        </div>
      ) : (
        <p className="text-[11px] text-slate-500">No film yet. Combine the shots once; that first film is the base every version is edited from.</p>
      )}

      <FilmVersionPicker projectId={projectId} film={film} versions={versions} onView={onView} showPublish
                         versionName={versionName} onVersionName={onVersionName} disabled={joining} />

      {film && (
        <p className="text-[11px] leading-relaxed text-slate-400">
          Editing from <b className="text-slate-200">{onBase ? "the base film" : versionLabel(film, number(film))}</b>. Change cuts, captions or music,
          then save: it becomes a new version and this one stays as it is.
        </p>
      )}
      <button type="button" onClick={combine} disabled={!ready || joining} title={disabledReason || undefined}
              className="creator-primary flex min-h-10 w-full items-center justify-center gap-2 text-sm font-black text-white disabled:cursor-not-allowed disabled:opacity-50">
        {joining ? <Loader2 size={15} className="animate-spin" /> : <Film size={15} />}
        {joining ? "Saving the new version…" : film ? "Save as a new version" : "Combine into the base film"}
      </button>
      {!ready && disabledReason && <p className="text-[11px] font-bold text-amber-200/90">{disabledReason}</p>}

      {finished && (
        <button type="button" onClick={() => setProfileDialog(true)}
                className="flex min-h-9 w-full items-center justify-center gap-2 rounded-md border border-emerald-400/30 bg-emerald-500/10 text-xs font-black text-emerald-100">
          <UserCircle size={14} /> Publish to my profile &amp; YouTube
        </button>
      )}
      {/* The version on screen goes on the profile as its own item; then share it to YouTube from the profile. */}
      {profileDialog && <PublishToProfileDialog projectId={projectId} version={film} onProfile={false} onClose={() => setProfileDialog(false)} />}
    </div>
  );
}
