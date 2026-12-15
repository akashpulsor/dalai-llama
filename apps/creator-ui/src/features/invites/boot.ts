// What the Invitations page loads before showing anything: who is signed in to the studio, their
// cards, the designs and the prices. One attempt, bounded in time: it ends ready, or with an
// error the page shows with a Retry button. Never a spinner that runs forever.
import { useCallback, useEffect, useRef, useState } from "react";
import type { InvitesClient } from "./api.js";
import { StudioRole, toInvitesError } from "./api.js";
import type { AccountView, InvitationSummaryView, InvitesError, PricingView, TemplateView } from "./types.js";
import { InvitesErrorCode, TemplateKind } from "./types.js";

/** The whole boot gives up after this, even if a request (or the token refresh before it) hangs. */
export const BOOT_TIMEOUT_MS = 25_000;

export interface StudioData {
  account: AccountView;
  invitations: InvitationSummaryView[];
  templates: TemplateView[];
  /** Prices are shown where known; the studio still works without them. */
  pricing: PricingView | null;
}

export type BootState =
  | { kind: "loading" }
  | { kind: "ready"; data: StudioData }
  /** A couple whose email has invitations waiting: they prove it with a mailed code first. */
  | { kind: "needsEmailCode"; message: string }
  | { kind: "error"; message: string };

export function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject({
      status: 0,
      code: InvitesErrorCode.TIMEOUT,
      message: "Your invitations are taking too long to load. Check your connection and try again.",
    } satisfies InvitesError), ms);
    promise.then(
      (value) => { clearTimeout(timer); resolve(value); },
      (error: unknown) => { clearTimeout(timer); reject(error); },
    );
  });
}

/** Loads everything the page needs. A couple links their sign-in first (emailCode when asked). */
export async function loadStudio(client: InvitesClient, emailCode?: string): Promise<StudioData> {
  const account = client.role === StudioRole.COUPLE ? await client.linkCouple(emailCode) : await client.account();
  const [invitations, templates, pricing] = await Promise.all([
    client.list(),
    client.templates(TemplateKind.INVITATION),
    client.pricing().catch(() => null),
  ]);
  return { account, invitations, templates, pricing };
}

/** One boot outcome as page state. */
export function bootStateFor(error: unknown): BootState {
  const e = toInvitesError(error);
  if (e.code === InvitesErrorCode.NEEDS_EMAIL_CODE) return { kind: "needsEmailCode", message: e.message };
  if (e.code === InvitesErrorCode.TIMEOUT) {
    return { kind: "error", message: (error as InvitesError).message };
  }
  return { kind: "error", message: e.status === 0 ? e.message : `Couldn't load your invitations. ${e.message}` };
}

export interface StudioBoot {
  state: BootState;
  /** Load again (Retry, or with the mailed code). */
  reload: (emailCode?: string) => void;
  /** Keep the loaded data in step after a change (a new card, a deleted draft). */
  update: (change: (data: StudioData) => StudioData) => void;
}

export function useStudioBoot(client: InvitesClient, timeoutMs: number = BOOT_TIMEOUT_MS): StudioBoot {
  const [state, setState] = useState<BootState>({ kind: "loading" });
  // Only the latest attempt may set state: an older one that finishes late (Retry pressed, or the
  // page left and opened again) is ignored, as is anything after the page is gone.
  const attempt = useRef(0);

  const reload = useCallback((emailCode?: string) => {
    const mine = ++attempt.current;
    setState({ kind: "loading" });
    withTimeout(loadStudio(client, emailCode), timeoutMs).then(
      (data) => { if (attempt.current === mine) setState({ kind: "ready", data }); },
      (error: unknown) => { if (attempt.current === mine) setState(bootStateFor(error)); },
    );
  }, [client, timeoutMs]);

  useEffect(() => {
    reload();
    return () => { attempt.current += 1; };
  }, [reload]);

  const update = useCallback((change: (data: StudioData) => StudioData) => {
    setState((s) => (s.kind === "ready" ? { kind: "ready", data: change(s.data) } : s));
  }, []);

  return { state, reload, update };
}
