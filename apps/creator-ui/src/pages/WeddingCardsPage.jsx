// @ts-nocheck
import React, { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { ExternalLink, Loader2 } from "lucide-react";
import { useOpenInvitationStudioMutation } from "../api/invitationEndpoints.js";

const STUDIO_URL = "https://dalaillama.in/invite-studio";

/** Wedding cards: couples who ask for a creator, and cards a creator makes for their own clients.
 * The invitation studio opens here signed in as this creator (the session travels in the URL
 * fragment, which never reaches a server). The couple always pays and publishes. Nothing here
 * touches video projects. */
export default function WeddingCardsPage() {
  const user = useSelector((state) => state.auth?.user);
  const [openStudio, { isLoading, isError }] = useOpenInvitationStudioMutation();
  const [src, setSrc] = useState("");

  useEffect(() => {
    openStudio(user?.name || "").unwrap()
      .then((s) => setSrc(`${STUDIO_URL}#cs=${encodeURIComponent(s.token)}`))
      .catch(() => {});
  }, [openStudio, user?.name]);

  return (
    <div className="flex h-full min-h-[calc(100dvh-4rem)] flex-col gap-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold text-white">Wedding cards</h1>
          <p className="text-sm text-slate-400">Take a couple's request, or start a card for your own client and hand it over. The couple pays and publishes.</p>
        </div>
        {src && <a href={src} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-sm text-purple-300 hover:text-purple-200">Open full screen <ExternalLink size={14} /></a>}
      </div>
      {isLoading && <p className="flex items-center gap-2 text-slate-400"><Loader2 size={16} className="animate-spin" /> Opening the studio…</p>}
      {isError && <p className="text-rose-300">The wedding card studio couldn't open. Try again in a moment.</p>}
      {src && <iframe title="Wedding card studio" src={src} className="w-full flex-1 rounded-2xl border border-white/10 bg-white" style={{ minHeight: "75dvh" }} allow="clipboard-write; payment" />}
    </div>
  );
}
