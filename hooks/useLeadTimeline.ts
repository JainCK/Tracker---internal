"use client";

import { useQuery } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import type { Tables } from "@/lib/database.types";

export type TouchpointRow = Tables<"touchpoints">;
export type FollowupRow = Tables<"followups">;

export interface StatusHistoryRow {
  id: number;
  at: string;
  actor: string | null;
  old_status_id: string | null;
  new_status_id: string | null;
}

export type TimelineItem =
  | {
      kind: "touchpoint";
      id: string;
      at: string;
      actorId: string | null;
      data: TouchpointRow;
    }
  | {
      kind: "followup";
      id: string;
      at: string;
      actorId: string | null;
      data: FollowupRow;
    }
  | {
      kind: "status";
      id: string;
      at: string;
      actorId: string | null;
      data: StatusHistoryRow;
    };

export function useLeadTimeline(leadId: string | null) {
  return useQuery<TimelineItem[]>({
    queryKey: ["lead-timeline", leadId],
    enabled: Boolean(leadId),
    queryFn: async () => {
      if (!leadId) return [];
      const supabase = createClient();

      const [tpRes, fuRes, stRes] = await Promise.all([
        supabase
          .from("touchpoints")
          .select("*")
          .eq("lead_id", leadId)
          .order("happened_at", { ascending: false }),
        supabase
          .from("followups")
          .select("*")
          .eq("lead_id", leadId)
          .order("created_at", { ascending: false }),
        supabase.rpc("lead_status_history", { p_lead: leadId }),
      ]);

      if (tpRes.error) throw new Error(tpRes.error.message);
      if (fuRes.error) throw new Error(fuRes.error.message);
      if (stRes.error) throw new Error(stRes.error.message);

      const items: TimelineItem[] = [];

      for (const tp of tpRes.data ?? []) {
        items.push({
          kind: "touchpoint",
          id: `tp-${tp.id}`,
          at: tp.happened_at,
          actorId: tp.created_by,
          data: tp,
        });
      }

      for (const fu of fuRes.data ?? []) {
        items.push({
          kind: "followup",
          id: `fu-${fu.id}`,
          at: fu.completed_at ?? fu.created_at,
          actorId: fu.created_by,
          data: fu,
        });
      }

      for (const st of stRes.data ?? []) {
        items.push({
          kind: "status",
          id: `st-${st.id}`,
          at: st.at,
          actorId: st.actor,
          data: st,
        });
      }

      items.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
      return items;
    },
  });
}
