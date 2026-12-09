"use client";

import { useState } from "react";
import { RotateCcw, Trash2 } from "lucide-react";
import {
  DEFAULT_LEADS_FILTER,
  useDeletedLeads,
  useHardDeleteLead,
  useLeads,
  useRestoreLead,
  useSoftDeleteLead,
  useUpdateLeadCell,
} from "@/hooks/useLeads";
import { useOptions } from "@/hooks/useOptions";
import { formatRelativeTime } from "@/lib/dates";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export function DeletedLeadsManager() {
  const [view, setView] = useState<"deleted" | "closed">("deleted");
  const [confirmHardDeleteId, setConfirmHardDeleteId] = useState<string | null>(
    null
  );
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const deletedQuery = useDeletedLeads();
  const closedQuery = useLeads({ ...DEFAULT_LEADS_FILTER, tab: "closed" });
  const restoreLead = useRestoreLead();
  const softDelete = useSoftDeleteLead();
  const hardDelete = useHardDeleteLead();
  const updateCell = useUpdateLeadCell();
  const { activeByCategory, optionById } = useOptions();

  const reopenStatus =
    activeByCategory.lead_status.find((s) => s.key === "working") ??
    activeByCategory.lead_status.find((s) => s.behavior === "warm") ??
    activeByCategory.lead_status.find((s) => s.behavior !== "closed");

  const deletedRows = deletedQuery.data ?? [];
  const closedRows = closedQuery.data?.pages.flatMap((p) => p.rows) ?? [];

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-slate-900">
          Closed &amp; Deleted Leads
        </h2>
        <p className="text-sm text-slate-500">
          Restore soft-deleted leads, reopen closed leads, or permanently delete
          records.
        </p>
      </div>

      <div className="flex gap-1.5">
        <button
          type="button"
          onClick={() => {
            setView("deleted");
            setFeedback(null);
          }}
          className={cn(
            "min-h-[44px] rounded-lg border px-3.5 text-sm font-medium md:min-h-[36px]",
            view === "deleted"
              ? "border-indigo-600 bg-indigo-50 text-indigo-700"
              : "border-border bg-white text-slate-600 hover:bg-slate-50"
          )}
        >
          Soft Deleted ({deletedRows.length})
        </button>
        <button
          type="button"
          onClick={() => {
            setView("closed");
            setFeedback(null);
          }}
          className={cn(
            "min-h-[44px] rounded-lg border px-3.5 text-sm font-medium md:min-h-[36px]",
            view === "closed"
              ? "border-indigo-600 bg-indigo-50 text-indigo-700"
              : "border-border bg-white text-slate-600 hover:bg-slate-50"
          )}
        >
          Closed ({closedRows.length})
        </button>
      </div>

      {feedback && (
        <div
          role="status"
          className={
            feedback.type === "error"
              ? "rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
              : "rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700"
          }
        >
          {feedback.text}
        </div>
      )}

      {view === "deleted" ? (
        deletedQuery.isLoading ? (
          <div className="rounded-lg border border-border bg-white p-6 text-sm text-slate-500">
            Loading deleted leads…
          </div>
        ) : deletedRows.length === 0 ? (
          <div className="rounded-lg border border-border bg-white p-6 text-sm text-slate-500">
            No soft-deleted leads.
          </div>
        ) : (
          <div className="space-y-2">
            {deletedRows.map((row) => (
              <Card key={row.id}>
                <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900">
                      {row.business?.name ?? "Unknown business"}
                      {row.business?.city ? ` · ${row.business.city}` : ""}
                    </p>
                    <p className="text-sm text-slate-600">
                      {row.contact?.full_name ?? "Unknown contact"}
                      {row.contact?.phone_e164
                        ? ` · ${row.contact.phone_e164}`
                        : ""}
                      {row.contact?.email ? ` · ${row.contact.email}` : ""}
                    </p>
                    <p className="text-xs text-slate-400">
                      Deleted {formatRelativeTime(row.deleted_at)} ago
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="min-h-[44px] md:min-h-[36px]"
                      disabled={restoreLead.isPending}
                      onClick={() =>
                        restoreLead.mutate(row.id, {
                          onSuccess: () =>
                            setFeedback({
                              type: "success",
                              text: "Lead restored.",
                            }),
                          onError: (err) =>
                            setFeedback({ type: "error", text: err.message }),
                        })
                      }
                    >
                      <RotateCcw className="h-4 w-4" />
                      <span>Restore</span>
                    </Button>

                    {confirmHardDeleteId === row.id ? (
                      <div className="flex items-center gap-1.5">
                        <Button
                          type="button"
                          variant="destructive"
                          size="sm"
                          className="min-h-[44px] md:min-h-[36px]"
                          disabled={hardDelete.isPending}
                          onClick={() =>
                            hardDelete.mutate(row.id, {
                              onSuccess: () => {
                                setConfirmHardDeleteId(null);
                                setFeedback({
                                  type: "success",
                                  text: "Lead permanently deleted.",
                                });
                              },
                              onError: (err) =>
                                setFeedback({
                                  type: "error",
                                  text: err.message,
                                }),
                            })
                          }
                        >
                          Confirm delete
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setConfirmHardDeleteId(null)}
                        >
                          Cancel
                        </Button>
                      </div>
                    ) : (
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        className="min-h-[44px] md:min-h-[36px]"
                        onClick={() => setConfirmHardDeleteId(row.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                        <span>Delete permanently</span>
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )
      ) : closedQuery.isLoading ? (
        <div className="rounded-lg border border-border bg-white p-6 text-sm text-slate-500">
          Loading closed leads…
        </div>
      ) : closedRows.length === 0 ? (
        <div className="rounded-lg border border-border bg-white p-6 text-sm text-slate-500">
          No closed leads.
        </div>
      ) : (
        <div className="space-y-2">
          {closedRows.map((row) => {
            const statusOpt = row.status_id
              ? optionById.get(row.status_id)
              : undefined;
            return (
              <Card key={row.id ?? ""}>
                <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium text-slate-900">
                        {row.business_name}
                      </p>
                      {statusOpt && (
                        <StatusBadge
                          label={statusOpt.label}
                          color={statusOpt.color}
                        />
                      )}
                    </div>
                    <p className="text-sm text-slate-600">
                      {row.contact_name}
                      {row.phone_e164 ? ` · ${row.phone_e164}` : ""}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {reopenStatus && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="min-h-[44px] md:min-h-[36px]"
                        disabled={updateCell.isPending}
                        onClick={() =>
                          updateCell.mutate(
                            { row, patch: { status_id: reopenStatus.id } },
                            {
                              onSuccess: () =>
                                setFeedback({
                                  type: "success",
                                  text: `Lead reopened as ${reopenStatus.label}.`,
                                }),
                              onError: (err) =>
                                setFeedback({
                                  type: "error",
                                  text: err.message,
                                }),
                            }
                          )
                        }
                      >
                        <RotateCcw className="h-4 w-4" />
                        <span>Reopen</span>
                      </Button>
                    )}

                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="min-h-[44px] text-red-600 hover:bg-red-50 hover:text-red-700 md:min-h-[36px]"
                      disabled={softDelete.isPending}
                      onClick={() => {
                        if (!row.id) return;
                        softDelete.mutate(row.id, {
                          onSuccess: () =>
                            setFeedback({
                              type: "success",
                              text: "Lead moved to Soft Deleted.",
                            }),
                          onError: (err) =>
                            setFeedback({ type: "error", text: err.message }),
                        });
                      }}
                    >
                      <Trash2 className="h-4 w-4" />
                      <span>Move to deleted</span>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
