"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Mic,
  FileText,
  BarChart3,
  History,
  Settings,
  HelpCircle,
  Search,
  Bell,
  Sun,
  Moon,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Menu,
  X,
  User,
  Sparkles,
} from "lucide-react";
import { Logo } from "./Logo";
import { useTheme } from "../providers/ThemeProvider";
import { DEMO_USER } from "@/lib/demo-data";
import { Badge } from "../ui/Badge";

const NAV_ITEMS = [
  { label: "Overview", href: "/dashboard", icon: LayoutDashboard },
  { label: "Mock Interviews", href: "/dashboard/interviews", icon: Mic },
  { label: "Resume Analyzer", href: "/dashboard/resume", icon: FileText },
  { label: "Performance Analytics", href: "/dashboard/analytics", icon: BarChart3 },
  { label: "Interview History", href: "/dashboard/history", icon: History },
  { label: "Settings", href: "/dashboard/settings", icon: Settings },
  { label: "Help & Support", href: "/dashboard/help", icon: HelpCircle },
];

const NOTIFICATIONS = [
  {
    id: "n1",
    title: "Interview report ready",
    desc: "Distributed Systems & API Design scored 88/100.",
    time: "2h ago",
  },
  {
    id: "n2",
    title: "7-day practice streak",
    desc: "You completed at least 1 drill every day this week.",
    time: "1d ago",
  },
  {
    id: "n3",
    title: "Resume ATS check updated",
    desc: "3 missing skills detected for Backend roles.",
    time: "3d ago",
  },
];

export function DashboardShell({
  children,
  hideChrome = false,
}: {
  children: React.ReactNode;
  hideChrome?: boolean;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { resolvedTheme, toggleTheme } = useTheme();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  if (hideChrome) {
    return <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0B0F19]">{children}</div>;
  }

  const isActive = (href: string) => {
    if (href === "/dashboard") return pathname === "/dashboard";
    return pathname.startsWith(href);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim().toLowerCase();
    if (!q) return;
    if (q.includes("resume") || q.includes("ats")) router.push("/dashboard/resume");
    else if (q.includes("analyt") || q.includes("chart")) router.push("/dashboard/analytics");
    else if (q.includes("hist")) router.push("/dashboard/history");
    else if (q.includes("set")) router.push("/dashboard/settings");
    else router.push("/dashboard/interviews");
  };

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] dark:bg-[#0B0F19] text-[#172033] dark:text-[#F8FAFC]">
      {/* Desktop / Tablet Sidebar */}
      <aside
        className={`hidden md:flex flex-col border-r border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] transition-all duration-200 shrink-0 ${
          collapsed ? "w-[72px]" : "w-64"
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-[#E2E8F0] dark:border-[#1E293B] px-4">
          <Logo href="/dashboard" compact={collapsed} />
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] hover:text-[#172033] dark:hover:text-white transition-colors cursor-pointer"
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>
        </div>

        <nav className="flex-1 space-y-1 p-3 overflow-y-auto" aria-label="Dashboard navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                title={collapsed ? item.label : undefined}
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? "bg-[#5546E8]/10 text-[#5546E8] dark:bg-[#6355F5]/15 dark:text-[#A5B4FC]"
                    : "text-[#64748B] dark:text-[#94A3B8] hover:bg-[#F1F5F9] dark:hover:bg-[#1A2234] hover:text-[#172033] dark:hover:text-[#F8FAFC]"
                } ${collapsed ? "justify-center px-2" : ""}`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        {!collapsed && (
          <div className="p-3 border-t border-[#E2E8F0] dark:border-[#1E293B]">
            <div className="rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B0F19] p-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#172033] dark:text-[#F8FAFC] flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-[#5546E8]" />
                  Pro Workspace
                </span>
                <Badge variant="demo">Demo</Badge>
              </div>
              <p className="mt-1 text-[11px] text-[#64748B] dark:text-[#94A3B8] leading-relaxed">
                Interactive prototype with realistic sample metrics.
              </p>
            </div>
          </div>
        )}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 md:hidden bg-[#0B0F19]/50 backdrop-blur-[2px]"
          onClick={() => setMobileOpen(false)}
        >
          <div
            className="h-full w-72 bg-white dark:bg-[#111827] border-r border-[#E2E8F0] dark:border-[#1E293B] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex h-16 items-center justify-between border-b border-[#E2E8F0] dark:border-[#1E293B] px-4">
              <Logo href="/dashboard" />
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close menu"
                className="rounded-lg p-1.5 text-[#64748B]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 p-3">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${
                      active
                        ? "bg-[#5546E8]/10 text-[#5546E8] dark:text-[#A5B4FC]"
                        : "text-[#64748B] dark:text-[#94A3B8]"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[#E2E8F0] dark:border-[#1E293B] bg-white/90 dark:bg-[#111827]/90 backdrop-blur-md px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="md:hidden rounded-lg p-2 text-[#64748B] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B]"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden sm:block">
              <p className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
                Welcome back, <span className="text-[#172033] dark:text-[#F8FAFC]">{DEMO_USER.name}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <form onSubmit={handleSearchSubmit} className="relative hidden sm:block w-56 lg:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#94A3B8]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search interviews, resume..."
                className="h-9 w-full rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B0F19] pl-9 pr-3 text-xs text-[#172033] dark:text-[#F8FAFC] placeholder:text-[#94A3B8] focus:border-[#5546E8] focus:outline-none"
              />
            </form>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#0B0F19] text-[#64748B] hover:text-[#172033] dark:hover:text-white transition-colors cursor-pointer"
            >
              {resolvedTheme === "dark" ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((o) => !o);
                  setProfileOpen(false);
                }}
                aria-label="Notifications"
                className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#0B0F19] text-[#64748B] hover:text-[#172033] dark:hover:text-white transition-colors cursor-pointer"
              >
                <Bell className="h-4 w-4" />
                <span className="absolute top-2 right-2 h-1.5 w-1.5 rounded-full bg-[#5546E8]" />
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] shadow-lg z-40">
                  <div className="flex items-center justify-between border-b border-[#E2E8F0] dark:border-[#1E293B] px-4 py-3">
                    <span className="text-xs font-semibold">Notifications</span>
                    <Badge variant="indigo">3 new</Badge>
                  </div>
                  <div className="divide-y divide-[#E2E8F0] dark:divide-[#1E293B]">
                    {NOTIFICATIONS.map((n) => (
                      <div key={n.id} className="px-4 py-3 hover:bg-[#F8FAFC] dark:hover:bg-[#1A2234]">
                        <div className="flex items-center justify-between">
                          <p className="text-xs font-medium">{n.title}</p>
                          <span className="text-[11px] text-[#94A3B8]">{n.time}</span>
                        </div>
                        <p className="mt-0.5 text-xs text-[#64748B] dark:text-[#94A3B8]">
                          {n.desc}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Profile Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((o) => !o);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#0B0F19] px-2.5 py-1.5 text-xs font-medium hover:border-[#CBD5E1] dark:hover:border-[#334155] transition-colors cursor-pointer"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#5546E8] text-[11px] font-semibold text-white">
                  {DEMO_USER.avatarInitials}
                </span>
                <span className="hidden md:inline text-[#172033] dark:text-[#F8FAFC]">
                  {DEMO_USER.name}
                </span>
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] py-1 shadow-lg z-40">
                  <div className="border-b border-[#E2E8F0] dark:border-[#1E293B] px-3 py-2.5">
                    <p className="text-xs font-semibold">{DEMO_USER.name}</p>
                    <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] truncate">
                      {DEMO_USER.email}
                    </p>
                  </div>
                  <Link
                    href="/dashboard/settings"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-2 px-3 py-2 text-xs text-[#172033] dark:text-[#E2E8F0] hover:bg-[#F8FAFC] dark:hover:bg-[#1A2234]"
                  >
                    <User className="h-3.5 w-3.5 text-[#64748B]" />
                    Account & Settings
                  </Link>
                  <Link
                    href="/login"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-2 px-3 py-2 text-xs text-[#EF4444] hover:bg-[#FEF2F2] dark:hover:bg-[#EF4444]/10"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign out
                  </Link>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 md:pb-8 max-w-[1360px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-30 flex md:hidden items-center justify-around border-t border-[#E2E8F0] dark:border-[#1E293B] bg-white/95 dark:bg-[#111827]/95 backdrop-blur-md py-2 px-1"
      >
        {NAV_ITEMS.slice(0, 5).map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-medium ${
                active
                  ? "text-[#5546E8] dark:text-[#A5B4FC]"
                  : "text-[#64748B] dark:text-[#94A3B8]"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span className="truncate max-w-[60px]">{item.label.split(" ")[0]}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
