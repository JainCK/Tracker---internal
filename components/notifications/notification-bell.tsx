"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck } from "lucide-react";
import {
  useMarkNotificationsRead,
  useNotifications,
} from "@/hooks/useNotifications";
import { formatRelativeTime } from "@/lib/dates";
import { getNotificationUrl } from "@/lib/notification-links";
import { cn } from "@/lib/utils";

export function NotificationBell() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const { notifications, unreadCount } = useNotifications();
  const markRead = useMarkNotificationsRead();

  function handleItemClick(id: string, kind: string, refId: string | null) {
    setOpen(false);
    markRead.mutate([id]);
    router.push(getNotificationUrl(kind, refId));
  }

  return (
    <div className="relative hidden md:block">
      <button
        type="button"
        aria-label={`Notifications (${unreadCount} unread)`}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-20" onClick={() => setOpen(false)} />
          <div
            role="dialog"
            aria-label="Notifications list"
            className="absolute right-0 top-full z-30 mt-2 w-80 overflow-hidden rounded-xl border border-border bg-white shadow-lg"
          >
            <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
              <span className="text-sm font-semibold text-slate-900">
                Notifications
              </span>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={() => markRead.mutate(undefined)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-800"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  <span>Mark all read</span>
                </button>
              )}
            </div>

            <div className="max-h-80 divide-y divide-border overflow-y-auto">
              {notifications.length === 0 ? (
                <p className="p-6 text-center text-sm text-slate-500">
                  No notifications yet.
                </p>
              ) : (
                notifications.slice(0, 10).map((n) => {
                  const unread = n.read_at === null;
                  return (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => handleItemClick(n.id, n.kind, n.ref_id)}
                      className={cn(
                        "flex w-full items-start gap-2.5 px-4 py-3 text-left transition-colors hover:bg-slate-50",
                        unread && "bg-indigo-50/40"
                      )}
                    >
                      <span
                        className={cn(
                          "mt-1.5 h-2 w-2 shrink-0 rounded-full",
                          unread ? "bg-indigo-600" : "bg-transparent"
                        )}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm text-slate-800">{n.message}</p>
                        <p className="mt-0.5 text-xs text-slate-400">
                          {formatRelativeTime(n.created_at)}
                        </p>
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            <div className="border-t border-border bg-slate-50 px-4 py-2 text-center">
              <Link
                href="/notifications"
                onClick={() => setOpen(false)}
                className="text-xs font-medium text-indigo-600 hover:text-indigo-800"
              >
                View all &amp; push settings
              </Link>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
