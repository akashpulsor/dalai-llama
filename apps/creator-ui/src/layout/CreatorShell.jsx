// @ts-nocheck
import React, { Suspense } from "react";
import { Loader2 } from "lucide-react";
import { Outlet } from "react-router-dom";
import CreatorTenantOnboardingModal from "../components/onboarding/CreatorTenantOnboardingModal.jsx";
import Sidebar from "./Sidebar.jsx";
import MobileTopBar from "./MobileTopBar.jsx";
import GlobalRechargeModal from "./GlobalRechargeModal.jsx";
import { isWeddingMode } from "../appMode.js";

export default function CreatorShell() {
  // A couple has one place to go: no sidebar, the slim top bar on every screen, the studio below.
  const wedding = isWeddingMode();
  return (
    <div className="creator-app min-h-screen text-white">
      {!wedding && <Sidebar />}
      <MobileTopBar everywhere={wedding} />
      {/* Extra top padding on mobile (lg:pt-0 removes it on desktop) to leave room for the
          MobileTopBar's fixed header. Bottom padding remains for the mobile bottom nav. */}
      {/* Wedding mode has no bottom nav on phones (one place to go), so no room is kept for it. */}
      <main className={wedding ? "min-h-screen pt-14" : "min-h-screen pb-24 pt-14 lg:pl-64 lg:pt-0"}>
        {/* Pages load on demand, so signing in and the wedding page don't wait for the video tools. */}
        <Suspense fallback={<div className="flex items-center justify-center p-10 text-slate-400"><Loader2 className="animate-spin" size={20} /></div>}>
          <Outlet />
        </Suspense>
      </main>
      {/* A couple has no creator workspace to set up. */}
      {!isWeddingMode() && <CreatorTenantOnboardingModal />}
      <GlobalRechargeModal />
    </div>
  );
}
