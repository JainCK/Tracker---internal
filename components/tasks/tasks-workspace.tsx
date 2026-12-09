"use client";

import { useMemo, useState } from "react";
import { Columns3, List, Plus } from "lucide-react";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { useProfiles } from "@/hooks/useProfiles";
import {
  useDeleteTask,
  useTasks,
  useUpdateTaskState,
  type TaskState,
} from "@/hooks/useTasks";
import { CreateTaskDialog } from "@/components/tasks/create-task-dialog";
import { TaskCard } from "@/components/tasks/task-card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type TaskFilterTab = "mine" | "assigned_by_me" | "all";
type ViewMode = "list" | "board";

const BOARD_COLUMNS: Array<{ state: TaskState; label: string }> = [
  { state: "todo", label: "To do" },
  { state: "in_progress", label: "In progress" },
  { state: "done", label: "Done" },
];

export function TasksWorkspace({
  highlightTaskId,
}: {
  highlightTaskId?: string;
}) {
  const currentUser = useCurrentUser();
  const isAdmin = currentUser?.role === "admin";
  const currentUserId = currentUser?.id ?? "";

  const [tab, setTab] = useState<TaskFilterTab>("mine");
  const [viewMode, setViewMode] = useState<ViewMode>("list");
  const [createOpen, setCreateOpen] = useState(false);

  const { data: tasks = [], isLoading, error } = useTasks();
  const { profiles, profileById } = useProfiles();
  const updateState = useUpdateTaskState();
  const deleteTask = useDeleteTask();

  const filteredTasks = useMemo(() => {
    if (tab === "mine") {
      return tasks.filter((t) => t.assigned_to === currentUserId);
    }
    if (tab === "assigned_by_me") {
      return tasks.filter((t) => t.assigned_by === currentUserId);
    }
    return tasks;
  }, [tasks, tab, currentUserId]);

  const counts = useMemo(() => {
    return {
      mine: tasks.filter(
        (t) => t.assigned_to === currentUserId && t.state !== "done"
      ).length,
      assigned_by_me: tasks.filter(
        (t) => t.assigned_by === currentUserId && t.state !== "done"
      ).length,
      all: tasks.filter((t) => t.state !== "done").length,
    };
  }, [tasks, currentUserId]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Tasks</h1>
        </div>

        <div className="flex items-center gap-2">
          <div className="hidden rounded-lg border border-border bg-white p-0.5 md:flex">
            <button
              type="button"
              onClick={() => setViewMode("list")}
              className={cn(
                "inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium",
                viewMode === "list"
                  ? "bg-indigo-600 text-white"
                  : "text-slate-600 hover:text-slate-900"
              )}
            >
              <List className="h-3.5 w-3.5" />
              <span>List</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("board")}
              className={cn(
                "inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium",
                viewMode === "board"
                  ? "bg-indigo-600 text-white"
                  : "text-slate-600 hover:text-slate-900"
              )}
            >
              <Columns3 className="h-3.5 w-3.5" />
              <span>Board</span>
            </button>
          </div>

          {isAdmin && (
            <Button
              type="button"
              className="hidden min-h-[36px] md:inline-flex"
              onClick={() => setCreateOpen(true)}
            >
              <Plus className="h-4 w-4" />
              <span>New task</span>
            </Button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setTab("mine")}
          className={cn(
            "min-h-[44px] rounded-lg border px-3.5 text-sm font-medium whitespace-nowrap md:min-h-[36px]",
            tab === "mine"
              ? "border-indigo-600 bg-indigo-600 text-white"
              : "border-border bg-white text-slate-700 hover:bg-slate-50"
          )}
        >
          My tasks ({counts.mine})
        </button>

        {isAdmin && (
          <>
            <button
              type="button"
              onClick={() => setTab("assigned_by_me")}
              className={cn(
                "min-h-[44px] rounded-lg border px-3.5 text-sm font-medium whitespace-nowrap md:min-h-[36px]",
                tab === "assigned_by_me"
                  ? "border-indigo-600 bg-indigo-600 text-white"
                  : "border-border bg-white text-slate-700 hover:bg-slate-50"
              )}
            >
              Assigned by me ({counts.assigned_by_me})
            </button>
            <button
              type="button"
              onClick={() => setTab("all")}
              className={cn(
                "min-h-[44px] rounded-lg border px-3.5 text-sm font-medium whitespace-nowrap md:min-h-[36px]",
                tab === "all"
                  ? "border-indigo-600 bg-indigo-600 text-white"
                  : "border-border bg-white text-slate-700 hover:bg-slate-50"
              )}
            >
              All ({counts.all})
            </button>
          </>
        )}
      </div>

      {isLoading ? (
        <div className="rounded-lg border border-border bg-white p-6 text-sm text-slate-500">
          Loading tasks…
        </div>
      ) : error ? (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error instanceof Error ? error.message : "Failed to load tasks"}
        </div>
      ) : filteredTasks.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-border bg-white p-8 text-center">
          <p className="text-sm text-slate-600">No tasks in this view.</p>
          {isAdmin && (
            <Button
              type="button"
              className="min-h-[44px] md:min-h-[36px]"
              onClick={() => setCreateOpen(true)}
            >
              <Plus className="h-4 w-4" />
              <span>New task</span>
            </Button>
          )}
        </div>
      ) : viewMode === "board" ? (
        <>
          {/* Mobile always shows stacked list */}
          <div className="space-y-2.5 md:hidden">
            {filteredTasks.map((task) => (
              <TaskCard
                key={task.id}
                task={task}
                profileById={profileById}
                currentUserId={currentUserId}
                isAdmin={isAdmin}
                isHighlighted={task.id === highlightTaskId}
                updating={updateState.isPending}
                onStateChange={(taskId, state) =>
                  updateState.mutate({ taskId, state })
                }
                onDelete={(id) => deleteTask.mutate(id)}
              />
            ))}
          </div>

          <div className="hidden gap-4 md:grid md:grid-cols-3">
            {BOARD_COLUMNS.map((col) => {
              const colTasks = filteredTasks.filter(
                (t) => t.state === col.state
              );
              return (
                <div
                  key={col.state}
                  className="space-y-2.5 rounded-lg border border-border bg-slate-100/70 p-3"
                >
                  <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                    {col.label} ({colTasks.length})
                  </h2>
                  <div className="space-y-2.5">
                    {colTasks.map((task) => (
                      <TaskCard
                        key={task.id}
                        task={task}
                        profileById={profileById}
                        currentUserId={currentUserId}
                        isAdmin={isAdmin}
                        isHighlighted={task.id === highlightTaskId}
                        updating={updateState.isPending}
                        onStateChange={(taskId, state) =>
                          updateState.mutate({ taskId, state })
                        }
                        onDelete={(id) => deleteTask.mutate(id)}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      ) : (
        <div className="space-y-2.5">
          {filteredTasks.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              profileById={profileById}
              currentUserId={currentUserId}
              isAdmin={isAdmin}
              isHighlighted={task.id === highlightTaskId}
              updating={updateState.isPending}
              onStateChange={(taskId, state) =>
                updateState.mutate({ taskId, state })
              }
              onDelete={(id) => deleteTask.mutate(id)}
            />
          ))}
        </div>
      )}

      {isAdmin && (
        <>
          <CreateTaskDialog
            open={createOpen}
            profiles={profiles}
            onClose={() => setCreateOpen(false)}
          />
          <button
            type="button"
            aria-label="New task"
            onClick={() => setCreateOpen(true)}
            className="fixed bottom-20 right-4 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-indigo-600 text-white shadow-lg transition-transform hover:bg-indigo-700 active:scale-95 md:hidden"
          >
            <Plus className="h-6 w-6" />
          </button>
        </>
      )}
    </div>
  );
}
