"use client";

import { ArrowRightLeft, CheckCircle2, Clock } from "lucide-react";
import { useLeadTimeline } from "@/hooks/useLeadTimeline";
import { useOptions } from "@/hooks/useOptions";
import { useProfiles } from "@/hooks/useProfiles";
import { formatDateTimeIst, formatFollowupDate } from "@/lib/dates";
import { OUTCOME_LABELS, type TouchpointOutcome } from "@/lib/touchpoints";
import { ChannelIcon } from "@/components/grid/editable-cells";

export function LeadTimeline({ leadId }: { leadId: string }) {
  const { data: items = [], isLoading, error } = useLeadTimeline(leadId);
  const { optionById } = useOptions();
  const { profileById } = useProfiles();

  if (isLoading) {
    return <p className="py-4 text-sm text-slate-500">Loading timeline…</p>;
  }

  if (error) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
        {error instanceof Error ? error.message : "Failed to load timeline"}
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-slate-500">
        No activity recorded yet. Log a touchpoint to start the timeline.
      </div>
    );
  }

  return (
    <ol className="relative ml-3 space-y-4 border-l border-slate-200 pl-5">
      {items.map((item) => {
        const actorName = item.actorId
          ? (profileById.get(item.actorId)?.full_name ?? "Team member")
          : "System";

        if (item.kind === "touchpoint") {
          const outcomeLabel =
            OUTCOME_LABELS[item.data.outcome as TouchpointOutcome] ??
            item.data.outcome;
          return (
            <li key={item.id} className="relative">
              <span className="absolute -left-[29px] top-0.5 flex h-5 w-5 items-center justify-center rounded-full border border-indigo-200 bg-indigo-50 text-indigo-600">
                <ChannelIcon channel={item.data.channel} className="h-3 w-3" />
              </span>
              <div className="space-y-1">
                <p className="text-sm font-medium capitalize text-slate-900">
                  {item.data.channel} · {outcomeLabel}
                </p>
                {item.data.note && (
                  <p className="whitespace-pre-wrap rounded-md bg-slate-50 px-2.5 py-1.5 text-sm text-slate-700">
                    {item.data.note}
                  </p>
                )}
                <p className="text-xs text-slate-500">
                  {actorName} · {formatDateTimeIst(item.at)}
                </p>
              </div>
            </li>
          );
        }

        if (item.kind === "followup") {
          const isDone = item.data.state === "done";
          const dueLabel = formatFollowupDate(item.data.due_date);
          return (
            <li key={item.id} className="relative">
              <span
                className={
                  isDone
                    ? "absolute -left-[29px] top-0.5 flex h-5 w-5 items-center justify-center rounded-full border border-emerald-200 bg-emerald-50 text-emerald-600"
                    : "absolute -left-[29px] top-0.5 flex h-5 w-5 items-center justify-center rounded-full border border-amber-200 bg-amber-50 text-amber-600"
                }
              >
                {isDone ? (
                  <CheckCircle2 className="h-3 w-3" />
                ) : (
                  <Clock className="h-3 w-3" />
                )}
              </span>
              <div className="space-y-0.5">
                <p className="text-sm text-slate-800">
                  Follow-up for <strong>{dueLabel}</strong> ({item.data.channel}
                  ){" · "}
                  <span className="capitalize text-slate-600">
                    {item.data.state}
                  </span>
                </p>
                <p className="text-xs text-slate-500">
                  {actorName} · {formatDateTimeIst(item.at)}
                </p>
              </div>
            </li>
          );
        }

        const oldLabel = item.data.old_status_id
          ? (optionById.get(item.data.old_status_id)?.label ?? "Unknown")
          : "Unset";
        const newLabel = item.data.new_status_id
          ? (optionById.get(item.data.new_status_id)?.label ?? "Unknown")
          : "Unset";

        return (
          <li key={item.id} className="relative">
            <span className="absolute -left-[29px] top-0.5 flex h-5 w-5 items-center justify-center rounded-full border border-slate-200 bg-slate-100 text-slate-600">
              <ArrowRightLeft className="h-3 w-3" />
            </span>
            <div className="space-y-0.5">
              <p className="text-sm text-slate-800">
                Status changed: <span className="font-medium">{oldLabel}</span>{" "}
                → <span className="font-medium">{newLabel}</span>
              </p>
              <p className="text-xs text-slate-500">
                {actorName} · {formatDateTimeIst(item.at)}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
