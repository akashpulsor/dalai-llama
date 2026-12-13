// @ts-nocheck
import React, { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { useMailCoupleCodeMutation, useOpenCoupleStudioMutation, useOpenInvitationStudioMutation } from "../api/invitationEndpoints.js";
import { isWeddingMode } from "../appMode.js";

const STUDIO_URL = import.meta.env?.VITE_INVITE_STUDIO_URL || "https://dalaillama.in/invite-studio";

/** Wedding cards, in the invitation studio (dalaillama.in/invite-studio) embedded here. The studio
 * session travels in the URL fragment, which never reaches a server. Nothing here touches video
 * projects.
 * - Creator: couples who ask for a creator, and cards a creator makes for their own clients. The
 *   couple always pays and publishes.
 * - Couple (wedding mode, came from the wedding page): their own invitation; they pay and publish. */
export default function WeddingCardsPage() {
  return isWeddingMode() ? <CoupleStudio /> : <CreatorStudio />;
}

/** Creator: title and a framed studio from sm up. Couple (bare): the studio fills the window under
 * the top bar on every screen; the top bar already says what this is. */
function Frame({ title, intro, src, isLoading, isError, bare = false, children }) {
  const status = "p-4";
  return (
    <div className={bare ? "flex flex-col" : "flex h-full flex-col gap-3 sm:min-h-[calc(100dvh-4rem)] sm:p-4"}>
      {!bare && (
        <div className="hidden flex-wrap items-center justify-between gap-2 sm:flex">
          <div>
            <h1 className="text-xl font-semibold text-white">{title}</h1>
            <p className="text-sm text-slate-400">{intro}</p>
          </div>
        </div>
      )}
      {isLoading && <p className={`flex items-center gap-2 text-slate-400 ${status}`}><Loader2 size={16} className="animate-spin" /> Opening the studio…</p>}
      {isError && <p className={`text-rose-300 ${status}`}>The wedding card studio couldn't open. Try again in a moment.</p>}
      {children}
      {src && (
        <iframe title="Wedding card studio" src={src} allow="clipboard-write; payment"
                className={bare
                  ? "block h-[calc(100dvh-3.5rem)] w-full bg-[#000104]"
                  : "block h-[calc(100dvh-8.5rem)] w-full shrink-0 bg-[#000104] sm:h-auto sm:min-h-[75dvh] sm:flex-1 sm:rounded-2xl sm:border sm:border-white/10"} />
      )}
    </div>
  );
}

const WEDDING_VIDEO_BRIEF =
  "AI wedding invitation video for my client couple, made from their photos: names, wedding date and functions, "
  + "warm Indian wedding mood, to share on WhatsApp and play on their invitation card.";

/** Charging the couple uses the same brief flow as any AI video: the brief page shows the tool cost,
 * your margin and the price, and gives the pay link the client funds by Razorpay. */
function ChargeClient() {
  const navigate = useNavigate();
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3">
      <p className="text-sm text-slate-300">
        <b className="text-white">Charge your client</b> for an AI wedding video or a token amount: same brief, quote and pay link as your AI videos.
      </p>
      <button type="button" onClick={() => navigate(`/?brief=${encodeURIComponent(WEDDING_VIDEO_BRIEF)}`)}
              className="rounded-lg bg-purple-600 px-3 py-2 text-sm font-bold text-white hover:bg-purple-700">
        Quote &amp; send pay link
      </button>
    </div>
  );
}

function CreatorStudio() {
  const user = useSelector((state) => state.auth?.user);
  const [openStudio, { isLoading, isError }] = useOpenInvitationStudioMutation();
  const [src, setSrc] = useState("");

  useEffect(() => {
    openStudio(user?.name || "").unwrap()
      .then((s) => setSrc(`${STUDIO_URL}#cs=${encodeURIComponent(s.token)}`))
      .catch(() => {});
  }, [openStudio, user?.name]);

  return (
    <Frame title="Wedding cards" intro="Take a couple's request, or start a card for your own client and hand it over. The couple pays and publishes."
           src={src} isLoading={isLoading} isError={isError}>
      <ChargeClient />
    </Frame>
  );
}

function CoupleStudio() {
  const [openStudio, { isLoading }] = useOpenCoupleStudioMutation();
  const [mailCode, mailState] = useMailCoupleCodeMutation();
  const [src, setSrc] = useState("");
  const [waiting, setWaiting] = useState("");
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");

  const open = (emailCode) => {
    setError("");
    return openStudio(emailCode).unwrap()
      .then((s) => { setWaiting(""); setSrc(`${STUDIO_URL}#ss=${encodeURIComponent(s.token)}`); })
      .catch((e) => {
        if ((e?.code ?? e?.data?.code) === "NEEDS_EMAIL_CODE") setWaiting(e.message ?? e.data?.message);
        else setError(e?.message || e?.data?.message || "The wedding card studio couldn't open. Try again in a moment.");
      });
  };
  useEffect(() => { open(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Frame bare src={src} isLoading={isLoading && !waiting}>
      {error && <p className="p-4 text-rose-300">{error}</p>}
      {waiting && (
        <div className="m-4 max-w-md space-y-3 rounded-2xl bg-white/[0.04] p-5 ring-1 ring-white/10">
          <h2 className="text-lg font-bold text-white">Your invitations are waiting</h2>
          <p className="text-sm text-slate-400">{waiting}</p>
          {!sent ? (
            <button type="button" disabled={mailState.isLoading}
                    onClick={() => mailCode().unwrap().then(() => setSent(true)).catch((e) => setError(e?.message || e?.data?.message || "Couldn't send the code."))}
                    className="w-full rounded-lg bg-purple-600 py-2.5 text-sm font-bold text-white hover:bg-purple-700 disabled:opacity-50">
              {mailState.isLoading ? "Sending…" : "Email me the code"}
            </button>
          ) : (
            <form onSubmit={(e) => { e.preventDefault(); open(code); }} className="space-y-3">
              <input inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value)} required maxLength={6}
                     placeholder="6-digit code" className="w-full rounded-lg border border-white/10 bg-white/[0.06] px-3 py-2.5 text-sm font-semibold text-white outline-none focus:border-purple-400/60" />
              <button disabled={isLoading} className="w-full rounded-lg bg-purple-600 py-2.5 text-sm font-bold text-white hover:bg-purple-700 disabled:opacity-50">
                {isLoading ? "Checking…" : "Open my invitations"}
              </button>
            </form>
          )}
        </div>
      )}
    </Frame>
  );
}
