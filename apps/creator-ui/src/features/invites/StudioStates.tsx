// The Invitations page's own states, apart from the studio itself: loading, nothing yet, and
// something went wrong (with Retry). Plain props, no data fetching, so they render the same in
// the page and in tests.
import React from "react";

const panel = "mx-auto my-6 flex w-full max-w-md flex-col items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.03] px-6 py-8 text-center";
const primary = "rounded-lg bg-purple-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-purple-700 disabled:opacity-50";

export function LoadingState(): React.JSX.Element {
  return (
    <div className={panel} role="status" aria-live="polite">
      <span className="h-6 w-6 animate-spin rounded-full border-2 border-purple-400 border-t-transparent" aria-hidden="true" />
      <p className="text-sm text-slate-300">Loading your invitations…</p>
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }): React.JSX.Element {
  return (
    <div className={panel} role="alert">
      <h2 className="text-lg font-semibold text-white">Your invitations didn't load</h2>
      <p className="text-sm text-slate-400">{message}</p>
      <button type="button" className={primary} onClick={onRetry}>Retry</button>
    </div>
  );
}

export function EmptyState({ onCreate, creator }: { onCreate: () => void; creator: boolean }): React.JSX.Element {
  return (
    <div className="st-empty" data-testid="invitations-empty">
      <h3>No invitations yet</h3>
      <p className="st-muted">
        {creator
          ? "Start a card for a client, or share your designs link so a couple can pick one. It's free to build; the couple pays when they publish."
          : "Start with a design. It's free to build and preview; you pay only when you publish."}
      </p>
      <button type="button" className="st-primary" onClick={onCreate}>+ Create an invitation</button>
    </div>
  );
}

/** A couple whose email already has invitations waiting proves the email is theirs. */
export function EmailCodeState({ message, sending, sent, onSend, onSubmit, error }: {
  message: string;
  sending: boolean;
  sent: boolean;
  onSend: () => void;
  onSubmit: (code: string) => void;
  error: string;
}): React.JSX.Element {
  const [code, setCode] = React.useState("");
  return (
    <div className={panel}>
      <h2 className="text-lg font-bold text-white">Your invitations are waiting</h2>
      <p className="text-sm text-slate-400">{message}</p>
      {!sent ? (
        <button type="button" className={`${primary} w-full`} disabled={sending} onClick={onSend}>
          {sending ? "Sending…" : "Email me the code"}
        </button>
      ) : (
        <form className="flex w-full flex-col gap-3" onSubmit={(e) => { e.preventDefault(); onSubmit(code); }}>
          <input inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value)} required maxLength={6}
                 placeholder="6-digit code" aria-label="Code from the email"
                 className="w-full rounded-lg border border-white/10 bg-white/[0.06] px-3 py-2.5 text-base font-semibold text-white outline-none focus:border-purple-400/60" />
          <button className={`${primary} w-full`}>Open my invitations</button>
        </form>
      )}
      {error && <p className="text-sm text-rose-300" role="alert">{error}</p>}
    </div>
  );
}
