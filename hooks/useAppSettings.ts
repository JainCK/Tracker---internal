"use client";

import { useQuery } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";

export interface AppSettingsValues {
  coldGapDays: number;
  coldMaxAttempts: number;
}

export const APP_SETTINGS_QUERY_KEY = ["app_settings"] as const;

async function fetchAppSettings(): Promise<AppSettingsValues> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("app_settings")
    .select("key, value")
    .in("key", ["cold_gap_days", "cold_max_attempts"]);

  if (error) throw new Error(error.message);

  let coldGapDays = 3;
  let coldMaxAttempts = 3;

  for (const row of data ?? []) {
    if (row.key === "cold_gap_days" && typeof row.value === "number") {
      coldGapDays = row.value;
    } else if (
      row.key === "cold_max_attempts" &&
      typeof row.value === "number"
    ) {
      coldMaxAttempts = row.value;
    }
  }

  return { coldGapDays, coldMaxAttempts };
}

export function useAppSettings() {
  return useQuery<AppSettingsValues>({
    queryKey: APP_SETTINGS_QUERY_KEY,
    queryFn: fetchAppSettings,
    staleTime: 5 * 60 * 1000,
  });
}
