// @ts-nocheck
// Wedding cards (pre-production-service's invitation studio). The creator app only asks for a
// studio session for the signed-in creator; the studio itself (dalaillama.in/invite-studio) does
// the rest, so there is one card editor for couples and creators. Own file, like showcaseEndpoints.js.
import { api as apiSlice } from "@dalaillama/shared-store";
import { platformUrl } from "./creatorEndpoints.js";

export const invitationApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    openInvitationStudio: builder.mutation({
      query: (name) => ({ url: platformUrl("/invites/creator/session"), method: "POST", body: { name } }),
    }),
  }),
});

export const { useOpenInvitationStudioMutation } = invitationApi;
