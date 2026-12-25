// @ts-nocheck
import React, { useState } from "react";
import { ExternalLink, Loader2, X } from "lucide-react";
import { useAdminInviteCardQuery, useAdminInviteCardsQuery, useAdminInviteUploadsQuery } from "../../api/inviteAdminEndpoints.js";
import { coupleOf, isPhoto, isSong, kb, ownerOf, progress, tally, when } from "./inviteAdmin.js";

// Ops: what people do with the invitation studio. Cards: every card, live or a draft, and how far
// it got; open one to see everything on it. Uploads: every photo and song people put on a card.

const TONE = {
  live: "border-emerald-400/40 bg-emerald-500/10 text-emerald-200",
  hot: "border-amber-400/40 bg-amber-500/10 text-amber-200",
  warm: "border-sky-400/30 bg-sky-500/10 text-sky-200",
  cold: "border-white/10 bg-white/5 text-slate-400",
  off: "border-rose-400/30 bg-rose-500/10 text-rose-200",
};

const Pill = ({ tone, children }) => <span className={`inline-block rounded border px-1.5 py-0.5 text-[10px] font-bold ${TONE[tone]}`}>{children}</span>;

const Chips = ({ options, value, onChange }) => (
  <div className="flex flex-wrap gap-1.5">
    {options.map(([key, label]) => (
      <button key={key} type="button" onClick={() => onChange(key)}
        className={`rounded border px-2 py-1 text-[11px] font-bold ${value === key ? "border-purple-400/60 bg-purple-500/20 text-purple-100" : "border-white/10 bg-white/5 text-slate-400 hover:text-slate-200"}`}>
        {label}
      </button>
    ))}
  </div>
);

const Waiting = ({ label }) => <p className="flex items-center gap-2 text-[11px] text-slate-400"><Loader2 size={14} className="animate-spin" />{label}</p>;
const Failed = ({ error, what }) => <p className="text-[11px] text-rose-300">Could not load {what} ({error?.status || "?"}).</p>;

/** A photo opens full size in a new tab; a song plays in place. */
function FileTile({ file, showCard = false, onOpenCard }) {
  return (
    <figure className="overflow-hidden rounded-lg border border-white/10 bg-white/[0.02]">
      {isPhoto(file) ? (
        <a href={file.url} target="_blank" rel="noreferrer"><img src={file.url} alt="" loading="lazy" className="aspect-[3/4] w-full object-cover" /></a>
      ) : isSong(file) ? (
        <div className="flex aspect-[3/4] flex-col justify-center gap-2 p-2">
          <span className="text-center text-2xl">🎵</span>
          <audio controls preload="none" src={file.url} className="w-full" />
          <a href={file.url} target="_blank" rel="noreferrer" className="text-center text-[10px] text-purple-300 underline">Open / download</a>
        </div>
      ) : (
        <a href={file.url} target="_blank" rel="noreferrer" className="flex aspect-[3/4] items-center justify-center text-[11px] text-slate-400">{file.kind.toLowerCase()}</a>
      )}
      <figcaption className="space-y-0.5 p-2 text-[10px] text-slate-400">
        <div><b className="text-slate-200">{file.kind.toLowerCase()}</b> · {file.contentType.replace(/^(image|audio)\//, "")} · {kb(file.sizeBytes)}</div>
        <div>{when(file.createdAt)}</div>
        {showCard && (
          <button type="button" onClick={() => onOpenCard(file.invitationId)} className="text-left text-purple-300 underline">
            {coupleOf(file)}{file.cardStatus ? ` · ${file.cardStatus.toLowerCase()}` : ""}
          </button>
        )}
      </figcaption>
    </figure>
  );
}

/** One card opened: who made it, what they typed, their functions and files. */
function CardPanel({ id, onClose }) {
  const { data, isLoading, isError, error } = useAdminInviteCardQuery(id);
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60" onClick={onClose}>
      <aside className="h-full w-full max-w-2xl overflow-y-auto border-l border-white/10 bg-[#0d0b12] p-5" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-widest text-purple-300">Card</p>
            <h2 className="text-lg font-black text-slate-100">{data ? coupleOf(data.card) : "…"}</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded border border-white/10 p-1 text-slate-300"><X size={16} /></button>
        </div>
        {isLoading && <Waiting label="Loading the card" />}
        {isError && <Failed error={error} what="the card" />}
        {data && (() => {
          const c = data.card;
          const p = progress(c);
          return (
            <div className="space-y-4 text-[12px] text-slate-300">
              <div className="flex flex-wrap items-center gap-2">
                <Pill tone={p.tone}>{p.label}</Pill>
                <span className="text-slate-500">{c.templateCode}{c.palette ? ` · ${c.palette}` : ""}{c.plan ? ` · paid ${c.plan}` : " · free"}</span>
                {c.url && <a href={c.url} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-purple-300 underline">Open live card <ExternalLink size={12} /></a>}
              </div>
              <dl className="grid grid-cols-[110px_1fr] gap-x-3 gap-y-1">
                <dt className="text-slate-500">Made by</dt><dd>{ownerOf(c.owner)}</dd>
                <dt className="text-slate-500">Started</dt><dd>{when(c.createdAt)} · last change {when(c.updatedAt)}</dd>
                {c.publishedAt && (<><dt className="text-slate-500">Published</dt><dd>{when(c.publishedAt)}</dd></>)}
                <dt className="text-slate-500">City</dt><dd>{c.weddingCity || "—"}</dd>
                <dt className="text-slate-500">Languages</dt><dd>{data.languages.join(", ") || "—"}</dd>
                <dt className="text-slate-500">Guests</dt><dd>{c.guests}</dd>
                <dt className="text-slate-500">AI songs made</dt><dd>{c.aiSongsMade}</dd>
                {data.hashtag && (<><dt className="text-slate-500">Hashtag</dt><dd>{data.hashtag}</dd></>)}
              </dl>
              {(data.brideFamily.length > 0 || data.groomFamily.length > 0) && (
                <div>
                  <p className="mb-1 text-[10px] font-extrabold uppercase tracking-wide text-slate-500">Families</p>
                  {[...data.brideFamily, ...data.groomFamily].map((f, i) => <p key={i}>{f.relation} {f.name}</p>)}
                </div>
              )}
              {data.story && (<div><p className="mb-1 text-[10px] font-extrabold uppercase tracking-wide text-slate-500">Story</p><p className="whitespace-pre-line">{data.story}</p></div>)}
              <div>
                <p className="mb-1 text-[10px] font-extrabold uppercase tracking-wide text-slate-500">Functions ({data.events.length})</p>
                {data.events.length === 0 && <p className="text-slate-500">None yet.</p>}
                {data.events.map((e) => (
                  <p key={e.id}><b>{e.title}</b> · {when(e.startsAt)}{e.venueName ? ` · ${e.venueName}` : ""}{e.venueAddress ? `, ${e.venueAddress}` : ""}</p>
                ))}
              </div>
              <div>
                <p className="mb-2 text-[10px] font-extrabold uppercase tracking-wide text-slate-500">Files ({data.files.length})</p>
                {data.files.length === 0 && <p className="text-slate-500">No photos or songs.</p>}
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{data.files.map((f) => <FileTile key={f.id} file={f} />)}</div>
              </div>
            </div>
          );
        })()}
      </aside>
    </div>
  );
}

/** Every card, newest first, with how far it got. */
export function InviteCardsTab() {
  const [status, setStatus] = useState("ALL");
  const [open, setOpen] = useState(null);
  const { data: cards = [], isLoading, isError, error, refetch, isFetching } = useAdminInviteCardsQuery(status);
  const t = tally(cards);
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Chips value={status} onChange={setStatus} options={[["ALL", "All cards"], ["PUBLISHED", "Live"], ["DRAFT", "Drafts"]]} />
        <button type="button" onClick={refetch} className="rounded border border-white/10 bg-white/5 px-2 py-1 text-[11px] text-slate-300">{isFetching ? "Loading…" : "Reload"}</button>
      </div>
      <p className="text-[11px] text-slate-400">
        {t.total} cards · {t.live} live · {t.named} with names · {t.withPhotos} with photos · {t.withSong} with a song. Newest first, up to 300.
      </p>
      {isLoading && <Waiting label="Loading cards" />}
      {isError && <Failed error={error} what="cards" />}
      {!isLoading && !isError && (
        <div className="overflow-x-auto rounded-lg border border-white/10">
          <table className="w-full text-[11px]">
            <thead className="bg-white/[0.03] text-left text-[10px] uppercase tracking-wide text-slate-500">
              <tr><th className="px-2 py-2">Started</th><th className="px-2">Couple</th><th className="px-2">How far</th><th className="px-2">Design</th>
                <th className="px-2 text-right">Functions</th><th className="px-2 text-right">Photos</th><th className="px-2 text-right">Songs</th><th className="px-2 text-right">Guests</th>
                <th className="px-2">Made by</th><th className="px-2">Link</th></tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {cards.map((c) => {
                const p = progress(c);
                return (
                  <tr key={c.id} onClick={() => setOpen(c.id)} className="cursor-pointer text-slate-300 hover:bg-white/[0.03]">
                    <td className="whitespace-nowrap px-2 py-2 text-slate-400">{when(c.createdAt)}</td>
                    <td className="px-2 font-bold text-slate-100">{coupleOf(c)}</td>
                    <td className="px-2"><Pill tone={p.tone}>{p.label}</Pill></td>
                    <td className="px-2 text-slate-400">{c.templateCode}</td>
                    <td className="px-2 text-right">{c.functions}</td>
                    <td className="px-2 text-right">{c.photos}</td>
                    <td className="px-2 text-right">{c.songs}{c.aiSongsMade ? ` (${c.aiSongsMade} AI)` : ""}</td>
                    <td className="px-2 text-right">{c.guests}</td>
                    <td className="px-2 text-slate-400">{ownerOf(c.owner)}</td>
                    <td className="px-2">{c.url ? <a href={c.url} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} className="text-purple-300 underline">Open</a> : <span className="text-slate-600">—</span>}</td>
                  </tr>
                );
              })}
              {cards.length === 0 && <tr><td colSpan={10} className="px-2 py-6 text-center text-slate-500">No cards.</td></tr>}
            </tbody>
          </table>
        </div>
      )}
      {open && <CardPanel id={open} onClose={() => setOpen(null)} />}
    </section>
  );
}

/** Every photo and song people put on a card, newest first. */
export function InviteUploadsTab() {
  const [kind, setKind] = useState("ALL");
  const [open, setOpen] = useState(null);
  const { data: files = [], isLoading, isError, error, refetch, isFetching } = useAdminInviteUploadsQuery(kind);
  const shown = kind === "PHOTOS" ? files.filter(isPhoto) : files;
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Chips value={kind} onChange={setKind} options={[["ALL", "Everything"], ["PHOTOS", "Photos"], ["MUSIC", "Songs"]]} />
        <button type="button" onClick={refetch} className="rounded border border-white/10 bg-white/5 px-2 py-1 text-[11px] text-slate-300">{isFetching ? "Loading…" : "Reload"}</button>
      </div>
      <p className="text-[11px] text-slate-400">
        {shown.filter(isPhoto).length} photos · {shown.filter(isSong).length} songs. Newest first, up to 300. Click a photo for full size; a card name opens that card.
        These are customers' private files: look, don't share.
      </p>
      {isLoading && <Waiting label="Loading uploads" />}
      {isError && <Failed error={error} what="uploads" />}
      {!isLoading && !isError && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {shown.map((f) => <FileTile key={f.id} file={f} showCard onOpenCard={setOpen} />)}
          {shown.length === 0 && <p className="col-span-full py-6 text-center text-[11px] text-slate-500">Nothing uploaded yet.</p>}
        </div>
      )}
      {open && <CardPanel id={open} onClose={() => setOpen(null)} />}
    </section>
  );
}
