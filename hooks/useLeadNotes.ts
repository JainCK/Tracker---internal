"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import type { Tables } from "@/lib/database.types";

export type LeadNoteRow = Tables<"lead_notes">;

export function useLeadNotes(leadId: string | null) {
  return useQuery<LeadNoteRow[]>({
    queryKey: ["lead-notes", leadId],
    enabled: Boolean(leadId),
    queryFn: async () => {
      if (!leadId) return [];
      const supabase = createClient();
      const { data, error } = await supabase
        .from("lead_notes")
        .select("*")
        .eq("lead_id", leadId)
        .order("created_at", { ascending: false });

      if (error) throw new Error(error.message);
      return data ?? [];
    },
  });
}

export function useAddLeadNote(leadId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (body: string) => {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      const { error } = await supabase.from("lead_notes").insert({
        lead_id: leadId,
        body: body.trim(),
        created_by: user?.id ?? null,
      });
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["lead-notes", leadId] });
      void queryClient.invalidateQueries({ queryKey: ["leads"] });
    },
  });
}

export function useDeleteLeadNote(leadId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (noteId: string) => {
      const supabase = createClient();
      const { error } = await supabase
        .from("lead_notes")
        .delete()
        .eq("id", noteId);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["lead-notes", leadId] });
      void queryClient.invalidateQueries({ queryKey: ["leads"] });
    },
  });
}
