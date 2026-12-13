// @ts-nocheck
import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { X, Copy, Check } from "lucide-react";
import { useCreateProjectRequirementMutation } from "../../api/creatorEndpoints.js";
import { PLATFORMS, platformDirection, weddingVideoBrief } from "./weddingVideoBrief.js";

const DURATIONS = [30, 45, 60, 90];
const LANGUAGES = ["English", "Hindi", "Hinglish"];

const chip = (on) =>
  `rounded-full px-3 py-1.5 text-xs font-semibold ring-1 transition ${on ? "bg-purple-600 text-white ring-purple-500" : "bg-white/[0.04] text-slate-300 ring-white/10 hover:bg-white/10"}`;
const input = "w-full rounded-lg border border-white/10 bg-black/40 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-purple-500 focus:outline-none";

/** Quote a couple an AI wedding video: the card's details are filled in, the creator picks where it
 * will be posted and how long, and gets the same brief + pay link as any AI video. */
export default function WeddingVideoQuote({ card, onClose }) {
  const navigate = useNavigate();
  const [create, { isLoading }] = useCreateProjectRequirementMutation();
  const [f, setF] = useState({
    bride: card?.bride || "", groom: card?.groom || "", date: card?.date || "", city: card?.city || "",
    functions: card?.functions || "", notes: "",
  });
  const [platforms, setPlatforms] = useState(["WhatsApp status", "Instagram Reel"]);
  const [duration, setDuration] = useState(45);
  const [languages, setLanguages] = useState(["Hindi", "English"]);
  const [done, setDone] = useState(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const toggle = (list, setList, v) => setList(list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (!platforms.length) { setError("Pick at least one platform."); return; }
    try {
      const r = await create({
        briefText: weddingVideoBrief({ ...f, platforms }),
        targetAudience: "Wedding guests: family and friends",
        campaignDirection: platformDirection(platforms),
        durationSeconds: duration,
        languages: languages.length ? languages : ["English"],
      }).unwrap();
      setDone({ id: r.id, link: r.shareToken ? `${window.location.origin}/brief/${r.shareToken}` : "" });
    } catch (err) {
      setError(err?.message || "Couldn't create the quote. Try again.");
    }
  };
  const copy = () => navigator.clipboard?.writeText(done.link).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); });
  const wa = done?.link && `https://wa.me/?text=${encodeURIComponent(`Your AI wedding video: see the plan, send your photos and pay here: ${done.link}`)}`;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 sm:items-center sm:p-4" role="dialog" aria-label="Quote an AI wedding video">
      <div className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-[#0b0d14] p-5 ring-1 ring-white/10 sm:rounded-2xl">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-white">AI wedding video: quote &amp; pay link</h2>
            <p className="text-xs text-slate-400">One complete film. The couple sees the plan, sends photos and pays on the link.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-1 text-slate-400 hover:bg-white/10"><X size={18} /></button>
        </div>

        {done ? (
          <div className="space-y-3">
            <p className="text-sm font-semibold text-emerald-300">Quote ready. Send this link to the couple.</p>
            <div className="flex items-center gap-2 rounded-lg bg-black/40 p-2 ring-1 ring-white/10">
              <span className="min-w-0 flex-1 truncate text-xs text-purple-300">{done.link}</span>
              <button type="button" onClick={copy} className="flex items-center gap-1 rounded-md bg-white/10 px-2 py-1 text-xs text-white">{copied ? <Check size={12} /> : <Copy size={12} />}{copied ? "Copied" : "Copy"}</button>
            </div>
            <div className="flex gap-2">
              {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className="flex-1 rounded-lg bg-emerald-600 py-2 text-center text-sm font-bold text-white">Send on WhatsApp</a>}
              <button type="button" onClick={() => navigate(`/requirements/${done.id}`)} className="flex-1 rounded-lg bg-purple-600 py-2 text-sm font-bold text-white">Set your price →</button>
            </div>
            <p className="text-xs text-slate-500">On "Set your price" you see the AI cost; your margin is your price minus that.</p>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <input className={input} placeholder="Bride's name" value={f.bride} onChange={set("bride")} maxLength={80} />
              <input className={input} placeholder="Groom's name" value={f.groom} onChange={set("groom")} maxLength={80} />
              <input className={input} placeholder="Wedding date" value={f.date} onChange={set("date")} maxLength={60} />
              <input className={input} placeholder="City" value={f.city} onChange={set("city")} maxLength={60} />
            </div>
            <input className={input} placeholder="Functions (Haldi, Mehndi, Wedding…)" value={f.functions} onChange={set("functions")} maxLength={300} />
            <div>
              <p className="mb-1.5 text-xs font-semibold text-slate-300">Where will they post it?</p>
              <div className="flex flex-wrap gap-1.5">
                {PLATFORMS.map(([p, shape]) => (
                  <button key={p} type="button" className={chip(platforms.includes(p))} onClick={() => toggle(platforms, setPlatforms, p)} title={shape}>{p}</button>
                ))}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <div>
                <p className="mb-1.5 text-xs font-semibold text-slate-300">Length</p>
                <div className="flex gap-1.5">{DURATIONS.map((d) => <button key={d} type="button" className={chip(duration === d)} onClick={() => setDuration(d)}>{d}s</button>)}</div>
              </div>
              <div>
                <p className="mb-1.5 text-xs font-semibold text-slate-300">Language</p>
                <div className="flex gap-1.5">{LANGUAGES.map((l) => <button key={l} type="button" className={chip(languages.includes(l))} onClick={() => toggle(languages, setLanguages, l)}>{l}</button>)}</div>
              </div>
            </div>
            <textarea className={input} rows={2} placeholder="Anything special? (song mood, how they met…)" value={f.notes} onChange={set("notes")} maxLength={500} />
            {error && <p className="text-sm text-rose-300">{error}</p>}
            <button type="submit" disabled={isLoading} className="w-full rounded-lg bg-purple-600 py-2.5 text-sm font-bold text-white hover:bg-purple-700 disabled:opacity-50">
              {isLoading ? "Creating…" : "Create quote & pay link"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
