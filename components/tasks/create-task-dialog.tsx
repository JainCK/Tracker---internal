"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useCreateTask } from "@/hooks/useTasks";
import type { ProfileSummary } from "@/hooks/useProfiles";
import { createTaskSchema } from "@/lib/schemas";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface CreateTaskDialogProps {
  open: boolean;
  profiles: ProfileSummary[];
  onClose: () => void;
}

interface LeadOption {
  id: string;
  business_name: string;
  contact_name: string;
}

export function CreateTaskDialog({
  open,
  profiles,
  onClose,
}: CreateTaskDialogProps) {
  const createTask = useCreateTask();

  const defaultAssignee =
    profiles.find((p) => p.role === "user")?.id ?? profiles[0]?.id ?? "";

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [assignedTo, setAssignedTo] = useState(defaultAssignee);
  const [dueDate, setDueDate] = useState("");
  const [priority, setPriority] = useState("2");
  const [leadSearch, setLeadSearch] = useState("");
  const [leadOptions, setLeadOptions] = useState<LeadOption[]>([]);
  const [selectedLead, setSelectedLead] = useState<LeadOption | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setTitle("");
    setDescription("");
    setAssignedTo(defaultAssignee);
    setDueDate("");
    setPriority("2");
    setLeadSearch("");
    setLeadOptions([]);
    setSelectedLead(null);
    setError(null);
  }, [open, defaultAssignee]);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  useEffect(() => {
    const q = leadSearch.replace(/[%_,()]/g, " ").trim();
    if (!open || selectedLead || q.length < 2) {
      setLeadOptions([]);
      return;
    }

    let active = true;
    const timer = setTimeout(() => {
      const supabase = createClient();
      void supabase
        .from("lead_rows")
        .select("id, business_name, contact_name")
        .or(`business_name.ilike.%${q}%,contact_name.ilike.%${q}%`)
        .limit(6)
        .then(({ data }) => {
          if (!active) return;
          const valid = (data ?? []).filter((r): r is LeadOption =>
            Boolean(r.id && r.business_name && r.contact_name)
          );
          setLeadOptions(valid);
        });
    }, 250);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [open, leadSearch, selectedLead]);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const parsed = createTaskSchema.safeParse({
      title,
      description,
      assignedTo,
      dueDate: dueDate || null,
      priority,
      leadId: selectedLead?.id ?? null,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check task fields");
      return;
    }

    try {
      await createTask.mutateAsync(parsed.data);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create task");
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="New task"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92vh] w-full max-w-lg flex-col rounded-t-2xl bg-white shadow-xl sm:rounded-xl"
      >
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <h2 className="text-lg font-semibold text-slate-900">New task</h2>
          <button
            type="button"
            aria-label="Close dialog"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex-1 space-y-4 overflow-y-auto p-5"
          noValidate
        >
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="task-title">Title *</Label>
            <Input
              id="task-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Follow up with Acme Ltd decision maker"
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="task-desc">Description</Label>
            <textarea
              id="task-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional instructions or context…"
              className="w-full rounded-lg border border-input bg-white px-3 py-2 text-base text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:text-sm"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="task-assignee">Assign to *</Label>
              <select
                id="task-assignee"
                value={assignedTo}
                onChange={(e) => setAssignedTo(e.target.value)}
                className="flex h-11 w-full rounded-lg border border-input bg-white px-3 text-base text-slate-900 md:h-10 md:text-sm"
              >
                {profiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.full_name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="task-due">Due date</Label>
              <Input
                id="task-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="task-priority">Priority</Label>
              <select
                id="task-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="flex h-11 w-full rounded-lg border border-input bg-white px-3 text-base text-slate-900 md:h-10 md:text-sm"
              >
                <option value="1">High</option>
                <option value="2">Medium</option>
                <option value="3">Low</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="task-lead">Link lead (optional)</Label>
            {selectedLead ? (
              <div className="flex items-center justify-between rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-sm">
                <span className="font-medium text-slate-900">
                  {selectedLead.business_name} · {selectedLead.contact_name}
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setSelectedLead(null)}
                >
                  Clear
                </Button>
              </div>
            ) : (
              <>
                <Input
                  id="task-lead"
                  value={leadSearch}
                  onChange={(e) => setLeadSearch(e.target.value)}
                  placeholder="Search business or contact…"
                />
                {leadOptions.length > 0 && (
                  <div className="rounded-lg border border-border bg-slate-50 p-1">
                    {leadOptions.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setSelectedLead(opt);
                          setLeadOptions([]);
                        }}
                        className="flex w-full items-center justify-between rounded px-2.5 py-2 text-left text-sm hover:bg-white"
                      >
                        <span className="font-medium text-slate-900">
                          {opt.business_name}
                        </span>
                        <span className="text-xs text-slate-500">
                          {opt.contact_name}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>

          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              className="min-h-[44px] md:min-h-[40px]"
              onClick={onClose}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="min-h-[44px] md:min-h-[40px]"
              disabled={createTask.isPending}
            >
              {createTask.isPending ? "Creating…" : "Create task"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
