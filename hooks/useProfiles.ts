"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import type { Tables } from "@/lib/database.types";

export type ProfileSummary = Pick<
  Tables<"profiles">,
  "id" | "full_name" | "role" | "is_active"
>;

export const PROFILES_QUERY_KEY = ["profiles", "active"] as const;

async function fetchActiveProfiles(): Promise<ProfileSummary[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("id, full_name, role, is_active")
    .eq("is_active", true)
    .order("full_name", { ascending: true });

  if (error) throw new Error(error.message);
  return data ?? [];
}

export function useProfiles() {
  const query = useQuery({
    queryKey: PROFILES_QUERY_KEY,
    queryFn: fetchActiveProfiles,
    staleTime: 5 * 60 * 1000,
  });

  const profileById = useMemo(() => {
    const map = new Map<string, ProfileSummary>();
    for (const p of query.data ?? []) {
      map.set(p.id, p);
    }
    return map;
  }, [query.data]);

  return {
    profiles: query.data ?? [],
    profileById,
    isLoading: query.isLoading,
    error: query.error,
  };
}
