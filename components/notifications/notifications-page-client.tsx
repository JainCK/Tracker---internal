"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, BellOff, CheckCheck, Send } from "lucide-react";
import {
  useMarkNotificationsRead,
  useNotifications,
} from "@/hooks/useNotifications";
import { usePushSubscription } from "@/hooks/usePushSubscription";
import { formatDateTimeIst } from "@/lib/dates";
import { getNotificationUrl } from "@/lib/notification-links";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export function NotificationsPageClient() {
  const router = useRouter();
  const { notifications, unreadCount, isLoading, error } = useNotifications();
  const markRead = useMarkNotificationsRead();
  const push = usePushSubscription();
  const [testNotice, setTestNotice] = useState<string | null>(null);

  async function handleSendTest() {
    setTestNotice(null);
    try {
      const msg = await push.sendTest();
      setTestNotice(msg);
    } catch {
      // push.error displays failure details
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Alerts</h1>
          <p className="text-sm text-slate-500">
            Daily 9:00 AM IST reminders and task updates.
          </p>
        </div>
        {unreadCount > 0 && (
          <Button
            type="button"
            variant="outline"
            className="min-h-[44px] w-full sm:w-auto md:min-h-[36px]"
            disabled={markRead.isPending}
            onClick={() => markRead.mutate(undefined)}
          >
            <CheckCheck className="h-4 w-4" />
            <span>Mark all read ({unreadCount})</span>
          </Button>
        )}
      </div>

      {/* Push notifications control card */}
      <Card>
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-0.5">
            <p className="text-sm font-semibold text-slate-900">
              Web Push notifications
            </p>
            <p className="text-xs text-slate-500">
              {!push.supported
                ? "Push notifications are not supported in this browser (on iOS 16.4+, install to Home Screen first)."
                : push.isSubscribed
                  ? "Enabled on this device."
                  : push.permission === "denied"
                    ? "Blocked in browser settings. Enable notifications for this site to subscribe."
                    : "Get notified on this device for daily follow-ups and assigned tasks."}
            </p>
            {push.error && <p className="text-xs text-red-600">{push.error}</p>}
            {testNotice && (
              <p className="text-xs text-emerald-700">{testNotice}</p>
            )}
          </div>

          {push.supported && (
            <div className="flex flex-wrap items-center gap-2">
              {push.isSubscribed && (
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-[44px] shrink-0 md:min-h-[36px]"
                  disabled={push.busy}
                  onClick={() => void handleSendTest()}
                >
                  <Send className="h-4 w-4" />
                  <span>Test push</span>
                </Button>
              )}
              <Button
                type="button"
                variant={push.isSubscribed ? "outline" : "default"}
                className="min-h-[44px] shrink-0 md:min-h-[36px]"
                disabled={push.busy || push.permission === "denied"}
                onClick={() => {
                  setTestNotice(null);
                  void (push.isSubscribed
                    ? push.unsubscribe()
                    : push.subscribe());
                }}
              >
                {push.isSubscribed ? (
                  <>
                    <BellOff className="h-4 w-4" />
                    <span>{push.busy ? "Updating…" : "Disable push"}</span>
                  </>
                ) : (
                  <>
                    <Bell className="h-4 w-4" />
                    <span>{push.busy ? "Enabling…" : "Enable push"}</span>
                  </>
                )}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {isLoading ? (
        <div className="rounded-lg border border-border bg-white p-6 text-sm text-slate-500">
          Loading alerts…
        </div>
      ) : error ? (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error instanceof Error ? error.message : "Failed to load alerts"}
        </div>
      ) : notifications.length === 0 ? (
        <div className="rounded-lg border border-border bg-white p-8 text-center text-sm text-slate-500">
          No notifications yet.
        </div>
      ) : (
        <div className="space-y-2">
          {notifications.map((n) => {
            const unread = n.read_at === null;
            return (
              <button
                key={n.id}
                type="button"
                onClick={() => {
                  if (unread) markRead.mutate([n.id]);
                  router.push(getNotificationUrl(n.kind, n.ref_id));
                }}
                className={cn(
                  "flex w-full items-start gap-3 rounded-lg border p-4 text-left transition-colors",
                  unread
                    ? "border-indigo-200 bg-indigo-50/50 hover:bg-indigo-50"
                    : "border-border bg-white hover:bg-slate-50"
                )}
              >
                <span
                  className={cn(
                    "mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full",
                    unread ? "bg-indigo-600" : "bg-slate-200"
                  )}
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-slate-900">
                    {n.message}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {formatDateTimeIst(n.created_at)}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
