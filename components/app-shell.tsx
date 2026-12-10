"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  CalendarCheck,
  CheckSquare,
  ChevronDown,
  Shield,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { LogoutButton } from "@/components/logout-button";
import { NotificationBell } from "@/components/notifications/notification-bell";
import { CallReminderBridge } from "@/components/notifications/call-reminder-bridge";
import { CurrentUserProvider, type CurrentUser } from "@/hooks/useCurrentUser";
import { useNotifications } from "@/hooks/useNotifications";
import { useRealtime } from "@/hooks/useRealtime";

function RealtimeBridge() {
  useRealtime();
  return null;
}

interface AppShellProps {
  user: CurrentUser;
  children: React.ReactNode;
}

const PRIMARY_NAV = [
  { href: "/today", label: "Today", icon: CalendarCheck },
  { href: "/leads", label: "Leads", icon: Users },
  { href: "/tasks", label: "Tasks", icon: CheckSquare },
] as const;

const ADMIN_NAV = [
  { href: "/admin/overview", label: "Overview" },
  { href: "/admin/activity", label: "Activity" },
  { href: "/admin/users", label: "Users" },
  { href: "/admin/options", label: "Options" },
  { href: "/admin/settings", label: "Settings" },
  { href: "/admin/deleted", label: "Closed & Deleted" },
] as const;

function MobileAlertsNavLink({ active }: { active: boolean }) {
  const { unreadCount } = useNotifications();
  return (
    <Link
      href="/notifications"
      className={cn(
        "relative flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-xs font-medium transition-colors",
        active ? "text-indigo-600" : "text-slate-500 hover:text-slate-900"
      )}
    >
      <div className="relative">
        <Bell className="h-5 w-5" />
        {unreadCount > 0 && (
          <span className="absolute -right-2 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </div>
      <span>Alerts</span>
    </Link>
  );
}

export function AppShell({ user, children }: AppShellProps) {
  const pathname = usePathname();
  const [adminOpen, setAdminOpen] = useState(false);

  const isAdmin = user.role === "admin";
  const isAdminRoute = pathname.startsWith("/admin");

  return (
    <CurrentUserProvider value={user}>
      <RealtimeBridge />
      <CallReminderBridge />
      <div className="min-h-screen bg-slate-50 text-slate-900">
        {/* Desktop & Mobile Top Header */}
        <header className="sticky top-0 z-30 border-b border-border bg-white">
          <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4">
            <div className="flex items-center gap-6">
              <Link
                href="/today"
                className="flex items-center gap-2 text-base font-semibold tracking-tight text-slate-900"
              >
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600 text-xs font-bold text-white">
                  B
                </span>
                <span>BDM Tracker</span>
              </Link>

              {/* Desktop Primary Nav */}
              <nav
                aria-label="Main navigation"
                className="hidden items-center gap-1 md:flex"
              >
                {PRIMARY_NAV.map((item) => {
                  const active = pathname.startsWith(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={cn(
                        "rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
                        active
                          ? "bg-indigo-50 text-indigo-700"
                          : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                      )}
                    >
                      {item.label}
                    </Link>
                  );
                })}

                {isAdmin && (
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setAdminOpen((o) => !o)}
                      aria-expanded={adminOpen}
                      aria-haspopup="menu"
                      className={cn(
                        "inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
                        isAdminRoute
                          ? "bg-indigo-50 text-indigo-700"
                          : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                      )}
                    >
                      <span>Admin</span>
                      <ChevronDown className="h-4 w-4" />
                    </button>
                    {adminOpen && (
                      <>
                        <div
                          className="fixed inset-0 z-10"
                          onClick={() => setAdminOpen(false)}
                        />
                        <div
                          role="menu"
                          className="absolute left-0 top-full z-20 mt-1 w-44 rounded-lg border border-border bg-white p-1 shadow-md"
                        >
                          {ADMIN_NAV.map((sub) => (
                            <Link
                              key={sub.href}
                              href={sub.href}
                              role="menuitem"
                              onClick={() => setAdminOpen(false)}
                              className={cn(
                                "block rounded-md px-3 py-2 text-sm transition-colors",
                                pathname === sub.href
                                  ? "bg-indigo-50 font-medium text-indigo-700"
                                  : "text-slate-700 hover:bg-slate-100"
                              )}
                            >
                              {sub.label}
                            </Link>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                )}
              </nav>
            </div>

            {/* Right Controls */}
            <div className="flex items-center gap-2 sm:gap-3">
              {isAdmin && (
                <Link
                  href="/admin/users"
                  className={cn(
                    "inline-flex min-h-[44px] items-center gap-1 rounded-lg px-2.5 text-xs font-medium md:hidden",
                    isAdminRoute
                      ? "bg-indigo-50 text-indigo-700"
                      : "text-slate-600 hover:bg-slate-100"
                  )}
                >
                  <Shield className="h-4 w-4" />
                  <span>Admin</span>
                </Link>
              )}

              <NotificationBell />

              <div className="hidden items-center gap-2 sm:flex">
                <span className="text-sm font-medium text-slate-700">
                  {user.fullName}
                </span>
                <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium capitalize text-slate-600">
                  {user.role}
                </span>
              </div>

              <LogoutButton />
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="mx-auto max-w-7xl px-4 py-4 pb-24 md:py-6 md:pb-8">
          {children}
        </main>

        {/* Mobile Bottom Nav (< 768px) */}
        <nav
          aria-label="Mobile navigation"
          className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-white md:hidden"
        >
          <div className="grid grid-cols-4">
            {PRIMARY_NAV.map((item) => {
              const Icon = item.icon;
              const active = pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-xs font-medium transition-colors",
                    active
                      ? "text-indigo-600"
                      : "text-slate-500 hover:text-slate-900"
                  )}
                >
                  <Icon className="h-5 w-5" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
            <MobileAlertsNavLink
              active={pathname.startsWith("/notifications")}
            />
          </div>
        </nav>
      </div>
    </CurrentUserProvider>
  );
}
