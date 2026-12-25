// @ts-nocheck
// Ops dashboard: the invitation studio's cards (live and drafts) and the photos and songs people
// uploaded (pre-production-service /api/v1/internal/admin/invites/**, read-only). Own file, like
// showcaseEndpoints.js, so creatorEndpoints.js doesn't grow another block.
import { api as apiSlice } from "@dalaillama/shared-store";
import { opsAdminUrl } from "./creatorEndpoints.js";
import { cardsQuery, uploadsQuery } from "../components/invites/inviteAdmin.js";

const inviteAdminBase = apiSlice.enhanceEndpoints({ addTagTypes: ["InviteAdmin"] });

export const inviteAdminApi = inviteAdminBase.injectEndpoints({
  endpoints: (builder) => ({
    adminInviteCards: builder.query({
      query: (status) => ({ url: opsAdminUrl(`/invites/cards${cardsQuery(status)}`) }),
      providesTags: ["InviteAdmin"],
    }),
    adminInviteCard: builder.query({
      query: (id) => ({ url: opsAdminUrl(`/invites/cards/${id}`) }),
      providesTags: ["InviteAdmin"],
    }),
    adminInviteUploads: builder.query({
      query: (kind) => ({ url: opsAdminUrl(`/invites/uploads${uploadsQuery(kind)}`) }),
      providesTags: ["InviteAdmin"],
    }),
  }),
});

export const { useAdminInviteCardsQuery, useAdminInviteCardQuery, useAdminInviteUploadsQuery } = inviteAdminApi;
