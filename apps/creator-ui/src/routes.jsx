// @ts-nocheck
import React, { lazy } from "react";
import { Navigate } from "react-router-dom";
const PlannerPage = lazy(() => import("./pages/PlannerPage.jsx"));
const PatchEditorPage = lazy(() => import("./pages/PatchEditorPage.jsx"));
const HomePage = lazy(() => import("./pages/HomePage.jsx"));
import { isWeddingMode } from "./appMode.js";

/** Couples (wedding mode) have no creator home: their invitation is their home. */
const ModeHome = () => (isWeddingMode() ? <Navigate to="/wedding-cards" replace /> : <HomePage />);
const BrandPage = lazy(() => import("./pages/BrandPage.jsx"));
const ProjectRequirementPage = lazy(() => import("./pages/ProjectRequirementPage.jsx"));
const ProjectPage = lazy(() => import("./pages/ProjectPage.jsx"));
const WalletBillingPage = lazy(() => import("./pages/WalletBillingPage.jsx"));
const SubscriptionPage = lazy(() => import("./pages/SubscriptionPage.jsx"));
const CastLibraryPage = lazy(() => import("./pages/CastLibraryPage.jsx"));
const AdminOpsPage = lazy(() => import("./pages/AdminOpsPage.jsx"));
const MarketingPage = lazy(() => import("./pages/MarketingPage.jsx"));
const CreatorProfilePage = lazy(() => import("./pages/CreatorProfilePage.jsx"));
const WeddingCardsPage = lazy(() => import("./pages/WeddingCardsPage.jsx"));
const RequestsPage = lazy(() => import("./pages/RequestsPage.jsx"));

const routes = [
  { index: true, element: <ModeHome /> },
  { path: "planner", element: <PlannerPage /> },
  { path: "brand", element: <BrandPage /> },
  { path: "wallet-billing", element: <WalletBillingPage /> },
  { path: "subscription", element: <SubscriptionPage /> },
  { path: "cast-library", element: <CastLibraryPage /> },
  // Lead management / creator outbound email (business identity + composer).
  { path: "marketing", element: <MarketingPage /> },
  // Creator Showcase: public profile, YouTube channel, showcase videos, visibility ladder.
  { path: "profile", element: <CreatorProfilePage /> },
  // Wedding cards: the invitation studio, opened as this creator (separate from video projects).
  { path: "wedding-cards", element: <WeddingCardsPage /> },
  // Brand requests from the public profile; the alert email links here.
  { path: "requests", element: <RequestsPage /> },
  // Ops dashboard. Component enforces both host (ops.dalaillama.in) and role (dalai_admin);
  // adding the route unconditionally keeps routes.jsx simple and defers gating to the page.
  { path: "admin", element: <AdminOpsPage /> },
  { path: "home", element: <Navigate to="/" replace /> },
  { path: "requirements/:requirementId", element: <ProjectRequirementPage /> },
  { path: "projects/:projectId", element: <ProjectPage /> },
  { path: "editor", element: <PatchEditorPage /> },
  { path: "patch-editor", element: <Navigate to="/editor" replace /> },
  { path: "generate-shorts", element: <Navigate to="/#projects" replace /> },
  { path: "shorts-history", element: <Navigate to="/#projects" replace /> },
  { path: "shorts", element: <Navigate to="/#projects" replace /> },
  { path: "trends", element: <Navigate to="/#ideas" replace /> },
  { path: "generated-ideas", element: <Navigate to="/#generated-ideas" replace /> },
  { path: "storyline", element: <Navigate to="/#script" replace /> },
  { path: "script", element: <Navigate to="/#screenplay" replace /> },
  { path: "audience", element: <Navigate to="/#audience" replace /> },
  { path: "cast", element: <Navigate to="/#cast" replace /> },
  { path: "generate", element: <Navigate to="/#ideas" replace /> },
  { path: "storyboards", element: <Navigate to="/#storyboard" replace /> },
  { path: "storyboards/:projectId", element: <Navigate to="/#storyboard" replace /> },
  { path: "saved", element: <Navigate to="/#saved" replace /> },
  { path: "history", element: <Navigate to="/#history" replace /> },
];

export default routes;
