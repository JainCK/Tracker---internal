"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import type { LogTouchpointInput } from "@/lib/schemas";

export interface LogTouchpointResult {
  suggest_close: boolean;
  prompt_status: boolean;
  next_followup_date: string | null;
  cold_attempts: number;
}

export function useLogTouchpoint() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (
      input: LogTouchpointInput
    ): Promise<LogTouchpointResult> => {
      const supabase = createClient();
      const { data, error } = await supabase.rpc("log_touchpoint", {
        p_lead: input.leadId,
        p_channel: input.channel,
        p_outcome: input.outcome,
        p_note: input.note?.trim() || undefined,
        p_next_date: input.nextDate ?? undefined,
        p_next_channel: input.nextChannel ?? undefined,
        p_status_id: input.statusId ?? undefined,
      });

      if (error) throw new Error(error.message);

      const raw = (data ?? {}) as Partial<LogTouchpointResult>;
      return {
        suggest_close: Boolean(raw.suggest_close),
        prompt_status: Boolean(raw.prompt_status),
        next_followup_date: raw.next_followup_date ?? null,
        cold_attempts: Number(raw.cold_attempts ?? 0),
      };
    },
    onSuccess: (_data, vars) => {
      void queryClient.invalidateQueries({ queryKey: ["leads"] });
      void queryClient.invalidateQueries({ queryKey: ["lead-counts"] });
      void queryClient.invalidateQueries({
        queryKey: ["lead-timeline", vars.leadId],
      });
      void queryClient.invalidateQueries({
        queryKey: ["lead-notes", vars.leadId],
      });
    },
  });
}
