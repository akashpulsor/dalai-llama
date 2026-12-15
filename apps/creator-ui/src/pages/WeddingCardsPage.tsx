// Invitations (/wedding-cards): the wedding invitation studio, right here in the creator app. No
// iframe: the studio is rendered natively and calls the studio API with this app's own sign-in.
// - Creator: couples who asked for a creator, cards made for their own clients, the designs link to
//   share, and the AI wedding video quote. The couple always pays and publishes.
// - Couple (wedding mode, came from the wedding page): their own invitation; they pay and publish.
import React, { useCallback, useMemo, useState } from "react";
import WeddingVideoQuote from "../components/invitations/WeddingVideoQuote.jsx";
import { clearPendingDesign, isWeddingMode, pendingDesign } from "../appMode.js";
import { createInvitesClient, StudioRole, toInvitesError } from "../features/invites/api.js";
import type { InvitesClient } from "../features/invites/api.js";
import { useStudioBoot } from "../features/invites/boot.js";
import type { BootState, StudioData } from "../features/invites/boot.js";
import { EmailCodeState, ErrorState, LoadingState } from "../features/invites/StudioStates.js";
import StudioApp from "../features/invites/studio/StudioApp.jsx";

/** What the AI wedding video quote is filled in with (WeddingVideoQuote's `card`). */
export interface QuoteCard {
  bride?: string;
  groom?: string;
  city?: string;
  date?: string;
  functions?: string;
}

export interface PendingDesign {
  code: string;
  palette: string | null;
  via: string | null;
}

export interface WeddingCardsViewProps {
  client: InvitesClient;
  state: BootState;
  onRetry: () => void;
  update: (change: (data: StudioData) => StudioData) => void;
  onQuoteVideo: (card: QuoteCard) => void;
  /** Couples whose email has invitations waiting. */
  onEmailCode?: (code: string) => void;
  pendingDesign?: PendingDesign | null;
  onPendingDone?: () => void;
}

/** The page for one boot state: loading, error (Retry), a couple's email check, or the studio
 * (whose home shows "No invitations yet" with a create button when there are none). */
export function WeddingCardsView({
  client, state, onRetry, update, onQuoteVideo, onEmailCode, pendingDesign: pending, onPendingDone,
}: WeddingCardsViewProps): React.JSX.Element {
  const creator = client.role === StudioRole.CREATOR;
  const [codeSent, setCodeSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [codeError, setCodeError] = useState("");
  const sendCode = () => {
    setSending(true);
    setCodeError("");
    client.mailCoupleCode()
      .then(() => setCodeSent(true), (e: unknown) => setCodeError(toInvitesError(e).message))
      .finally(() => setSending(false));
  };

  return (
    <div className={creator ? "flex flex-col gap-3 p-3 sm:p-4" : "flex flex-col"}>
      {creator && (
        <>
          <div className="hidden flex-wrap items-center justify-between gap-2 sm:flex">
            <div>
              <h1 className="text-xl font-semibold text-white">Wedding cards</h1>
              <p className="text-sm text-slate-400">Take a couple's request, or start a card for your own client and hand it over. The couple pays and publishes.</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3">
            <p className="text-sm text-slate-300">
              <b className="text-white">AI wedding video</b> for a couple: quote it and send the pay link. Open a card and use its Video tab to fill in their details.
            </p>
            <button type="button" onClick={() => onQuoteVideo({})}
                    className="rounded-lg bg-purple-600 px-3 py-2 text-sm font-bold text-white hover:bg-purple-700">
              Quote &amp; send pay link
            </button>
          </div>
        </>
      )}
      {state.kind === "loading" && <LoadingState />}
      {state.kind === "error" && <ErrorState message={state.message} onRetry={onRetry} />}
      {state.kind === "needsEmailCode" && (
        <EmailCodeState message={state.message} sending={sending} sent={codeSent} onSend={sendCode}
                        onSubmit={(code) => onEmailCode?.(code)} error={codeError} />
      )}
      {state.kind === "ready" && (
        <StudioApp client={client} data={state.data} update={update} pendingDesign={pending ?? null}
                   onPendingDone={onPendingDone} onQuoteVideo={onQuoteVideo} />
      )}
    </div>
  );
}

export default function WeddingCardsPage(): React.JSX.Element {
  const role = isWeddingMode() ? StudioRole.COUPLE : StudioRole.CREATOR;
  const client = useMemo(() => createInvitesClient(role), [role]);
  const { state, reload, update } = useStudioBoot(client);
  const [quote, setQuote] = useState<QuoteCard | null>(null);
  const [pending, setPending] = useState<PendingDesign | null>(() => (role === StudioRole.COUPLE ? pendingDesign() : null));
  const pendingDone = useCallback(() => { clearPendingDesign(); setPending(null); }, []);

  return (
    <>
      <WeddingCardsView client={client} state={state} onRetry={() => reload()} update={update}
                        onQuoteVideo={setQuote} onEmailCode={(code) => reload(code)}
                        pendingDesign={pending} onPendingDone={pendingDone} />
      {quote && <WeddingVideoQuote card={quote} onClose={() => setQuote(null)} />}
    </>
  );
}
