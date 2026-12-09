"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import type { CreateTaskInput } from "@/lib/schemas";
import type { Database } from "@/lib/database.types";

export type TaskState = Database["public"]["Enums"]["task_state"];

export interface TaskItem {
  id: string;
  title: string;
  description: string | null;
  assigned_to: string;
  assigned_by: string;
  lead_id: string | null;
  due_date: string | null;
  priority: number;
  state: TaskState;
  created_at: string;
  completed_at: string | null;
  lead: {
    id: string;
    business: { name: string } | null;
    contact: { full_name: string } | null;
  } | null;
}

export const TASKS_QUERY_KEY = ["tasks"] as const;

export function useTasks() {
  return useQuery<TaskItem[]>({
    queryKey: TASKS_QUERY_KEY,
    queryFn: async () => {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("tasks")
        .select(
          "id, title, description, assigned_to, assigned_by, lead_id, due_date, priority, state, created_at, completed_at, lead:leads(id, business:businesses(name), contact:contacts(full_name))"
        )
        .order("state", { ascending: true })
        .order("due_date", { ascending: true, nullsFirst: false })
        .order("priority", { ascending: true })
        .order("created_at", { ascending: false });

      if (error) throw new Error(error.message);
      return (data ?? []) as unknown as TaskItem[];
    },
  });
}

async function triggerTaskPush(taskId: string): Promise<void> {
  try {
    await fetch("/api/push/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ taskId }),
    });
  } catch {
    // Cron dispatch acts as fallback if immediate push fails
  }
}

export function useCreateTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: CreateTaskInput): Promise<string> => {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const { data, error } = await supabase
        .from("tasks")
        .insert({
          title: input.title.trim(),
          description: input.description?.trim() || null,
          assigned_to: input.assignedTo,
          assigned_by: user.id,
          lead_id: input.leadId,
          due_date: input.dueDate || null,
          priority: input.priority,
          state: "todo",
        })
        .select("id")
        .single();

      if (error || !data) {
        throw new Error(error?.message ?? "Failed to create task");
      }

      if (input.assignedTo !== user.id) {
        void triggerTaskPush(data.id);
      }

      return data.id;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: TASKS_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
  });
}

export function useUpdateTaskState() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (vars: { taskId: string; state: TaskState }) => {
      const supabase = createClient();
      const { error } = await supabase
        .from("tasks")
        .update({ state: vars.state })
        .eq("id", vars.taskId);

      if (error) throw new Error(error.message);

      if (vars.state === "done") {
        void triggerTaskPush(vars.taskId);
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: TASKS_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
  });
}

export function useDeleteTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (taskId: string) => {
      const supabase = createClient();
      const { error } = await supabase.from("tasks").delete().eq("id", taskId);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: TASKS_QUERY_KEY });
    },
  });
}
