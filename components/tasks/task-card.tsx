"use client";

import Link from "next/link";
import { Building2, Calendar, Trash2 } from "lucide-react";
import type { TaskItem, TaskState } from "@/hooks/useTasks";
import type { ProfileSummary } from "@/hooks/useProfiles";
import { formatFollowupDate, todayIst } from "@/lib/dates";
import { cn } from "@/lib/utils";

interface TaskCardProps {
  task: TaskItem;
  profileById: Map<string, ProfileSummary>;
  currentUserId: string;
  isAdmin: boolean;
  isHighlighted?: boolean;
  updating?: boolean;
  onStateChange: (taskId: string, state: TaskState) => void;
  onDelete?: (taskId: string) => void;
}

const PRIORITY_META: Record<number, { label: string; dotClass: string }> = {
  1: { label: "High", dotClass: "bg-red-600" },
  2: { label: "Medium", dotClass: "bg-amber-500" },
  3: { label: "Low", dotClass: "bg-slate-400" },
};

export function TaskCard({
  task,
  profileById,
  currentUserId,
  isAdmin,
  isHighlighted = false,
  updating = false,
  onStateChange,
  onDelete,
}: TaskCardProps) {
  const assigneeName =
    profileById.get(task.assigned_to)?.full_name ?? "Team member";
  const assignerName = profileById.get(task.assigned_by)?.full_name ?? "Admin";
  const priority = PRIORITY_META[task.priority] ?? PRIORITY_META[2]!;
  const today = todayIst();
  const isOverdue = Boolean(
    task.due_date && task.due_date < today && task.state !== "done"
  );
  const canUpdateState = isAdmin || task.assigned_to === currentUserId;

  return (
    <div
      className={cn(
        "rounded-lg border bg-white p-4 transition-shadow",
        task.state === "done" && "opacity-75",
        isHighlighted
          ? "border-indigo-500 ring-2 ring-indigo-500/30"
          : isOverdue
            ? "border-red-200 bg-red-50/40"
            : "border-border"
      )}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex items-center gap-2">
            <span
              className={cn(
                "h-2.5 w-2.5 shrink-0 rounded-full",
                priority.dotClass
              )}
              title={`Priority: ${priority.label}`}
            />
            <h3
              className={cn(
                "text-sm font-semibold text-slate-900",
                task.state === "done" && "line-through text-slate-500"
              )}
            >
              {task.title}
            </h3>
          </div>

          {task.description && (
            <p className="whitespace-pre-wrap text-sm text-slate-600">
              {task.description}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
            <span>
              To: <strong className="text-slate-700">{assigneeName}</strong>
            </span>
            <span>By: {assignerName}</span>
            <span>Priority: {priority.label}</span>
            {task.due_date && (
              <span
                className={cn(
                  "inline-flex items-center gap-1 font-medium",
                  isOverdue ? "text-red-700" : "text-slate-600"
                )}
              >
                <Calendar className="h-3.5 w-3.5" />
                <span>{formatFollowupDate(task.due_date)}</span>
              </span>
            )}
          </div>

          {task.lead && (
            <div className="pt-0.5">
              <Link
                href="/leads?tab=all"
                className="inline-flex items-center gap-1.5 rounded-md bg-slate-100 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-indigo-50 hover:text-indigo-700"
              >
                <Building2 className="h-3.5 w-3.5" />
                <span>
                  {task.lead.business?.name ?? "Lead"}
                  {task.lead.contact?.full_name
                    ? ` · ${task.lead.contact.full_name}`
                    : ""}
                </span>
              </Link>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 sm:shrink-0">
          <select
            aria-label={`State for ${task.title}`}
            value={task.state}
            disabled={!canUpdateState || updating}
            onChange={(e) =>
              onStateChange(task.id, e.target.value as TaskState)
            }
            className="h-11 flex-1 rounded-lg border border-input bg-white px-3 text-base font-medium text-slate-900 disabled:opacity-50 sm:h-9 sm:w-36 sm:flex-initial sm:text-sm"
          >
            <option value="todo">To do</option>
            <option value="in_progress">In progress</option>
            <option value="done">Done</option>
          </select>

          {isAdmin && onDelete && (
            <button
              type="button"
              aria-label={`Delete task ${task.title}`}
              onClick={() => onDelete(task.id)}
              className="flex h-11 w-11 items-center justify-center rounded-lg border border-border text-slate-400 hover:bg-red-50 hover:text-red-600 sm:h-9 sm:w-9"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
