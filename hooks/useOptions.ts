"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import type { Tables } from "@/lib/database.types";

export type OptionRow = Tables<"options">;
export type OptionCategory =
  "lead_status" | "call_stage" | "whatsapp_status" | "industry";

export const OPTIONS_QUERY_KEY = ["options"] as const;

async function fetchOptions(): Promise<OptionRow[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("options")
    .select("*")
    .order("sort_order", { ascending: true })
    .order("label", { ascending: true });

  if (error) {
    throw new Error(error.message);
  }
  return data ?? [];
}

export function useOptions() {
  const query = useQuery({
    queryKey: OPTIONS_QUERY_KEY,
    queryFn: fetchOptions,
    staleTime: 5 * 60 * 1000,
  });

  const grouped = useMemo(() => {
    const byCategory: Record<OptionCategory, OptionRow[]> = {
      lead_status: [],
      call_stage: [],
      whatsapp_status: [],
      industry: [],
    };
    const activeByCategory: Record<OptionCategory, OptionRow[]> = {
      lead_status: [],
      call_stage: [],
      whatsapp_status: [],
      industry: [],
    };
    const optionById = new Map<string, OptionRow>();

    for (const opt of query.data ?? []) {
      optionById.set(opt.id, opt);
      const cat = opt.category as OptionCategory;
      if (cat in byCategory) {
        byCategory[cat].push(opt);
        if (opt.is_active) {
          activeByCategory[cat].push(opt);
        }
      }
    }

    return { byCategory, activeByCategory, optionById };
  }, [query.data]);

  return {
    options: query.data ?? [],
    ...grouped,
    isLoading: query.isLoading,
    error: query.error,
  };
}
