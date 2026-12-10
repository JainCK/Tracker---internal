"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BellRing, Phone, X } from "lucide-react";
import {
  CALL_REMINDERS_EVENT,
  CALL_REMINDERS_STORAGE_KEY,
  findDueAndNextReminder,
  formatTime12h,
  getCallReminders,
  getReminderTelUrl,
  markCallReminderFired,
  type CallReminder,
} from "@/lib/call-reminders";

const MAX_TIMEOUT_MS = 60 * 60 * 1000;

async function showBrowserAlert(reminder: CallReminder) {
  if (typeof window === "undefined" || !("Notification" in window)) return;
  if (Notification.permission !== "granted") return;

  const title = `Call Reminder · ${formatTime12h(reminder.dueTime)}`;
  const body = `${reminder.businessName} (${reminder.contactName})`;

  try {
    if ("serviceWorker" in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) {
        await reg.showNotification(title, {
          body,
          icon: "/icons/icon-192.png",
          badge: "/icons/icon-192.png",
          data: { url: "/today" },
        });
        return;
      }
    }
    new Notification(title, { body, icon: "/icons/icon-192.png" });
  } catch {
    // In-app alert banner remains visible even if OS notification fails
  }
}

export function CallReminderBridge() {
  const [activeAlerts, setActiveAlerts] = useState<CallReminder[]>([]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;

    function evaluate() {
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }

      const { due, nextDelayMs } = findDueAndNextReminder(getCallReminders());

      if (due.length > 0) {
        for (const r of due) {
          markCallReminderFired(r.leadId);
          void showBrowserAlert(r);
        }
        setActiveAlerts((prev) => {
          const existingIds = new Set(prev.map((p) => p.leadId));
          const merged = [...prev];
          for (const r of due) {
            if (!existingIds.has(r.leadId)) merged.push(r);
          }
          return merged;
        });
      }

      if (nextDelayMs !== null) {
        timer = setTimeout(
          evaluate,
          Math.min(nextDelayMs, MAX_TIMEOUT_MS) + 250
        );
      }
    }

    evaluate();

    const onStorage = (e: StorageEvent) => {
      if (e.key === CALL_REMINDERS_STORAGE_KEY) evaluate();
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") evaluate();
    };

    window.addEventListener(CALL_REMINDERS_EVENT, evaluate);
    window.addEventListener("storage", onStorage);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      if (timer) clearTimeout(timer);
      window.removeEventListener(CALL_REMINDERS_EVENT, evaluate);
      window.removeEventListener("storage", onStorage);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  if (activeAlerts.length === 0) return null;

  return (
    <div
      aria-live="assertive"
      className="fixed bottom-20 right-4 z-50 flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2 md:bottom-5"
    >
      {activeAlerts.map((r) => {
        const telUrl = getReminderTelUrl(r.phoneE164);
        return (
          <div
            key={r.leadId}
            role="alert"
            className="flex items-start gap-3 rounded-xl border border-indigo-200 bg-white p-3.5 shadow-lg"
          >
            <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <BellRing className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">
                Call Reminder · {formatTime12h(r.dueTime)} IST
              </p>
              <p className="truncate text-sm font-semibold text-slate-900">
                {r.businessName}
              </p>
              <p className="truncate text-xs text-slate-600">{r.contactName}</p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {telUrl && (
                  <a
                    href={telUrl}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-md bg-indigo-600 px-2.5 text-xs font-medium text-white hover:bg-indigo-700"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    <span>Call</span>
                  </a>
                )}
                <Link
                  href="/today"
                  onClick={() =>
                    setActiveAlerts((prev) =>
                      prev.filter((item) => item.leadId !== r.leadId)
                    )
                  }
                  className="inline-flex min-h-[36px] items-center rounded-md border border-border px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Open Today
                </Link>
              </div>
            </div>
            <button
              type="button"
              aria-label="Dismiss call reminder"
              onClick={() =>
                setActiveAlerts((prev) =>
                  prev.filter((item) => item.leadId !== r.leadId)
                )
              }
              className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
