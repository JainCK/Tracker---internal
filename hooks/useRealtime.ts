"use client";

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { NOTIFICATIONS_QUERY_KEY } from "@/hooks/useNotifications";
import { TASKS_QUERY_KEY } from "@/hooks/useTasks";

export function useRealtime() {
  const currentUser = useCurrentUser();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!currentUser?.id) return;

    const supabase = createClient();
    const pendingKeys = new Set<string>();
    let timer: ReturnType<typeof setTimeout> | null = null;

    function scheduleInvalidate(...keys: string[]) {
      for (const k of keys) pendingKeys.add(k);
      if (timer) return;
      timer = setTimeout(() => {
        timer = null;
        const batch = Array.from(pendingKeys);
        pendingKeys.clear();
        for (const key of batch) {
          void queryClient.invalidateQueries({ queryKey: [key] });
        }
      }, 150);
    }

    const channel = supabase
      .channel(`bdm-realtime:${currentUser.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "leads" },
        () =>
          scheduleInvalidate(
            "leads",
            "lead-counts",
            "lead-timeline",
            "team-overview",
            "deleted-leads"
          )
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "businesses" },
        () => scheduleInvalidate("leads", "deleted-leads")
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "contacts" },
        () => scheduleInvalidate("leads", "deleted-leads")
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
        { event: "*", schema: "public", table: "touchpoints" },
        () => scheduleInvalidate("leads", "lead-timeline", "team-overview")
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
          filter: `user_id=eq.${currentUser.id}`,
        },
        () => scheduleInvalidate(NOTIFICATIONS_QUERY_KEY[0])
      )
      .subscribe();

    return () => {
      if (timer) clearTimeout(timer);
      void supabase.removeChannel(channel);
    };
  }, [currentUser?.id, queryClient]);
}
