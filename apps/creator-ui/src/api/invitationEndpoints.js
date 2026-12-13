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
    // A couple (wedding mode): their own studio session from this sign-in. emailCode only when
    // invitations already wait under their email (the server answers NEEDS_EMAIL_CODE).
    openCoupleStudio: builder.mutation({
      query: (emailCode) => ({ url: platformUrl("/public/invites/auth/keycloak"), method: "POST", body: emailCode ? { emailCode } : {} }),
    }),
    // A card's song, made with the creator's own AI music (charged to them like any AI music).
    makeCardMusic: builder.mutation({
      query: ({ prompt, durationSeconds }) => ({ url: platformUrl("/post-production/music"), method: "POST", body: { moodPrompt: prompt, durationSeconds } }),
    }),
    mailCoupleCode: builder.mutation({
      query: () => ({ url: platformUrl("/public/invites/auth/keycloak/code"), method: "POST" }),
    }),
  }),
});

export const { useOpenInvitationStudioMutation, useOpenCoupleStudioMutation, useMailCoupleCodeMutation, useMakeCardMusicMutation } = invitationApi;
