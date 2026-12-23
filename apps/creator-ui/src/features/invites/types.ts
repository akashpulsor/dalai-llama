// The invitation studio's API (pre-production-service, package preprod.invitation), typed from its
// DTO records (dto/*Dtos.java) and enums (domain/*.java). Keep in step with those files. Times are
// ISO-8601 strings; ids are UUID strings; money is in paise.

// ---- enums (domain/*.java) ------------------------------------------------------------------

export const InvitationStatus = { DRAFT: "DRAFT", PUBLISHED: "PUBLISHED", ENDED: "ENDED", TAKEN_DOWN: "TAKEN_DOWN" } as const;
export type InvitationStatus = (typeof InvitationStatus)[keyof typeof InvitationStatus];

export const EventType = { HALDI: "HALDI", MEHNDI: "MEHNDI", SANGEET: "SANGEET", WEDDING: "WEDDING", RECEPTION: "RECEPTION", OTHER: "OTHER" } as const;
export type EventType = (typeof EventType)[keyof typeof EventType];

export const MediaKind = { COUPLE: "COUPLE", MEMORY: "MEMORY", PORTRAIT: "PORTRAIT", VIDEO: "VIDEO", MUSIC: "MUSIC" } as const;
export type MediaKind = (typeof MediaKind)[keyof typeof MediaKind];

export const JobStatus = { QUEUED: "QUEUED", RUNNING: "RUNNING", DONE: "DONE", FAILED: "FAILED" } as const;
export type JobStatus = (typeof JobStatus)[keyof typeof JobStatus];

export const RsvpAnswer = { YES: "YES", NO: "NO", MAYBE: "MAYBE" } as const;
export type RsvpAnswer = (typeof RsvpAnswer)[keyof typeof RsvpAnswer];

export const PaymentPurpose = { CARD: "CARD", UPGRADE: "UPGRADE", EXTEND: "EXTEND", WALLET: "WALLET", CARD_VIDEO: "CARD_VIDEO" } as const;
export type PaymentPurpose = (typeof PaymentPurpose)[keyof typeof PaymentPurpose];

export const PaymentStatus = { CREATED: "CREATED", PAID: "PAID", FAILED: "FAILED" } as const;
export type PaymentStatus = (typeof PaymentStatus)[keyof typeof PaymentStatus];

export const CardPlan = { FREE: "FREE", LINK: "LINK", GUESTS: "GUESTS", VIDEO: "VIDEO", VIDEO_MUSIC: "VIDEO_MUSIC" } as const;
export type CardPlan = (typeof CardPlan)[keyof typeof CardPlan];

export const ChargeAction = { PUBLISH: "PUBLISH", PORTRAIT_PACK: "PORTRAIT_PACK", VIDEO: "VIDEO", EXTEND: "EXTEND", HD_DOWNLOAD: "HD_DOWNLOAD" } as const;
export type ChargeAction = (typeof ChargeAction)[keyof typeof ChargeAction];

export const WalletEntryType = { RECHARGE: "RECHARGE", CHARGE: "CHARGE", REFUND: "REFUND" } as const;
export type WalletEntryType = (typeof WalletEntryType)[keyof typeof WalletEntryType];

export const WalletEntryStatus = { PENDING: "PENDING", POSTED: "POSTED", REJECTED: "REJECTED" } as const;
export type WalletEntryStatus = (typeof WalletEntryStatus)[keyof typeof WalletEntryStatus];

export const TemplateKind = { INVITATION: "INVITATION", PORTRAIT: "PORTRAIT", VIDEO: "VIDEO" } as const;
export type TemplateKind = (typeof TemplateKind)[keyof typeof TemplateKind];

export const TemplateStatus = { DRAFT: "DRAFT", IN_REVIEW: "IN_REVIEW", LIVE: "LIVE", REJECTED: "REJECTED" } as const;
export type TemplateStatus = (typeof TemplateStatus)[keyof typeof TemplateStatus];

/** MemberView.role: the couple who owns the card ("OWNER", InvitationService) or a helper (MemberRole.EDITOR). */
export const MemberRole = { OWNER: "OWNER", EDITOR: "EDITOR" } as const;
export type MemberRole = (typeof MemberRole)[keyof typeof MemberRole];

export const CreatorRequestStatus = { OPEN: "OPEN", TAKEN: "TAKEN", CANCELLED: "CANCELLED" } as const;
export type CreatorRequestStatus = (typeof CreatorRequestStatus)[keyof typeof CreatorRequestStatus];

export type Uuid = string;
export type IsoDateTime = string;
export type Paise = number;

// ---- templates (StudioDtos.TemplateView; spec is the inv_template.spec JSON) ------------------

/** [deep, accent, paper] colours. */
export type Palette = readonly [string, string, string];

export interface TemplateSpec {
  motif?: string;
  motion?: string;
  layout?: string;
  /** [display, body] Google Fonts. */
  fonts?: readonly [string, string];
  /** Named palettes, in the order the design offers them. */
  palettes?: Readonly<Record<string, Palette>>;
}

export interface TemplateView {
  code: string;
  kind: TemplateKind;
  name: string;
  mood: string | null;
  description: string | null;
  pricePaise: Paise;
  byCreator: boolean;
  status: TemplateStatus;
  spec: TemplateSpec;
}

// ---- the composed look (InvitationView.design JSON; look.js reads it) --------------------------

export type SectionKey = "story" | "families" | "events" | "gallery" | "rsvp";

export interface DesignLook {
  order?: SectionKey[];
  hidden?: SectionKey[];
  headings?: Partial<Record<SectionKey, string>>;
  fonts?: readonly [string, string] | null;
  colours?: { deep: string; accent: string; paper: string } | null;
}

// ---- invitations (InvitationDtos) -----------------------------------------------------------

export interface FamilyMember {
  relation: string;
  name: string;
}

export interface EventView {
  id: Uuid;
  type: EventType;
  title: string;
  startsAt: IsoDateTime;
  endsAt: IsoDateTime | null;
  venueName: string | null;
  venueAddress: string | null;
  mapUrl: string | null;
  dressCode: string | null;
  note: string | null;
  sortOrder: number;
}

export interface MediaView {
  id: Uuid;
  kind: MediaKind;
  url: string;
  caption: string | null;
  sortOrder: number;
}

export interface GroupView {
  id: Uuid;
  name: string;
  eventIds: Uuid[];
  guestCount: number;
}

export interface MemberView {
  accountId: Uuid;
  email: string;
  name: string | null;
  role: MemberRole;
}

export interface InvitationView {
  id: Uuid;
  status: InvitationStatus;
  handle: string | null;
  url: string | null;
  templateCode: string;
  palette: string | null;
  languages: string[];
  brideName: string | null;
  groomName: string | null;
  brideFamily: FamilyMember[];
  groomFamily: FamilyMember[];
  story: string | null;
  hashtag: string | null;
  weddingCity: string | null;
  coverMediaId: Uuid | null;
  publishedAt: IsoDateTime | null;
  expiresAt: IsoDateTime | null;
  events: EventView[];
  groups: GroupView[];
  guestCount: number;
  media: MediaView[];
  ownerAccountId: Uuid;
  members: MemberView[];
  design: DesignLook | null;
  plan: CardPlan | null;
}

export interface InvitationSummaryView {
  id: Uuid;
  status: InvitationStatus;
  handle: string | null;
  url: string | null;
  templateCode: string;
  brideName: string | null;
  groomName: string | null;
  expiresAt: IsoDateTime | null;
  updatedAt: IsoDateTime;
  ownerAccountId: Uuid;
}

export interface CreateInvitationRequest {
  templateCode: string;
  palette?: string;
  languages?: string[];
  /** The creator whose shared design link the couple opened. */
  via?: Uuid;
}

export interface UpdateInvitationRequest {
  templateCode?: string;
  palette?: string;
  languages?: string[];
  brideName?: string;
  groomName?: string;
  brideFamily?: FamilyMember[];
  groomFamily?: FamilyMember[];
  story?: string;
  hashtag?: string;
  weddingCity?: string;
  coverMediaId?: Uuid;
  design?: DesignLook;
}

export interface EventRequest {
  type: EventType;
  title: string;
  startsAt: IsoDateTime;
  endsAt?: IsoDateTime | null;
  venueName?: string | null;
  venueAddress?: string | null;
  mapUrl?: string | null;
  dressCode?: string | null;
  note?: string | null;
  sortOrder?: number;
}

/** InviteHandlePolicy.Problem, plus TAKEN when another card already has the link. */
export const HandleProblem = { TAKEN: "TAKEN", TOO_SHORT: "TOO_SHORT", TOO_LONG: "TOO_LONG", INVALID_FORMAT: "INVALID_FORMAT", RESERVED: "RESERVED" } as const;
export type HandleProblem = (typeof HandleProblem)[keyof typeof HandleProblem];

export interface HandleCheckView {
  handle: string;
  available: boolean;
  problem: HandleProblem | null;
  suggestions: string[];
}

// ---- guests and RSVPs (GuestDtos) -------------------------------------------------------------

export interface GroupRequest {
  name: string;
  eventIds: Uuid[];
}

export interface GuestRequest {
  name: string;
  phone?: string | null;
  email?: string | null;
  groupId?: Uuid | null;
  partySize?: number;
}

export interface RsvpView {
  eventId: Uuid;
  answer: RsvpAnswer;
  headcount: number;
  food: string | null;
  note: string | null;
  updatedAt: IsoDateTime;
}

export interface GuestView {
  id: Uuid;
  name: string;
  phone: string | null;
  email: string | null;
  groupId: Uuid | null;
  partySize: number;
  personalUrl: string | null;
  rsvps: RsvpView[];
  sentAt: IsoDateTime | null;
  openedAt: IsoDateTime | null;
}

export interface EventRsvpSummary {
  eventId: Uuid;
  title: string;
  yes: number;
  no: number;
  maybe: number;
  pending: number;
  headcountYes: number;
}

// ---- people (MemberDtos, CreatorRequestDtos, AuthDtos.AccountView) --------------------------------

export interface AccountView {
  id: Uuid;
  email: string;
  phone: string | null;
  name: string | null;
  walletBalancePaise: Paise;
  /** Set when this studio account is a creator's (the creator app's Keycloak user). */
  creatorUserId: Uuid | null;
  /** Who they are to the couple (AccountRelation); asked before a free card goes live. */
  relation: AccountRelation | null;
}

export type AccountRelation = "BRIDE" | "GROOM" | "FAMILY" | "FRIEND" | "PLANNER";

export interface CodeSentView {
  email: string;
  validMinutes: number;
}

export interface CreatorRequestView {
  id: Uuid;
  invitationId: Uuid;
  status: CreatorRequestStatus;
  note: string | null;
  takenByName: string | null;
  createdAt: IsoDateTime;
  takenAt: IsoDateTime | null;
}

export interface OpenRequestView {
  id: Uuid;
  invitationId: Uuid;
  brideName: string | null;
  groomName: string | null;
  weddingCity: string | null;
  firstEventAt: IsoDateTime | null;
  templateCode: string;
  note: string | null;
  createdAt: IsoDateTime;
}

// ---- AI portraits and videos (StudioDtos) -----------------------------------------------------

export interface PortraitJobView {
  id: Uuid;
  styleCode: string;
  status: JobStatus;
  outputs: MediaView[];
  error: string | null;
  createdAt: IsoDateTime;
  finishedAt: IsoDateTime | null;
}

export interface VideoJobView {
  id: Uuid;
  templateCode: string;
  status: JobStatus;
  output: MediaView | null;
  error: string | null;
  createdAt: IsoDateTime;
  finishedAt: IsoDateTime | null;
}

// ---- the card as a video (CardVideoDtos) -------------------------------------------------------

/** A line of words on the card's video: shown from {@code at} seconds, for {@code for} seconds. */
export interface CardCaption {
  text: string;
  at: number;
  for: number;
}

export type CardVideoStatus = "DRAFT" | "QUEUED" | "DONE" | "FAILED";

export interface CardVideoView {
  captions: CardCaption[];
  paid: boolean;
  pricePaise: Paise;
  status: CardVideoStatus;
  /** The finished MP4 to watch in the page, once DONE (paid or not). */
  videoUrl: string | null;
  /** The MP4 as a download: only on a video plan. */
  downloadUrl: string | null;
  /** While QUEUED: roughly how long until it's made. */
  waitSeconds: number | null;
  /** Where we mail "your video is ready". */
  notifyEmail: string | null;
  rendersLeft: number;
  error: string | null;
  finishedAt: IsoDateTime | null;
  /** The card playing itself, for the editor's phone; only from GET. */
  previewUrl: string | null;
  hasMusic: boolean;
}

// ---- money (WalletDtos, PaymentDtos) ----------------------------------------------------------

export type ChargePrices = Partial<Record<ChargeAction, Paise>>;

export interface WalletEntryView {
  id: Uuid;
  type: WalletEntryType;
  status: WalletEntryStatus;
  action: ChargeAction | null;
  amountPaise: Paise;
  invitationId: Uuid | null;
  reference: string | null;
  note: string | null;
  createdAt: IsoDateTime;
}

export interface WalletView {
  balancePaise: Paise;
  upiId: string | null;
  pricesPaise: ChargePrices;
  entries: WalletEntryView[];
}

export interface PricingView {
  plansPaise: Partial<Record<CardPlan, Paise>>;
  /** What each plan costs once the launch prices end (priceRisesAt). */
  regularPlansPaise?: Partial<Record<CardPlan, Paise>>;
  priceRisesAt?: string;
  pricesPaise: ChargePrices;
  minTopUpPaise: Paise;
}

export interface CheckoutView {
  paymentId: Uuid;
  orderId: string;
  keyId: string;
  amountPaise: Paise;
  description: string;
  name: string | null;
  email: string | null;
  phone: string | null;
}

export interface PaymentView {
  id: Uuid;
  purpose: PaymentPurpose;
  status: PaymentStatus;
  amountPaise: Paise;
  invitationId: Uuid | null;
}

export interface PaymentResultView {
  payment: PaymentView;
  invitation: InvitationView | null;
  publishProblem: string | null;
}

// ---- errors ---------------------------------------------------------------------------------

/** The shared API client's normalized error (apiSlice normalizeError) carrying the studio's ApiError code. */
export interface InvitesError {
  status: number;
  message: string;
  code?: string;
}

export const InvitesErrorCode = {
  NEEDS_EMAIL_CODE: "NEEDS_EMAIL_CODE",
  NOT_LINKED: "NOT_LINKED",
  EMAIL_IN_USE: "EMAIL_IN_USE",
  TIMEOUT: "TIMEOUT",
} as const;
export type InvitesErrorCode = (typeof InvitesErrorCode)[keyof typeof InvitesErrorCode];

/** A couple's AI song (card video + AI song plan): made in the background, then put on the card. */
export type CardSongStatus = "IDLE" | "MAKING" | "DONE" | "FAILED";
export interface CardSongView {
  included: boolean;
  status: CardSongStatus;
  prompt: string | null;
  songsLeft: number;
  error: string | null;
}
