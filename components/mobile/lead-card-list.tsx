"use client";

import type { LeadChannel, LeadRow } from "@/hooks/useLeads";
import type { OptionRow } from "@/hooks/useOptions";
import type { ProfileSummary } from "@/hooks/useProfiles";
import { formatFollowupDate, todayIst } from "@/lib/dates";
import { StatusBadge } from "@/components/status-badge";
import { ChannelIcon } from "@/components/grid/editable-cells";
import { LeadQuickActions } from "@/components/leads/lead-quick-actions";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface MobileLeadCardListProps {
  rows: LeadRow[];
  isLoading: boolean;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  fetchNextPage: () => void;
  optionById: Map<string, OptionRow>;
  profileById: Map<string, ProfileSummary>;
  coldMaxAttempts: number;
  onOpenDrawer: (row: LeadRow) => void;
  onLogTouch: (row: LeadRow, initialChannel?: LeadChannel) => void;
  onAddLead: () => void;
}

export function MobileLeadCardList({
  rows,
  isLoading,
  hasNextPage,
  isFetchingNextPage,
  fetchNextPage,
  optionById,
  profileById,
  coldMaxAttempts,
  onOpenDrawer,
  onLogTouch,
  onAddLead,
}: MobileLeadCardListProps) {
  const today = todayIst();

  if (isLoading) {
    return (
      <div className="rounded-lg border border-border bg-white p-6 text-center text-sm text-slate-500">
        Loading leads…
      </div>
    );
  }

  if (rows.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-border bg-white p-8 text-center">
        <p className="text-sm text-slate-600">No leads match this view.</p>
        <Button type="button" className="min-h-[44px]" onClick={onAddLead}>
          + Add lead
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      {rows.map((lead) => {
        const statusOpt = lead.status_id
          ? optionById.get(lead.status_id)
          : undefined;
        const assignee = lead.assigned_to
          ? profileById.get(lead.assigned_to)?.full_name
          : null;
        const isOverdue = Boolean(
          !lead.is_closed &&
          lead.next_followup_date &&
          lead.next_followup_date < today
        );
        const isToday = Boolean(
          !lead.is_closed &&
          lead.next_followup_date &&
          lead.next_followup_date === today
        );

        return (
          <div
            key={lead.id}
            onClick={() => onOpenDrawer(lead)}
            className={cn(
              "cursor-pointer rounded-lg border p-3.5 transition-colors",
              isOverdue
                ? "border-red-200 bg-red-50/70"
                : isToday
                  ? "border-amber-200 bg-amber-50/70"
                  : "border-border bg-white"
            )}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate font-semibold text-slate-900">
                  {lead.business_name}
                </p>
                <p className="truncate text-sm text-slate-600">
                  {lead.contact_name}
                  {lead.contact_role ? ` · ${lead.contact_role}` : ""}
                  {lead.city ? ` · ${lead.city}` : ""}
                </p>
              </div>
              {statusOpt && (
                <StatusBadge
                  label={statusOpt.label}
                  color={statusOpt.color}
                  className="shrink-0"
                />
              )}
            </div>

            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                {lead.next_followup_date ? (
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 font-medium",
                      isOverdue
                        ? "text-red-700"
                        : isToday
                          ? "text-amber-800"
                          : "text-slate-700"
                    )}
                  >
                    <ChannelIcon channel={lead.next_followup_channel} />
                    <span>{formatFollowupDate(lead.next_followup_date)}</span>
                  </span>
                ) : (
                  <span className="text-slate-400">No follow-up</span>
                )}
                {assignee && (
                  <span className="text-slate-500">· {assignee}</span>
                )}
              </div>

              <span className="font-medium text-slate-500">
                {lead.cold_attempts ?? 0}/{coldMaxAttempts}
              </span>
            </div>

            <div
              className="mt-3 border-t border-slate-200/70 pt-2.5"
              onClick={(e) => e.stopPropagation()}
            >
              <LeadQuickActions
                lead={lead}
                onLogTouch={onLogTouch}
                onEdit={onOpenDrawer}
              />
            </div>
          </div>
        );
      })}

      {hasNextPage && (
        <Button
          type="button"
          variant="outline"
          className="min-h-[44px] w-full"
          disabled={isFetchingNextPage}
          onClick={fetchNextPage}
        >
          {isFetchingNextPage ? "Loading more…" : "Load more leads"}
        </Button>
      )}
    </div>
  );
}
