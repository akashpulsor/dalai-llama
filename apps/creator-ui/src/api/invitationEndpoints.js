// @ts-nocheck
// Wedding cards: the studio itself is native (features/invites, typed client in api.ts). This file
// keeps the one call that is not the studio's: a card's song, made with the creator's own AI music
// (post-production-service, charged to them like any AI music). Own file, like showcaseEndpoints.js.
import { api as apiSlice } from "@dalaillama/shared-store";
import { platformUrl } from "./creatorEndpoints.js";

export const invitationApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    makeCardMusic: builder.mutation({
      query: ({ prompt, durationSeconds }) => ({ url: platformUrl("/post-production/music"), method: "POST", body: { moodPrompt: prompt, durationSeconds } }),
    }),
  }),
});

export const { useMakeCardMusicMutation } = invitationApi;
