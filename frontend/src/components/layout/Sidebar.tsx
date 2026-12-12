"use client";

import { motion } from "framer-motion";
import {
  BarChart3,
  CheckSquare,
  ChevronsLeft,
  ChevronsRight,
  Home,
  Plug,
  Search,
  Settings,
  Sparkles,
  Upload,
  Users,
  Video,
  Zap,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { spring } from "@/components/ui/motion";
import { api } from "@/lib/api";
import { cn } from "@/lib/format";
import type { DashboardStats } from "@/lib/types";
import { useApp } from "./AppContext";
import { Logo } from "./Logo";

const NAV = [
  { href: "/", label: "Home", icon: Home },
  { href: "/meetings", label: "Notebook", icon: Video },
  { href: "/tasks", label: "Action Items", icon: CheckSquare },
  { href: "/search", label: "Global Search", icon: Search },
  { href: "/uploads", label: "Uploads", icon: Upload },
];

const NAV_SECONDARY = [
  { href: "/integrations", label: "Integrations", icon: Plug },
  { href: "/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/team", label: "Team", icon: Users },
  { href: "/settings", label: "Settings", icon: Settings },
];

const PLAN_MINUTES = 800;

export function Sidebar({ mobileOpen, onNavigate }: { mobileOpen: boolean; onNavigate: () => void }) {
  const pathname = usePathname();
  const { openNewMeeting, sidebarCollapsed, toggleSidebar, dataVersion } = useApp();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  // The mobile drawer always shows labels.
  const collapsed = sidebarCollapsed && !mobileOpen;

  useEffect(() => {
    api
      .stats()
      .then(setStats)
      .catch(() => {});
  }, [dataVersion]);

  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));
  const used = stats?.total_minutes ?? 0;
  const usedPct = Math.min(100, (used / PLAN_MINUTES) * 100);

  const renderItem = ({ href, label, icon: Icon }: (typeof NAV)[number]) => {
    const active = isActive(href);
    return (
      <Link
        key={href}
        href={href}
        onClick={onNavigate}
        title={collapsed ? label : undefined}
        className={cn(
          "group relative flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] font-medium transition-colors",
          collapsed && "justify-center px-0",
          active ? "text-white" : "text-rail-text hover:bg-white/[0.04] hover:text-white",
        )}
      >
        {active && (
          <motion.span
            layoutId="nav-active"
            transition={spring}
            className="absolute inset-0 rounded-lg bg-white/[0.08] ring-1 ring-white/[0.06]"
          >
            <span className="brand-gradient absolute -left-3 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full" />
          </motion.span>
        )}
        <Icon
          className={cn(
            "relative h-[18px] w-[18px] shrink-0 transition-colors",
            active ? "text-[#c4b5fd]" : "text-rail-text/80 group-hover:text-white",
          )}
        />
        {!collapsed && <span className="relative truncate">{label}</span>}
      </Link>
    );
  };

  return (
    <aside
      className={cn(
        "fixed inset-y-0 left-0 z-40 flex flex-col border-r border-rail-line bg-rail text-rail-text transition-[width,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] lg:translate-x-0",
        mobileOpen ? "translate-x-0" : "-translate-x-full",
        collapsed ? "w-[76px]" : "w-64",
      )}
    >
      {/* subtle brand glow at the top of the rail */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-[radial-gradient(ellipse_at_top_left,rgba(124,58,237,0.28),transparent_70%)]" />

      <div className={cn("relative flex h-16 items-center", collapsed ? "justify-center" : "justify-between px-5")}>
        <Link href="/" onClick={onNavigate} aria-label="Home">
          <Logo compact={collapsed} />
        </Link>
        {!collapsed && (
          <button
            onClick={toggleSidebar}
            className="hidden rounded-md p-1 text-rail-text/70 transition-colors hover:bg-white/5 hover:text-white lg:block"
            aria-label="Collapse sidebar"
            title="Collapse sidebar"
          >
            <ChevronsLeft className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className={cn("relative pb-4", collapsed ? "px-3" : "px-4")}>
        <button
          onClick={() => {
            openNewMeeting("upload");
            onNavigate();
          }}
          title="Capture meeting"
          className={cn(
            "brand-gradient glow-brand flex w-full items-center justify-center gap-2 rounded-xl text-[13px] font-semibold text-white transition-transform active:scale-[0.97]",
            collapsed ? "h-11" : "h-10 px-3",
          )}
        >
          <Zap className="h-4 w-4" fill="currentColor" />
          {!collapsed && "Capture Meeting"}
        </button>
      </div>

      <nav className={cn("scroll-thin relative flex-1 space-y-0.5 overflow-y-auto", collapsed ? "px-3" : "px-4")}>
        {NAV.map(renderItem)}
        {collapsed ? (
          <div className="mx-auto my-4 h-px w-8 bg-rail-line" />
        ) : (
          <div className="px-3 pb-1.5 pt-6 text-[10px] font-semibold uppercase tracking-[0.12em] text-rail-text/50">Workspace</div>
        )}
        {NAV_SECONDARY.map(renderItem)}
      </nav>

      {collapsed ? (
        <div className="relative flex flex-col items-center gap-2 p-3">
          <div className="relative h-10 w-10" title={`${used} of ${PLAN_MINUTES} minutes used`}>
            <svg viewBox="0 0 36 36" className="h-10 w-10 -rotate-90">
              <circle cx="18" cy="18" r="15" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="3" />
              <circle
                cx="18"
                cy="18"
                r="15"
                fill="none"
                stroke="url(#usage)"
                strokeWidth="3"
                strokeLinecap="round"
                strokeDasharray={`${(usedPct / 100) * 94.2} 94.2`}
              />
              <defs>
                <linearGradient id="usage">
                  <stop offset="0%" stopColor="#7c3aed" />
                  <stop offset="100%" stopColor="#ec4899" />
                </linearGradient>
              </defs>
            </svg>
            <Sparkles className="absolute inset-0 m-auto h-3.5 w-3.5 text-[#c4b5fd]" />
          </div>
          <button
            onClick={toggleSidebar}
            className="hidden rounded-md p-1.5 text-rail-text/70 hover:bg-white/5 hover:text-white lg:block"
            aria-label="Expand sidebar"
            title="Expand sidebar"
          >
            <ChevronsRight className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <div className="relative m-4 rounded-2xl border border-rail-line bg-rail-2 p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-[13px] font-semibold text-white">
              <Sparkles className="h-4 w-4 text-[#c4b5fd]" />
              Free plan
            </div>
            <span className="rounded-full bg-white/[0.06] px-2 py-0.5 text-[10px] font-semibold text-rail-text">Storage</span>
          </div>
          <div className="mt-3 flex items-baseline justify-between text-xs">
            <span className="tabular-nums text-white">
              {used} <span className="text-rail-text/70">/ {PLAN_MINUTES} mins</span>
            </span>
            <span className="tabular-nums text-rail-text/70">{Math.round(usedPct)}%</span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/[0.08]">
            <motion.div
              className="brand-gradient h-full rounded-full"
              initial={{ width: 0 }}
              animate={{ width: `${Math.max(usedPct, 2)}%` }}
              transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
            />
          </div>
          <p className="mt-2 text-[11px] text-rail-text/70">
            {stats ? `${stats.meeting_count} meetings · AI summaries unlimited` : "Transcription minutes"}
          </p>
          <Link
            href="/settings?tab=billing"
            onClick={onNavigate}
            className="mt-3 flex h-8 items-center justify-center rounded-lg bg-white/[0.08] text-xs font-semibold text-white transition-colors hover:bg-white/[0.14]"
          >
            Upgrade to Pro
          </Link>
        </div>
      )}
    </aside>
  );
}
