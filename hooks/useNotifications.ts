"use client";

import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import type { Tables } from "@/lib/database.types";

export type NotificationRow = Tables<"notifications">;

export const NOTIFICATIONS_QUERY_KEY = ["notifications"] as const;

export function useNotifications() {
  const currentUser = useCurrentUser();

  const query = useQuery<NotificationRow[]>({
    queryKey: NOTIFICATIONS_QUERY_KEY,
    enabled: Boolean(currentUser?.id),
    queryFn: async () => {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("notifications")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw new Error(error.message);
      return data ?? [];
    },
  });

  const unreadCount = useMemo(
    () => (query.data ?? []).filter((n) => n.read_at === null).length,
    [query.data]
  );

  return {
    notifications: query.data ?? [],
    unreadCount,
    isLoading: query.isLoading,
    error: query.error,
  };
}

export function useMarkNotificationsRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (ids?: string[]) => {
      const supabase = createClient();
      const nowIso = new Date().toISOString();

      let query = supabase
        .from("notifications")
        .update({ read_at: nowIso })
        .is("read_at", null);

      if (ids && ids.length > 0) {
        query = query.in("id", ids);
      }

      const { error } = await query;
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: NOTIFICATIONS_QUERY_KEY,
      });
    },
  });
}
