"use client";

import React, { useEffect, useState } from "react";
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
  Sun,
  Moon,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Menu,
  X,
  User,
  MoreHorizontal,
} from "lucide-react";
import { Logo } from "./Logo";
import { useTheme } from "../providers/ThemeProvider";
import { apiRequest, clearAuthToken, getAuthToken } from "@/lib/api";
import type { AuthUser } from "@/lib/types";

const NAV_ITEMS = [
  { label: "Overview", href: "/dashboard", icon: LayoutDashboard },
  { label: "Mock Interviews", href: "/dashboard/interviews", icon: Mic },
  { label: "Resume Analyzer", href: "/dashboard/resume", icon: FileText },
  { label: "Performance Analytics", href: "/dashboard/analytics", icon: BarChart3 },
  { label: "Interview History", href: "/dashboard/history", icon: History },
  { label: "Settings", href: "/dashboard/settings", icon: Settings },
  { label: "Help & Support", href: "/dashboard/help", icon: HelpCircle },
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
  const [moreOpen, setMoreOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [profileOpen, setProfileOpen] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);

  useEffect(() => {
    if (!getAuthToken()) return;
    apiRequest<AuthUser>("/api/auth/me")
      .then(setUser)
      .catch(() => {
        setUser(null);
      });
  }, []);

  if (hideChrome) {
    return <div className="min-h-screen bg-background">{children}</div>;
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

  const handleSignOut = () => {
    clearAuthToken();
    setProfileOpen(false);
    router.push("/login");
  };

  const initials = user?.name
    ? user.name
        .split(" ")
        .map((n) => n[0])
        .join("")
        .slice(0, 2)
        .toUpperCase()
    : "U";

  return (
    <div className="min-h-screen flex bg-background text-foreground">
      <aside
        className={`hidden md:flex flex-col border-r border-border bg-surface transition-all duration-200 shrink-0 ${
          collapsed ? "w-[72px]" : "w-64"
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-border px-4">
          <Logo href="/dashboard" compact={collapsed} />
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-surface-muted hover:text-foreground transition-colors cursor-pointer"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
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
                    ? "bg-primary-soft text-primary-text"
                    : "text-muted-foreground hover:bg-surface-muted hover:text-foreground"
                } ${collapsed ? "justify-center px-2" : ""}`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}
        </nav>
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 md:hidden bg-black/50"
          onClick={() => setMobileOpen(false)}
        >
          <div
            className="h-full w-72 bg-surface border-r border-border flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex h-16 items-center justify-between border-b border-border px-4">
              <Logo href="/dashboard" />
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close menu"
                className="rounded-lg p-1.5 text-muted-foreground"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 p-3" aria-label="Mobile drawer navigation">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${
                      active ? "bg-primary-soft text-primary-text" : "text-muted-foreground"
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

      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border bg-surface/90 backdrop-blur-md px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="md:hidden rounded-lg p-2 text-muted-foreground hover:bg-surface-muted"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden sm:block">
              <p className="text-xs font-medium text-muted-foreground">
                {user ? (
                  <>
                    Signed in as <span className="text-foreground">{user.name}</span>
                  </>
                ) : (
                  <Link href="/login" className="text-primary-text hover:underline">
                    Sign in to save your progress
                  </Link>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <form onSubmit={handleSearchSubmit} className="relative hidden sm:block w-56 lg:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search interviews, resume..."
                aria-label="Search workspace"
                className="h-9 w-full rounded-lg border border-border bg-background pl-9 pr-3 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
              />
            </form>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
            >
              {resolvedTheme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <div className="relative">
              <button
                type="button"
                aria-expanded={profileOpen}
                onClick={() => setProfileOpen((o) => !o)}
                className="flex items-center gap-2 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs font-medium hover:border-border-strong transition-colors cursor-pointer"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-md bg-primary text-[11px] font-semibold text-primary-foreground">
                  {initials}
                </span>
                <span className="hidden md:inline text-foreground">
                  {user?.name || "Account"}
                </span>
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-xl border border-border bg-surface py-1 shadow-lg z-40">
                  {user && (
                    <div className="border-b border-border px-3 py-2.5">
                      <p className="text-xs font-semibold">{user.name}</p>
                      <p className="text-[11px] text-muted-foreground truncate">{user.email}</p>
                    </div>
                  )}
                  <Link
                    href="/dashboard/settings"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-2 px-3 py-2 text-xs text-foreground hover:bg-surface-muted"
                  >
                    <User className="h-3.5 w-3.5 text-muted-foreground" />
                    Account &amp; Settings
                  </Link>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-error hover:bg-surface-muted cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main id="main-content" className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 md:pb-8 max-w-[1360px] w-full mx-auto">
          {children}
        </main>
      </div>

      {moreOpen && (
        <div
          className="fixed inset-0 z-40 md:hidden bg-black/40"
          onClick={() => setMoreOpen(false)}
        >
          <div
            className="fixed bottom-16 left-3 right-3 rounded-xl border border-border bg-surface p-2 shadow-xl space-y-1"
            onClick={(e) => e.stopPropagation()}
          >
            <Link
              href="/dashboard/analytics"
              onClick={() => setMoreOpen(false)}
              className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-foreground hover:bg-surface-muted"
            >
              <BarChart3 className="h-4 w-4 text-primary-text" />
              Performance Analytics
            </Link>
            <Link
              href="/dashboard/settings"
              onClick={() => setMoreOpen(false)}
              className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-foreground hover:bg-surface-muted"
            >
              <Settings className="h-4 w-4 text-primary-text" />
              Settings
            </Link>
            <Link
              href="/dashboard/help"
              onClick={() => setMoreOpen(false)}
              className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-foreground hover:bg-surface-muted"
            >
              <HelpCircle className="h-4 w-4 text-primary-text" />
              Help &amp; Support
            </Link>
          </div>
        </div>
      )}

      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-30 flex md:hidden items-center justify-around border-t border-border bg-surface/95 backdrop-blur-md py-2 px-1"
      >
        {[
          { label: "Overview", href: "/dashboard", icon: LayoutDashboard },
          { label: "Practice", href: "/dashboard/interviews", icon: Mic },
          { label: "Resume", href: "/dashboard/resume", icon: FileText },
          { label: "History", href: "/dashboard/history", icon: History },
        ].map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMoreOpen(false)}
              className={`flex flex-col items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-medium ${
                active ? "text-primary-text" : "text-muted-foreground"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setMoreOpen((o) => !o)}
          aria-expanded={moreOpen}
          className={`flex flex-col items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-medium cursor-pointer ${
            moreOpen ||
            isActive("/dashboard/settings") ||
            isActive("/dashboard/help") ||
            isActive("/dashboard/analytics")
              ? "text-primary-text"
              : "text-muted-foreground"
          }`}
        >
          <MoreHorizontal className="h-4 w-4" />
          <span>More</span>
        </button>
      </nav>
    </div>
  );
}
