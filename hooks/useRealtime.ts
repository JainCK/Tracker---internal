"use client";

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { NOTIFICATIONS_QUERY_KEY } from "@/hooks/useNotifications";
import { TASKS_QUERY_KEY } from "@/hooks/useTasks";

export function useRealtime() {
  const currentUser = useCurrentUser();
  const userId = currentUser?.id;
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!userId) return;

    const supabase = createClient();
    const pendingKeys = new Set<string>();
    let invalidateTimer: ReturnType<typeof setTimeout> | null = null;
    let disconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let activeChannel: ReturnType<typeof supabase.channel> | null = null;
    let disconnectedWhileHidden = false;

    function scheduleInvalidate(...keys: string[]) {
      for (const k of keys) pendingKeys.add(k);
      if (invalidateTimer) return;
      invalidateTimer = setTimeout(() => {
        invalidateTimer = null;
        const batch = Array.from(pendingKeys);
        pendingKeys.clear();
        for (const key of batch) {
          void queryClient.invalidateQueries({ queryKey: [key] });
        }
      }, 150);
    }

    function connect() {
      if (activeChannel) return;

      activeChannel = supabase
        .channel(`bdm-realtime:${userId}`)
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "leads" },
          (payload) => {
            const keys = [
              "leads",
              "lead-timeline",
              "team-overview",
              "deleted-leads",
            ];
            if (payload.eventType !== "UPDATE") {
              keys.push("lead-counts");
            } else {
              const oldRow = payload.old as Record<string, unknown>;
              const newRow = payload.new as Record<string, unknown>;
              if (
                oldRow.status_id !== newRow.status_id ||
                oldRow.next_followup_date !== newRow.next_followup_date ||
                oldRow.deleted_at !== newRow.deleted_at
              ) {
                keys.push("lead-counts");
              }
            }
            scheduleInvalidate(...keys);
          }
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "followups" },
          () =>
            scheduleInvalidate(
              "leads",
              "lead-counts",
              "lead-timeline",
              "team-overview"
            )
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "lead_notes" },
          () => scheduleInvalidate("lead-notes")
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "tasks" },
          () => scheduleInvalidate(TASKS_QUERY_KEY[0])
        )
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "notifications",
            filter: `user_id=eq.${userId}`,
          },
          () => scheduleInvalidate(NOTIFICATIONS_QUERY_KEY[0])
        )
        .subscribe();
    }

    function disconnect() {
      if (!activeChannel) return;
      const ch = activeChannel;
      activeChannel = null;
      void supabase.removeChannel(ch);
    }

    function handleVisibilityChange() {
      if (document.visibilityState === "hidden") {
        if (disconnectTimer) return;
        disconnectTimer = setTimeout(() => {
          disconnectTimer = null;
          if (document.visibilityState === "hidden" && activeChannel) {
            disconnectedWhileHidden = true;
            disconnect();
          }
        }, 3000);
      } else {
        if (disconnectTimer) {
          clearTimeout(disconnectTimer);
          disconnectTimer = null;
        }
        if (disconnectedWhileHidden) {
          disconnectedWhileHidden = false;
          connect();
          scheduleInvalidate(
            "leads",
            "lead-counts",
            TASKS_QUERY_KEY[0],
            NOTIFICATIONS_QUERY_KEY[0]
          );
        } else if (!activeChannel) {
          connect();
        }
      }
    }

    if (
      typeof document === "undefined" ||
      document.visibilityState === "visible"
    ) {
      connect();
    }

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      if (invalidateTimer) clearTimeout(invalidateTimer);
      if (disconnectTimer) clearTimeout(disconnectTimer);
      disconnect();
    };
  }, [userId, queryClient]);
}
