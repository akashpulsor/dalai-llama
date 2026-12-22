// @ts-nocheck
// Creator Showcase endpoints (tenant-service): public profile, YouTube channel, showcase items,
// platform films and the visibility ladder. Own file, like leadEndpoints.js, so creatorEndpoints.js
// doesn't grow another block. Contract: dallai-llama-backend/docs/lead-management/CREATOR_SHOWCASE.md
import { api as apiSlice } from "@dalaillama/shared-store";
import { opsAdminUrl, platformUrl } from "./creatorEndpoints.js";
import { filmPath } from "../components/showcase/filmItems.js";

const showcaseBase = apiSlice.enhanceEndpoints({
  addTagTypes: ["ShowcaseProfile", "PosterFrames", "ShowcaseChannel", "ShowcaseVideos", "ShowcaseItems", "ShowcaseVisibility", "ShowcaseUpload",
    "ShowcaseAdmin", "ShowcaseLanding", "ShowcaseRequests", "RequestSettings", "RequestRouting", "Outreach", "EmailTemplates", "Audiences", "AudienceLeads", "YouTubeConnection", "YouTubeJobs",
    "YouTubeAnalytics", "ExtensionTokens", "PlatformYouTube", "YouTubeQuota", "BrandCredits", "FilmConsent"],
});

export const showcaseApi = showcaseBase.injectEndpoints({
  endpoints: (builder) => ({
    // ---- Profile ----
    getMyPublicProfile: builder.query({
      query: () => ({ url: "/tenants/me/public-profile" }),
      providesTags: ["ShowcaseProfile"],
    }),
    updateMyPublicProfile: builder.mutation({
      query: (body) => ({ url: "/tenants/me/public-profile", method: "PUT", body }),
      invalidatesTags: ["ShowcaseProfile", "ShowcaseVisibility"],
    }),
    checkHandle: builder.query({
      query: (handle) => ({ url: "/tenants/me/public-profile/handle-availability", params: { handle } }),
    }),

    // ---- YouTube channel ----
    getMyChannel: builder.query({
      query: () => ({ url: "/tenants/me/youtube/channel" }),
      providesTags: ["ShowcaseChannel"],
    }),
    linkChannel: builder.mutation({
      query: (channel) => ({ url: "/tenants/me/youtube/channel", method: "POST", body: { channel } }),
      invalidatesTags: ["ShowcaseChannel"],
    }),
    verifyChannel: builder.mutation({
      query: () => ({ url: "/tenants/me/youtube/channel/verify", method: "POST" }),
      invalidatesTags: ["ShowcaseChannel", "ShowcaseVideos", "ShowcaseProfile", "ShowcaseVisibility"],
    }),
    syncChannel: builder.mutation({
      query: () => ({ url: "/tenants/me/youtube/sync", method: "POST" }),
      invalidatesTags: ["ShowcaseVideos", "ShowcaseChannel"],
    }),
    getMyVideos: builder.query({
      query: () => ({ url: "/tenants/me/youtube/videos" }),
      providesTags: ["ShowcaseVideos"],
    }),

    // ---- Showcase items ----
    getMyShowcase: builder.query({
      query: () => ({ url: "/tenants/me/showcase" }),
      providesTags: ["ShowcaseItems"],
    }),
    // A finished film onto the profile, no YouTube; sharing to YouTube is a later step from there.
    // A project id for the project's film, or { projectId, renderId } for one version of it on its own.
    publishFilmToProfile: builder.mutation({
      query: (film) => ({ url: filmPath(film, "profile"), method: "POST" }),
      invalidatesTags: ["ShowcaseItems"],
    }),
    pickVideo: builder.mutation({
      query: (body) => ({ url: "/tenants/me/showcase", method: "POST", body }),
      invalidatesTags: ["ShowcaseItems", "ShowcaseProfile", "ShowcaseVisibility"],
    }),
    updateShowcaseItem: builder.mutation({
      query: ({ itemId, ...body }) => ({ url: `/tenants/me/showcase/${itemId}`, method: "PUT", body }),
      invalidatesTags: ["ShowcaseItems", "ShowcaseProfile", "ShowcaseVisibility"],
    }),
    // A video file (often private on YouTube) with its chosen thumbnail, as multipart form data.
    uploadShowcaseVideo: builder.mutation({
      query: (body) => ({ url: "/tenants/me/showcase/uploads", method: "POST", body }),
      invalidatesTags: ["ShowcaseItems", "ShowcaseProfile", "ShowcaseVisibility"],
    }),
    removeShowcaseItem: builder.mutation({
      query: (itemId) => ({ url: `/tenants/me/showcase/${itemId}`, method: "DELETE" }),
      invalidatesTags: ["ShowcaseItems", "ShowcaseProfile", "ShowcaseVisibility"],
    }),
    reorderShowcase: builder.mutation({
      query: (itemIds) => ({ url: "/tenants/me/showcase/order", method: "PUT", body: { itemIds } }),
      invalidatesTags: ["ShowcaseItems"],
    }),

    // ---- Films made on Dalaillama ----
    getYouTubeKit: builder.query({
      query: (film) => ({ url: filmPath(film, "youtube-kit") }),
      providesTags: ["FilmConsent"],
    }),
    // The creator confirms their client agreed to marketing use (pre-production records it as creator-attested).
    // The film's thumbnail on the public profile, chosen from its shots' generated frames.
    getPosterFrames: builder.query({
      query: (projectId) => ({ url: platformUrl(`/projects/${projectId}/poster-frames`) }),
      providesTags: (_r, _e, projectId) => [{ type: "PosterFrames", id: projectId }],
    }),
    choosePosterFrame: builder.mutation({
      query: ({ projectId, imageId }) => ({ url: platformUrl(`/projects/${projectId}/poster-frame`), method: "PUT", body: { imageId } }),
      invalidatesTags: (_r, _e, { projectId }) => [{ type: "PosterFrames", id: projectId }, "ShowcaseItems"],
    }),
    recordMarketingConsent: builder.mutation({
      query: (projectId) => ({ url: platformUrl(`/projects/${projectId}/marketing-consent`), method: "POST" }),
      invalidatesTags: ["FilmConsent"],
    }),
    linkPlatformFilm: builder.mutation({
      query: ({ projectId, ...body }) => ({ url: `/tenants/me/showcase/projects/${projectId}/youtube-link`, method: "POST", body }),
      invalidatesTags: ["ShowcaseItems", "ShowcaseVisibility"],
    }),
    requestOfficialUpload: builder.mutation({
      query: ({ projectId, ...body }) => ({ url: `/tenants/me/showcase/projects/${projectId}/official-upload`, method: "POST", body }),
      invalidatesTags: ["ShowcaseUpload"],
    }),
    getOfficialUpload: builder.query({
      query: (projectId) => ({ url: `/tenants/me/showcase/projects/${projectId}/official-upload` }),
      providesTags: ["ShowcaseUpload"],
    }),

    // ---- Ops (ops.dalaillama.in only; oauth2-proxy + dalai_admin at the gateway) ----
    // Requests sent to Dalaillama: routing strategy, creators on/off, the waiting queue.
    adminRequestRouting: builder.query({
      query: () => ({ url: opsAdminUrl("/tenants/requests/routing") }),
      providesTags: ["RequestRouting"],
    }),
    adminSetRoutingStrategy: builder.mutation({
      query: (strategy) => ({ url: opsAdminUrl("/tenants/requests/routing"), method: "PUT", body: { strategy } }),
      invalidatesTags: ["RequestRouting"],
    }),
    adminSetCreatorAccepting: builder.mutation({
      query: ({ handle, accepting }) => ({ url: opsAdminUrl(`/tenants/requests/creators/${handle}`), method: "PUT", body: { accepting } }),
      invalidatesTags: ["RequestRouting"],
    }),
    adminExpireRequest: builder.mutation({
      query: (id) => ({ url: opsAdminUrl(`/tenants/requests/${id}/expire`), method: "POST" }),
      invalidatesTags: ["RequestRouting"],
    }),
    adminAssignRequest: builder.mutation({
      query: ({ id, handle }) => ({ url: opsAdminUrl(`/tenants/requests/${id}/assign`), method: "POST", body: { handle } }),
      invalidatesTags: ["RequestRouting"],
    }),
    adminShowcaseRescore: builder.mutation({
      query: () => ({ url: opsAdminUrl("/tenants/showcase/rescore"), method: "POST" }),
      invalidatesTags: ["ShowcaseAdmin"],
    }),
    adminShowcaseReports: builder.query({
      query: () => ({ url: opsAdminUrl("/tenants/showcase/reports") }),
      providesTags: ["ShowcaseAdmin"],
    }),
    adminShowcaseHideItem: builder.mutation({
      query: ({ publicId, hidden }) => ({ url: opsAdminUrl(`/tenants/showcase/items/${publicId}`), method: "PATCH", body: { hidden } }),
      invalidatesTags: ["ShowcaseAdmin"],
    }),
    adminLandingItems: builder.query({
      query: () => ({ url: opsAdminUrl("/tenants/showcase/landing-items") }),
      providesTags: ["ShowcaseLanding"],
    }),
    adminPlaceOnLanding: builder.mutation({
      query: ({ publicId, hidden, hero }) => ({ url: opsAdminUrl(`/tenants/showcase/landing-items/${publicId}`), method: "PATCH", body: { hidden, hero } }),
      invalidatesTags: ["ShowcaseLanding"],
    }),
    adminShowcaseProfileStatus: builder.mutation({
      query: ({ handle, status }) => ({ url: opsAdminUrl(`/tenants/showcase/profiles/${handle}`), method: "PATCH", body: { status } }),
    }),
    adminShowcaseHealth: builder.query({
      query: () => ({ url: opsAdminUrl("/tenants/showcase/health") }),
      providesTags: ["ShowcaseAdmin"],
    }),
    adminShowcaseProbe: builder.mutation({
      query: () => ({ url: opsAdminUrl("/tenants/showcase/health/probe"), method: "POST" }),
      invalidatesTags: ["ShowcaseAdmin"],
    }),
    adminOnboardingBackfill: builder.mutation({
      query: () => ({ url: opsAdminUrl("/tenants/onboarding/backfill"), method: "POST" }),
    }),

    // ---- Visibility ladder ----
    getMyVisibility: builder.query({
      query: () => ({ url: "/tenants/me/visibility" }),
      providesTags: ["ShowcaseVisibility"],
    }),

    // ---- Brand requests ("Request a video" from the public profile) ----
    getMyInquiries: builder.query({
      query: () => ({ url: "/tenants/me/inquiries" }),
      providesTags: ["ShowcaseRequests"],
    }),
    // An image a brand attached to a request; fetched with the creator's token, shown via an object URL.
    getInquiryImage: builder.query({
      query: ({ inquiryId, imageId }) => ({
        url: `/tenants/me/inquiries/${inquiryId}/images/${imageId}`,
        responseHandler: async (response) => URL.createObjectURL(await response.blob()),
      }),
      keepUnusedDataFor: 3600,
    }),
    setInquiryStatus: builder.mutation({
      query: ({ id, status }) => ({ url: `/tenants/me/inquiries/${id}`, method: "PATCH", body: { status } }),
      invalidatesTags: ["ShowcaseRequests"],
    }),
    convertInquiry: builder.mutation({
      query: (id) => ({ url: `/tenants/me/inquiries/${id}/convert`, method: "POST" }),
      invalidatesTags: ["ShowcaseRequests", "ShowcaseVisibility"],
    }),
    // What a brand pays upfront on the brief made from a request sent to this creator.
    getRequestSettings: builder.query({
      query: () => ({ url: "/tenants/me/inquiries/settings" }),
      providesTags: ["RequestSettings"],
    }),
    saveRequestSettings: builder.mutation({
      query: (body) => ({ url: "/tenants/me/inquiries/settings", method: "PUT", body }),
      invalidatesTags: ["RequestSettings"],
    }),
    // Closes a request the brand never paid for: its brief link stops working.
    expireInquiry: builder.mutation({
      query: (id) => ({ url: `/tenants/me/inquiries/${id}/expire`, method: "POST" }),
      invalidatesTags: ["ShowcaseRequests"],
    }),
    // A request sent to Dalaillama and offered to this creator among others: first to accept takes it.
    acceptInquiry: builder.mutation({
      query: (id) => ({ url: `/tenants/me/inquiries/${id}/accept`, method: "POST" }),
      invalidatesTags: ["ShowcaseRequests"],
    }),

    // ---- Outreach (template mail to brands; one mail per brand per day) ----
    getOutreachOverview: builder.query({
      query: () => ({ url: "/tenants/me/outreach" }),
      providesTags: ["Outreach"],
    }),
    previewOutreach: builder.mutation({
      query: (body) => ({ url: "/tenants/me/outreach/preview", method: "POST", body }),
    }),
    // The preview mailed to the creator's own address, marked [Test]: no allowance, cooldown or tracking.
    testSendOutreach: builder.mutation({
      query: (body) => ({ url: "/tenants/me/outreach/test-send", method: "POST", body }),
    }),
    sendOutreach: builder.mutation({
      query: (body) => ({ url: "/tenants/me/outreach/send", method: "POST", body }),
      invalidatesTags: ["Outreach"],
    }),
    getOutreachReach: builder.query({
      query: () => ({ url: "/tenants/me/outreach/reach" }),
      providesTags: ["Outreach"],
    }),
    getOutreachHistory: builder.query({
      query: () => ({ url: "/tenants/me/outreach/history" }),
      providesTags: ["Outreach"],
    }),
    buyMailPack: builder.mutation({
      query: (idempotencyKey) => ({ url: "/tenants/me/outreach/packs", method: "POST", body: { idempotencyKey } }),
      invalidatesTags: ["Outreach"],
    }),

    // ---- Phase E: templates, audiences, audience sends, analytics (CREATOR_SHOWCASE.md rules 21-28) ----
    getEmailTemplates: builder.query({
      query: () => ({ url: "/tenants/me/outreach/templates" }),
      providesTags: ["EmailTemplates"],
    }),
    createEmailTemplate: builder.mutation({
      query: (body) => ({ url: "/tenants/me/outreach/templates", method: "POST", body }),
      invalidatesTags: ["EmailTemplates", "Outreach"],
    }),
    updateEmailTemplate: builder.mutation({
      query: ({ id, ...body }) => ({ url: `/tenants/me/outreach/templates/${id}`, method: "PUT", body }),
      invalidatesTags: ["EmailTemplates", "Outreach"],
    }),
    deleteEmailTemplate: builder.mutation({
      query: (id) => ({ url: `/tenants/me/outreach/templates/${id}`, method: "DELETE" }),
      invalidatesTags: ["EmailTemplates", "Outreach"],
    }),
    getAudiences: builder.query({
      query: () => ({ url: "/tenants/me/outreach/audiences" }),
      providesTags: ["Audiences"],
    }),
    createAudience: builder.mutation({
      query: (name) => ({ url: "/tenants/me/outreach/audiences", method: "POST", body: { name } }),
      invalidatesTags: ["Audiences"],
    }),
    deleteAudience: builder.mutation({
      query: (id) => ({ url: `/tenants/me/outreach/audiences/${id}`, method: "DELETE" }),
      invalidatesTags: ["Audiences", "AudienceLeads", "Outreach"],
    }),
    uploadAudienceCsv: builder.mutation({
      query: ({ audienceId, file }) => {
        const formData = new FormData();
        formData.append("file", file);
        return { url: `/tenants/me/outreach/audiences/${audienceId}/upload`, method: "POST", body: formData };
      },
      invalidatesTags: ["Audiences", "AudienceLeads"],
    }),
    addLeadToAudience: builder.mutation({
      query: ({ audienceId, ...lead }) => ({ url: `/tenants/me/outreach/audiences/${audienceId}/leads`, method: "POST", body: lead }),
      invalidatesTags: ["Audiences", "AudienceLeads"],
    }),
    getAudienceLeads: builder.query({
      query: ({ audienceId, q, page = 0 }) => ({
        url: `/tenants/me/outreach/audiences/${audienceId}/leads`,
        params: { page, ...(q ? { q } : {}) },
      }),
      providesTags: ["AudienceLeads"],
    }),
    removeLeadFromAudience: builder.mutation({
      query: ({ audienceId, leadId }) => ({ url: `/tenants/me/outreach/audiences/${audienceId}/leads/${leadId}`, method: "DELETE" }),
      invalidatesTags: ["Audiences", "AudienceLeads"],
    }),
    discardContactPoint: builder.mutation({
      query: ({ leadId, contactPointId }) => ({
        url: `/tenants/me/outreach/leads/${leadId}/contact-points/${contactPointId}`, method: "DELETE",
      }),
      invalidatesTags: ["Audiences", "AudienceLeads"],
    }),
    sendToAudience: builder.mutation({
      query: (body) => ({ url: "/tenants/me/outreach/send-to-audience", method: "POST", body }),
      invalidatesTags: ["Outreach", "Audiences"],
    }),
    getOutreachAnalytics: builder.query({
      query: (days = 30) => ({ url: "/tenants/me/outreach/analytics", params: { days } }),
      providesTags: ["Outreach"],
    }),

    // ---- Phase Y: YouTube OAuth, publishing, analytics, extension (CREATOR_SHOWCASE.md rules 31-40) ----
    getYouTubeConnection: builder.query({
      query: () => ({ url: "/tenants/me/youtube/connection" }),
      providesTags: ["YouTubeConnection"],
    }),
    startYouTubeConnect: builder.mutation({
      query: () => ({ url: "/tenants/me/youtube/connection/start", method: "POST" }),
    }),
    disconnectYouTube: builder.mutation({
      query: () => ({ url: "/tenants/me/youtube/connection", method: "DELETE" }),
      invalidatesTags: ["YouTubeConnection", "YouTubeAnalytics"],
    }),
    // Every channel the creator connected, the profile's first. "Connect another" uses the same start.
    getYouTubeChannels: builder.query({
      query: () => ({ url: "/tenants/me/youtube/connection/channels" }),
      providesTags: ["YouTubeConnection"],
    }),
    disconnectYouTubeChannel: builder.mutation({
      query: (connectionId) => ({ url: `/tenants/me/youtube/connection/channels/${connectionId}`, method: "DELETE" }),
      invalidatesTags: ["YouTubeConnection", "YouTubeAnalytics"],
    }),
    getPublishableFilms: builder.query({
      query: () => ({ url: "/tenants/me/youtube/films" }),
      providesTags: ["FilmConsent"],
    }),
    getPublishJobs: builder.query({
      query: () => ({ url: "/tenants/me/youtube/publish-jobs" }),
      providesTags: ["YouTubeJobs"],
    }),
    publishToYouTube: builder.mutation({
      query: (body) => ({ url: "/tenants/me/youtube/publish-jobs", method: "POST", body }),
      invalidatesTags: ["YouTubeJobs"],
    }),
    editYouTubeVideo: builder.mutation({
      query: ({ id, ...body }) => ({ url: `/tenants/me/youtube/publish-jobs/${id}`, method: "PATCH", body }),
      invalidatesTags: ["YouTubeJobs"],
    }),
    setYouTubeThumbnail: builder.mutation({
      query: ({ id, file }) => {
        const formData = new FormData();
        formData.append("file", file);
        return { url: `/tenants/me/youtube/publish-jobs/${id}/thumbnail`, method: "PUT", body: formData };
      },
      invalidatesTags: ["YouTubeJobs"],
    }),
    cancelPublishJob: builder.mutation({
      query: (id) => ({ url: `/tenants/me/youtube/publish-jobs/${id}/cancel`, method: "POST" }),
      invalidatesTags: ["YouTubeJobs"],
    }),
    retryPublishJob: builder.mutation({
      query: (id) => ({ url: `/tenants/me/youtube/publish-jobs/${id}/retry`, method: "POST" }),
      invalidatesTags: ["YouTubeJobs"],
    }),
    getYouTubeAnalytics: builder.query({
      query: (days = 28) => ({ url: "/tenants/me/youtube/analytics", params: { days } }),
      providesTags: ["YouTubeAnalytics"],
    }),
    getExtensionTokens: builder.query({
      query: () => ({ url: "/tenants/me/extension/tokens" }),
      providesTags: ["ExtensionTokens"],
    }),
    pairExtension: builder.mutation({
      query: (label) => ({ url: "/tenants/me/extension/tokens", method: "POST", body: { label } }),
      invalidatesTags: ["ExtensionTokens"],
    }),
    revokeExtensionToken: builder.mutation({
      query: (id) => ({ url: `/tenants/me/extension/tokens/${id}`, method: "DELETE" }),
      invalidatesTags: ["ExtensionTokens"],
    }),
    adminPlatformYouTube: builder.query({
      query: () => ({ url: opsAdminUrl("/tenants/youtube/platform-connection") }),
      providesTags: ["PlatformYouTube"],
    }),
    adminStartPlatformYouTube: builder.mutation({
      query: () => ({ url: opsAdminUrl("/tenants/youtube/platform-connection/start"), method: "POST" }),
    }),
    adminDisconnectPlatformYouTube: builder.mutation({
      query: () => ({ url: opsAdminUrl("/tenants/youtube/platform-connection"), method: "DELETE" }),
      invalidatesTags: ["PlatformYouTube"],
    }),

    // ---- Rules 41-42: shared YouTube quota (ops) and the brand directory ----
    searchBrands: builder.query({
      query: ({ industry, country, q, size }) => ({
        url: "/tenants/me/outreach/brand-search",
        params: { industry, ...(country ? { country } : {}), ...(q ? { q } : {}), ...(size ? { size } : {}) },
      }),
    }),
    addCompaniesToAudience: builder.mutation({
      query: ({ audienceId, companyIds }) => ({
        url: `/tenants/me/outreach/audiences/${audienceId}/add-companies`, method: "POST", body: { companyIds },
      }),
      invalidatesTags: ["Audiences", "AudienceLeads", "BrandCredits"],
    }),
    adminYouTubeQuota: builder.query({
      query: () => ({ url: opsAdminUrl("/tenants/youtube/quota") }),
      providesTags: ["YouTubeQuota"],
    }),
    adminSetYouTubeQuota: builder.mutation({
      query: (body) => ({ url: opsAdminUrl("/tenants/youtube/quota"), method: "PUT", body }),
      invalidatesTags: ["YouTubeQuota"],
    }),
    getDirectories: builder.query({
      query: () => ({ url: "/tenants/me/outreach/directories" }),
    }),
    searchPeople: builder.query({
      query: ({ industry, country, title, q }) => ({
        url: "/tenants/me/outreach/people-search",
        params: { ...(industry ? { industry } : {}), ...(country ? { country } : {}), ...(title ? { title } : {}), ...(q ? { q } : {}) },
      }),
    }),
    addPeopleToAudience: builder.mutation({
      query: ({ audienceId, personIds }) => ({
        url: `/tenants/me/outreach/audiences/${audienceId}/add-people`, method: "POST", body: { personIds },
      }),
      invalidatesTags: ["Audiences", "AudienceLeads"],
    }),
    // Looks up emails for the audience's leads that have none, by their website (shared credits).
    findAudienceEmails: builder.mutation({
      query: (audienceId) => ({ url: `/tenants/me/outreach/audiences/${audienceId}/find-emails`, method: "POST" }),
      invalidatesTags: ["Audiences", "AudienceLeads", "BrandCredits"],
    }),
    addLeadContactPoint: builder.mutation({
      query: ({ leadId, value }) => ({ url: `/tenants/me/outreach/leads/${leadId}/contact-points`, method: "POST", body: { value } }),
      invalidatesTags: ["Audiences", "AudienceLeads"],
    }),
    adminImportBrandDirectory: builder.mutation({
      query: (file) => {
        const formData = new FormData();
        formData.append("file", file);
        return { url: opsAdminUrl("/tenants/outreach/brand-directory/import"), method: "POST", body: formData };
      },
    }),
    adminBrandCredits: builder.query({
      query: () => ({ url: opsAdminUrl("/tenants/outreach/brand-directory/credits") }),
      providesTags: ["BrandCredits"],
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetMyPublicProfileQuery,
  useUpdateMyPublicProfileMutation,
  useLazyCheckHandleQuery,
  useGetMyChannelQuery,
  useLinkChannelMutation,
  useVerifyChannelMutation,
  useSyncChannelMutation,
  useGetMyVideosQuery,
  useGetMyShowcaseQuery,
  usePickVideoMutation,
  useUpdateShowcaseItemMutation,
  useRemoveShowcaseItemMutation,
  useUploadShowcaseVideoMutation,
  useReorderShowcaseMutation,
  useGetYouTubeKitQuery,
  useRecordMarketingConsentMutation,
  useLinkPlatformFilmMutation,
  useRequestOfficialUploadMutation,
  useGetOfficialUploadQuery,
  useGetMyVisibilityQuery,
  useAdminShowcaseRescoreMutation,
  useAdminShowcaseReportsQuery,
  useAdminShowcaseHideItemMutation,
  useAdminLandingItemsQuery,
  useAdminPlaceOnLandingMutation,
  useAdminShowcaseProfileStatusMutation,
  useAdminShowcaseHealthQuery,
  useAdminShowcaseProbeMutation,
  useAdminOnboardingBackfillMutation,
  useGetMyInquiriesQuery,
  useAdminRequestRoutingQuery,
  useAdminSetRoutingStrategyMutation,
  useAdminSetCreatorAcceptingMutation,
  useAdminAssignRequestMutation,
  useAdminExpireRequestMutation,
  useExpireInquiryMutation,
  useGetRequestSettingsQuery,
  useSaveRequestSettingsMutation,
  useAcceptInquiryMutation,
  useGetInquiryImageQuery,
  useSetInquiryStatusMutation,
  useConvertInquiryMutation,
  useGetOutreachOverviewQuery,
  usePreviewOutreachMutation,
  useSendOutreachMutation,
  useGetOutreachHistoryQuery,
  useGetOutreachReachQuery,
  useGetEmailTemplatesQuery,
  useCreateEmailTemplateMutation,
  useUpdateEmailTemplateMutation,
  useDeleteEmailTemplateMutation,
  useGetAudiencesQuery,
  useTestSendOutreachMutation,
  useFindAudienceEmailsMutation,
  useCreateAudienceMutation,
  useDeleteAudienceMutation,
  useUploadAudienceCsvMutation,
  useAddLeadToAudienceMutation,
  useGetAudienceLeadsQuery,
  useRemoveLeadFromAudienceMutation,
  useDiscardContactPointMutation,
  useSendToAudienceMutation,
  useGetOutreachAnalyticsQuery,
  useGetYouTubeConnectionQuery,
  usePublishFilmToProfileMutation,
  useGetPosterFramesQuery,
  useChoosePosterFrameMutation,
  useGetYouTubeChannelsQuery,
  useDisconnectYouTubeChannelMutation,
  useStartYouTubeConnectMutation,
  useDisconnectYouTubeMutation,
  useGetPublishableFilmsQuery,
  useGetPublishJobsQuery,
  usePublishToYouTubeMutation,
  useEditYouTubeVideoMutation,
  useSetYouTubeThumbnailMutation,
  useCancelPublishJobMutation,
  useRetryPublishJobMutation,
  useGetYouTubeAnalyticsQuery,
  useGetExtensionTokensQuery,
  usePairExtensionMutation,
  useRevokeExtensionTokenMutation,
  useAdminPlatformYouTubeQuery,
  useAdminStartPlatformYouTubeMutation,
  useAdminDisconnectPlatformYouTubeMutation,
  useBuyMailPackMutation,
  useLazySearchBrandsQuery,
  useAddCompaniesToAudienceMutation,
  useAdminYouTubeQuotaQuery,
  useAdminSetYouTubeQuotaMutation,
  useAdminBrandCreditsQuery,
  useAdminImportBrandDirectoryMutation,
  useGetDirectoriesQuery,
  useLazySearchPeopleQuery,
  useAddPeopleToAudienceMutation,
  useAddLeadContactPointMutation,
} = showcaseApi;
