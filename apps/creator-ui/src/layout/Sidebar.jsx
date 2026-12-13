// @ts-nocheck
import React, { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { selectTenantId, useGetWalletBalanceQuery } from "@dalaillama/shared-store";
import {
  BarChart3,
  CreditCard,
  FolderOpen,
  Heart,
  Home,
 
  Mail,
  Sparkles,
  UserCircle,
  Users,
  Wand2,
} from "lucide-react";
import WalletBalanceButton from "../components/billing/WalletBalanceButton.jsx";
import UpgradeCard from "./UpgradeCard.jsx";
import UserChip from "./UserChip.jsx";
import { CREATOR, WEDDING, isWeddingMode, setAppMode } from "../appMode.js";

/** Matches the Figma nav spec: Home, Projects, Plans & Brand, Cast Library, AI Editor,
 * Wallet & Billing. "Plans & Brand" is BrandPage.jsx -- brand context version history plus the
 * product library for that brand. Wallet & Billing has its own page (WalletBillingPage.jsx).
 * Subscription (creator-video plan management) is reachable via UpgradeCard's "Subscribe" CTA
 * below, not its own nav entry -- a second permanent nav item for it was judged redundant. */
const navItems = [
  { id: "home", label: "Home", icon: Home, path: "/" },
  { id: "projects", label: "Projects", icon: FolderOpen, path: "/", modal: "projects" },
  { id: "plans-brand", label: "Plans & Brand", icon: Sparkles, path: "/brand" },
  { id: "cast", label: "Cast Library", icon: Users, path: "/cast-library" },
  { id: "ai-editor", label: "AI Editor", icon: Wand2, path: "/editor" },
  { id: "wallet-billing", label: "Wallet & Billing", icon: CreditCard, path: "/wallet-billing" },
  // Creator Showcase: the public profile, YouTube channel, showcase videos and brand requests.
  { id: "profile", label: "Profile", icon: UserCircle, path: "/profile" },
  // Outreach to brands with templates, audiences, analytics and YouTube publishing.
  { id: "marketing", label: "Marketing", icon: Mail, path: "/marketing" },
  // Wedding cards for couples (invitation studio); separate from video projects.
  { id: "wedding-cards", label: "Wedding cards", icon: Heart, path: "/wedding-cards" },
];

/** Wedding mode (came from the wedding invitation page): just their invitation. */
const weddingItems = [{ id: "wedding-cards", label: "My invitation", icon: Heart, path: "/wedding-cards" }];

/** Switches door and reloads, so the whole app (onboarding, home) follows the new mode. */
const switchMode = (mode) => {
  setAppMode(mode);
  window.location.assign(mode === WEDDING ? "/wedding-cards" : "/");
};

export default function Sidebar() {
  const wedding = isWeddingMode();
  const items = wedding ? weddingItems : navItems;
  const location = useLocation();
  const navigate = useNavigate();
  const activeId = useMemo(() => activeIdFor(location.pathname, location.hash), [location.pathname, location.hash]);
  const tenantId = useSelector(selectTenantId);
  const { data: wallet, isFetching: walletLoading } = useGetWalletBalanceQuery(tenantId, {
    skip: !tenantId,
    pollingInterval: 15000,
    refetchOnFocus: true,
  });

  useEffect(() => {
    const hashId = location.hash?.replace("#", "");
    if (!hashId || location.pathname !== "/planner") return;
    if (hashId === "projects") {
      window.dispatchEvent(new CustomEvent("creator:open-projects"));
    }
    window.requestAnimationFrame(() => scrollToSection(hashId, "auto"));
  }, [location.hash, location.pathname]);

  const handleNavClick = (event, item) => {
    event.preventDefault();
    if (item.modal) {
      if (location.pathname !== item.path) {
        navigate(item.path);
        window.setTimeout(() => window.dispatchEvent(new CustomEvent(`creator:open-${item.modal}`)), 80);
      } else {
        window.dispatchEvent(new CustomEvent(`creator:open-${item.modal}`));
      }
      return;
    }
    if (item.hash) {
      navigate({ pathname: item.path, hash: item.hash });
    } else {
      navigate(item.path);
    }
  };

  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 border-r border-white/10 bg-[#05070d]/96 px-4 py-5 backdrop-blur lg:flex lg:flex-col">
        <a href="/" onClick={(event) => handleNavClick(event, items[0])} className="mb-8 flex items-center gap-3 px-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-600 shadow-lg shadow-purple-900/30">
            <BarChart3 size={22} />
          </div>
          <div>
            <p className="text-lg font-bold">Dalaillama</p>
            <p className="text-xs font-medium text-slate-400">{wedding ? "Wedding invitations" : "Creator Studio"}</p>
          </div>
        </a>

        <nav className="space-y-1">
          {items.map((item) => {
            const { id, label, icon: Icon } = item;
            const isActive = activeId === id;

            return (
              <a
                key={id}
                href={item.hash ? `${item.path}#${item.hash}` : item.path}
                onClick={(event) => handleNavClick(event, item)}
                className={`flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-semibold transition-all ${
                  isActive ? "bg-purple-600 text-white shadow-lg shadow-purple-950/30" : "text-slate-400 hover:bg-white/5 hover:text-white"
                }`}
              >
                <Icon size={18} />
                <span className="min-w-0 flex-1">{label}</span>
              </a>
            );
          })}
        </nav>

        <div className="mt-auto space-y-4">
          <button type="button" onClick={() => switchMode(wedding ? CREATOR : WEDDING)}
                  className="w-full rounded-lg border border-white/10 px-3 py-2 text-left text-xs font-semibold text-slate-400 hover:bg-white/5 hover:text-white">
            {wedding ? "Make videos? Open the creator studio →" : "Planning your own wedding? Wedding invitations →"}
          </button>
          {!wedding && <WalletBalanceButton
            wallet={wallet}
            isLoading={walletLoading}
            onRecharge={() => window.dispatchEvent(new CustomEvent("creator:open-recharge"))}
          />}
          {!wedding && <UpgradeCard />}
          <UserChip />
        </div>
      </aside>

      <nav className={`fixed inset-x-0 bottom-0 z-50 grid ${wedding ? "grid-cols-2" : "grid-cols-9"} border-t border-white/10 bg-[#05070d]/95 px-2 py-2 backdrop-blur lg:hidden`}>
        {items.map((item) => (
          <a
            key={item.id}
            href={item.hash ? `${item.path}#${item.hash}` : item.path}
            onClick={(event) => handleNavClick(event, item)}
            className={`flex flex-col items-center gap-1 rounded-lg py-2 text-[10px] font-semibold ${activeId === item.id ? "text-purple-300" : "text-slate-500"}`}
          >
            <item.icon size={18} />
            <span>{wedding ? item.label : item.label.split(" ")[0]}</span>
          </a>
        ))}
        {wedding && (
          <button type="button" onClick={() => switchMode(CREATOR)} className="flex flex-col items-center gap-1 rounded-lg py-2 text-[10px] font-semibold text-slate-500">
            <Wand2 size={18} />
            <span>Creator studio</span>
          </button>
        )}
      </nav>
    </>
  );
}

function activeIdFor(pathname, hash) {
  if (pathname === "/wedding-cards") return "wedding-cards";
  const hashId = hash?.replace("#", "");
  if (pathname === "/planner" && hashId) {
    const match = navItems.find((item) => item.hash === hashId);
    if (match) return match.id;
  }
  const match = navItems.find((item) => item.path === pathname && !item.hash);
  if (match) return match.id;
  return "home";
}

function scrollToSection(id, behavior = "smooth") {
  const target = document.getElementById(id);
  if (!target) return;
  target.scrollIntoView({ behavior, block: "start" });
}
