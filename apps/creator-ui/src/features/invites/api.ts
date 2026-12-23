// The invitation studio's API for the creator app. Every call goes through the shared RTK Query
// client (@dalaillama/shared-store), so it carries the same Keycloak token, refresh and sign-in
// redirect as /tenants/me and the billing wallet. The studio answers the creator app on
// /v1/invites/studio (as a creator) and /v1/invites/couple-studio (as a couple, wedding mode); the
// account comes from the verified token on the server. No studio session, no X-Invite-Session.
import type { ThunkDispatch, UnknownAction } from "@reduxjs/toolkit";
import store, { api as sharedApi } from "@dalaillama/shared-store";
import { platformUrl } from "../../api/creatorEndpoints.js";
import type {
  AccountRelation, AccountView, CheckoutView, CodeSentView, CreateInvitationRequest, CreatorRequestView, EventRequest,
  EventRsvpSummary, EventView, GroupRequest, GroupView, GuestRequest, GuestView, HandleCheckView, InvitationSummaryView,
  CardSongView, InvitationView, InvitesError, MediaKind, MediaView, OpenRequestView, PaymentPurpose,
  PaymentResultView, PortraitJobView, PricingView, TemplateKind, TemplateView, UpdateInvitationRequest, Uuid,
  VideoJobView, WalletView, CardPlan, CardCaption, CardVideoView,
} from "./types.js";

/** Who the creator app is in the studio. */
export const StudioRole = { CREATOR: "creator", COUPLE: "couple" } as const;
export type StudioRole = (typeof StudioRole)[keyof typeof StudioRole];

const STUDIO_BASE: Record<StudioRole, string> = {
  creator: "/invites/studio",
  couple: "/invites/couple-studio",
};
/** Templates and prices need no sign-in. */
const PUBLIC_BASE = "/public/invites";

type HttpMethod = "GET" | "POST" | "PUT" | "DELETE";

/** Every request waits at most this long, so nothing in the studio spins forever. */
export const DEFAULT_TIMEOUT_MS = 20_000;
const UPLOAD_TIMEOUT_MS = 90_000;
const PAYMENT_TIMEOUT_MS = 45_000;

export interface InvitesRequest {
  path: string;
  method: HttpMethod;
  body?: object | FormData;
  /** CSV export answers text/csv. */
  text?: boolean;
  timeoutMs?: number;
}

/** Sends one request through the shared client; rejects with an {@link InvitesError}. */
export type Transport = (request: InvitesRequest) => Promise<unknown>;

// One generic mutation on the shared API slice: mutations are never cached, which suits the
// studio's own state, and every request still goes through the shared base query.
const transportApi = sharedApi.injectEndpoints({
  endpoints: (builder) => ({
    invitesRequest: builder.mutation({
      query: (r: InvitesRequest) => ({
        url: platformUrl(r.path),
        method: r.method,
        body: r.body,
        timeout: r.timeoutMs ?? DEFAULT_TIMEOUT_MS,
        ...(r.text ? { responseHandler: "text" } : {}),
      }),
    }),
  }),
  overrideExisting: false,
});

/** The shared client's errors, made into one shape the studio can show. */
export function toInvitesError(error: unknown): InvitesError {
  const e = (typeof error === "object" && error !== null ? error : {}) as Partial<InvitesError>;
  const status = typeof e.status === "number" ? e.status : 0;
  const code = typeof e.code === "string" ? e.code : undefined;
  // Status 0: no answer at all (offline, timed out, blocked); the shared client's text for that is unhelpful.
  const message = status === 0 || !e.message
    ? "Couldn't reach the server. Check your connection and try again."
    : e.message;
  return { status, message, ...(code ? { code } : {}) };
}

// The shared store is typed as plain Redux (JS); it has the thunk middleware, as every RTK store does.
const dispatch = store.dispatch as ThunkDispatch<unknown, unknown, UnknownAction>;

export const sharedTransport: Transport = async (request) => {
  const pending = dispatch(transportApi.endpoints.invitesRequest.initiate(request));
  try {
    return await pending.unwrap();
  } catch (error) {
    throw toInvitesError(error);
  } finally {
    pending.reset(); // don't keep every studio call in the store
  }
};

export interface InvitesClient {
  role: StudioRole;
  account(): Promise<AccountView>;
  updateAccount(name: string | null, phone: string, relation?: AccountRelation | null): Promise<AccountView>;
  /** Couples only: link this sign-in to their studio account (409 NEEDS_EMAIL_CODE with proof needed). */
  linkCouple(emailCode?: string): Promise<AccountView>;
  mailCoupleCode(): Promise<CodeSentView>;

  templates(kind: TemplateKind): Promise<TemplateView[]>;
  pricing(): Promise<PricingView>;

  list(): Promise<InvitationSummaryView[]>;
  create(request: CreateInvitationRequest): Promise<InvitationView>;
  get(id: Uuid): Promise<InvitationView>;
  update(id: Uuid, patch: UpdateInvitationRequest): Promise<InvitationView>;
  remove(id: Uuid): Promise<null>;

  addEvent(id: Uuid, event: EventRequest): Promise<EventView>;
  reorderEvents(id: Uuid, eventIds: Uuid[]): Promise<EventView[]>;
  deleteEvent(id: Uuid, eventId: Uuid): Promise<null>;

  createGroup(id: Uuid, group: GroupRequest): Promise<GroupView>;
  deleteGroup(id: Uuid, groupId: Uuid): Promise<null>;
  guests(id: Uuid): Promise<GuestView[]>;
  addGuests(id: Uuid, guests: GuestRequest[]): Promise<GuestView[]>;
  importCsv(id: Uuid, csv: string): Promise<GuestView[]>;
  deleteGuest(id: Uuid, guestId: Uuid): Promise<null>;
  markSent(id: Uuid, guestId: Uuid): Promise<GuestView>;
  rsvps(id: Uuid): Promise<EventRsvpSummary[]>;
  exportCsv(id: Uuid): Promise<string>;

  removeMember(id: Uuid, accountId: Uuid): Promise<InvitationView>;
  addMember(id: Uuid, email: string, name: string): Promise<InvitationView>;
  handover(id: Uuid, email: string, name: string, phone: string): Promise<InvitationView>;
  askCreator(id: Uuid, note: string): Promise<CreatorRequestView>;
  /** null when the couple never asked (204). */
  creatorRequest(id: Uuid): Promise<CreatorRequestView | null>;
  cancelCreatorRequest(id: Uuid): Promise<null>;
  openRequests(): Promise<OpenRequestView[]>;
  takeRequest(requestId: Uuid): Promise<CreatorRequestView>;

  upload(id: Uuid, kind: MediaKind, file: File, faceConsent: boolean): Promise<MediaView>;
  deleteMedia(id: Uuid, mediaId: Uuid): Promise<null>;
  uploadMusic(id: Uuid, file: File): Promise<MediaView>;
  /** Copies an AI track (https on fal.media) onto the card. */
  importMusic(id: Uuid, url: string): Promise<MediaView>;
  removeMusic(id: Uuid): Promise<null>;
  song(id: Uuid): Promise<CardSongView>;
  makeSong(id: Uuid, prompt: string): Promise<CardSongView>;

  checkHandle(id: Uuid, handle: string): Promise<HandleCheckView>;
  publish(id: Uuid, handle: string, idempotencyKey: string): Promise<InvitationView>;
  checkout(id: Uuid, purpose: PaymentPurpose, plan?: CardPlan, handle?: string): Promise<CheckoutView>;
  walletCheckout(amountPaise: number): Promise<CheckoutView>;
  confirmPayment(paymentId: Uuid, gatewayPaymentId: string, signature: string): Promise<PaymentResultView>;
  payment(paymentId: Uuid): Promise<PaymentResultView>;
  wallet(): Promise<WalletView>;

  orderPortraits(id: Uuid, styleCode: string, mediaIds: Uuid[], idempotencyKey: string): Promise<PortraitJobView>;
  portraits(id: Uuid): Promise<PortraitJobView[]>;
  orderVideo(id: Uuid, templateCode: string, idempotencyKey: string): Promise<VideoJobView>;
  videos(id: Uuid): Promise<VideoJobView[]>;

  /** The card as a video: its words, payment and latest make (paid by Razorpay, not the wallet). */
  cardVideo(id: Uuid): Promise<CardVideoView>;
  saveCardVideo(id: Uuid, captions: CardCaption[]): Promise<CardVideoView>;
  makeCardVideo(id: Uuid, notifyEmail?: string): Promise<CardVideoView>;
}

/** The studio client for one role. The response types are the backend DTOs (./types.ts); the
 * transport is the only untyped edge, and each method names what its endpoint returns. */
export function createInvitesClient(role: StudioRole, transport: Transport = sharedTransport): InvitesClient {
  const base = STUDIO_BASE[role];
  const send = <T>(method: HttpMethod, path: string, body?: object | FormData, extra: Partial<InvitesRequest> = {}): Promise<T> =>
    transport({ method, path: base + path, body, ...extra }) as Promise<T>;
  const inv = (id: Uuid, rest = "") => `/invitations/${encodeURIComponent(id)}${rest}`;
  const form = (fields: Record<string, string | Blob>): FormData => {
    const data = new FormData();
    for (const [key, value] of Object.entries(fields)) data.append(key, value);
    return data;
  };

  return {
    role,
    account: () => send("GET", "/account"),
    updateAccount: (name, phone, relation) => send("PUT", "/account", { name, phone, relation: relation || null }),
    linkCouple: (emailCode) => transport({ method: "POST", path: `${STUDIO_BASE.couple}/link`, body: emailCode ? { emailCode } : {} }) as Promise<AccountView>,
    mailCoupleCode: () => transport({ method: "POST", path: `${STUDIO_BASE.couple}/link/code` }) as Promise<CodeSentView>,

    templates: (kind) => transport({ method: "GET", path: `${PUBLIC_BASE}/templates?kind=${kind}` }) as Promise<TemplateView[]>,
    pricing: () => transport({ method: "GET", path: `${PUBLIC_BASE}/pricing` }) as Promise<PricingView>,

    list: () => send("GET", "/invitations"),
    create: (request) => send("POST", "/invitations", request),
    get: (id) => send("GET", inv(id)),
    update: (id, patch) => send("PUT", inv(id), patch),
    remove: (id) => send("DELETE", inv(id)),

    addEvent: (id, event) => send("POST", inv(id, "/events"), event),
    reorderEvents: (id, eventIds) => send("PUT", inv(id, "/events/order"), { eventIds }),
    deleteEvent: (id, eventId) => send("DELETE", inv(id, `/events/${eventId}`)),

    createGroup: (id, group) => send("POST", inv(id, "/groups"), group),
    deleteGroup: (id, groupId) => send("DELETE", inv(id, `/groups/${groupId}`)),
    guests: (id) => send("GET", inv(id, "/guests")),
    addGuests: (id, guests) => send("POST", inv(id, "/guests"), { guests }),
    importCsv: (id, csv) => send("POST", inv(id, "/guests/csv"), { csv }),
    deleteGuest: (id, guestId) => send("DELETE", inv(id, `/guests/${guestId}`)),
    markSent: (id, guestId) => send("POST", inv(id, `/guests/${guestId}/sent`)),
    rsvps: (id) => send("GET", inv(id, "/rsvps")),
    exportCsv: (id) => send("GET", inv(id, "/guests/export"), undefined, { text: true }),

    removeMember: (id, accountId) => send("DELETE", inv(id, `/members/${accountId}`)),
    addMember: (id, email, name) => send("POST", inv(id, "/members"), { email, name }),
    handover: (id, email, name, phone) => send("POST", inv(id, "/handover"), { email, name, phone }),
    askCreator: (id, note) => send("POST", inv(id, "/creator-request"), { note }),
    creatorRequest: async (id) => (await send<CreatorRequestView | null | undefined>("GET", inv(id, "/creator-request"))) ?? null,
    cancelCreatorRequest: (id) => send("DELETE", inv(id, "/creator-request")),
    openRequests: () => send("GET", "/creator/requests"),
    takeRequest: (requestId) => send("POST", `/creator/requests/${requestId}/take`),

    upload: (id, kind, file, faceConsent) =>
      send("POST", inv(id, "/media"), form({ kind, file, faceConsent: String(faceConsent) }), { timeoutMs: UPLOAD_TIMEOUT_MS }),
    deleteMedia: (id, mediaId) => send("DELETE", inv(id, `/media/${mediaId}`)),
    uploadMusic: (id, file) => send("POST", inv(id, "/music"), form({ file }), { timeoutMs: UPLOAD_TIMEOUT_MS }),
    importMusic: (id, url) => send("POST", inv(id, "/music/import"), { url }, { timeoutMs: UPLOAD_TIMEOUT_MS }),
    removeMusic: (id) => send("DELETE", inv(id, "/music")),
    song: (id) => send("GET", inv(id, "/music/ai")),
    makeSong: (id, prompt) => send("POST", inv(id, "/music/ai"), { prompt }),

    checkHandle: (id, handle) => send("GET", inv(id, `/handle-check?handle=${encodeURIComponent(handle)}`)),
    publish: (id, handle, idempotencyKey) => send("POST", inv(id, "/publish"), { handle, idempotencyKey }, { timeoutMs: PAYMENT_TIMEOUT_MS }),
    checkout: (id, purpose, plan, handle) => send("POST", inv(id, "/checkout"), { purpose, plan, handle }, { timeoutMs: PAYMENT_TIMEOUT_MS }),
    walletCheckout: (amountPaise) => send("POST", "/wallet/checkout", { amountPaise }, { timeoutMs: PAYMENT_TIMEOUT_MS }),
    confirmPayment: (paymentId, gatewayPaymentId, signature) =>
      send("POST", `/payments/${paymentId}/confirm`, { gatewayPaymentId, signature }, { timeoutMs: PAYMENT_TIMEOUT_MS }),
    payment: (paymentId) => send("GET", `/payments/${paymentId}`),
    wallet: () => send("GET", "/wallet"),

    orderPortraits: (id, styleCode, mediaIds, idempotencyKey) =>
      send("POST", inv(id, "/portraits"), { styleCode, mediaIds, consent: true, idempotencyKey }, { timeoutMs: PAYMENT_TIMEOUT_MS }),
    portraits: (id) => send("GET", inv(id, "/portraits")),
    orderVideo: (id, templateCode, idempotencyKey) =>
      send("POST", inv(id, "/videos"), { templateCode, idempotencyKey }, { timeoutMs: PAYMENT_TIMEOUT_MS }),
    videos: (id) => send("GET", inv(id, "/videos")),
    cardVideo: (id) => send("GET", inv(id, "/card-video")),
    saveCardVideo: (id, captions) => send("PUT", inv(id, "/card-video"), { captions }),
    makeCardVideo: (id, notifyEmail) => send("POST", inv(id, "/card-video/render"), { notifyEmail: notifyEmail || null }),
  };
}

export const rupees = (paise: number | null | undefined): string =>
  "₹" + Math.round((paise || 0) / 100).toLocaleString("en-IN");

export const newKey = (): string =>
  (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`);
