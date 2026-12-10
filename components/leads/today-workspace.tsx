"use client";

import { useMemo, useState } from "react";
import { CalendarCheck, Plus } from "lucide-react";
import {
  DEFAULT_LEADS_FILTER,
  fetchLeadRowById,
  useLeads,
  useUpdateLeadCell,
  type LeadChannel,
  type LeadRow,
  type UpdateLeadCellVariables,
} from "@/hooks/useLeads";
import { useAppSettings } from "@/hooks/useAppSettings";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { useOptions } from "@/hooks/useOptions";
import { useProfiles } from "@/hooks/useProfiles";
import { formatFollowupDate, todayIst } from "@/lib/dates";
import { StatusBadge } from "@/components/status-badge";
import { ChannelIcon } from "@/components/grid/editable-cells";
import { LeadQuickActions } from "@/components/leads/lead-quick-actions";
import { LeadDrawer } from "@/components/leads/lead-drawer";
import { AddLeadDialog } from "@/components/leads/add-lead-dialog";
import { LogTouchpointDialog } from "@/components/leads/log-touchpoint-dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function TodayWorkspace() {
  const currentUser = useCurrentUser();
  const [onlyMine, setOnlyMine] = useState(false);
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
  const [fetchedLead, setFetchedLead] = useState<LeadRow | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [logTarget, setLogTarget] = useState<{
    lead: LeadRow;
    channel?: LeadChannel;
  } | null>(null);

  const { activeByCategory, optionById } = useOptions();
  const { profiles, profileById } = useProfiles();
  const { data: settings } = useAppSettings();
  const updateCell = useUpdateLeadCell();

  const coldMaxAttempts = settings?.coldMaxAttempts ?? 3;
  const assignedFilter = onlyMine && currentUser ? currentUser.id : null;

  const overdueQuery = useLeads({
    ...DEFAULT_LEADS_FILTER,
    tab: "overdue",
    assignedTo: assignedFilter,
    sortBy: "next_followup_date",
    sortDir: "asc",
  });

  const todayQuery = useLeads({
    ...DEFAULT_LEADS_FILTER,
    tab: "today",
    assignedTo: assignedFilter,
    sortBy: "business_name",
    sortDir: "asc",
  });

  const overdueRows = useMemo(
    () => overdueQuery.data?.pages.flatMap((p) => p.rows) ?? [],
    [overdueQuery.data]
  );
  const todayRows = useMemo(
    () => todayQuery.data?.pages.flatMap((p) => p.rows) ?? [],
    [todayQuery.data]
  );

  const allLoaded = useMemo(
    () => [...overdueRows, ...todayRows],
    [overdueRows, todayRows]
  );

  const selectedLead = useMemo(() => {
    if (!selectedLeadId) return null;
    return (
      allLoaded.find((r) => r.id === selectedLeadId) ??
      (fetchedLead?.id === selectedLeadId ? fetchedLead : null)
    );
  }, [allLoaded, selectedLeadId, fetchedLead]);

  const isLoading = overdueQuery.isLoading || todayQuery.isLoading;
  const todayStr = todayIst();

  async function handleDrawerSave(vars: UpdateLeadCellVariables) {
    await updateCell.mutateAsync(vars);
    if (vars.row.id && fetchedLead?.id === vars.row.id) {
      const refreshed = await fetchLeadRowById(vars.row.id);
      setFetchedLead(refreshed);
    }
  }

  async function handleOpenById(leadId: string) {
    setAddOpen(false);
    const local = allLoaded.find((r) => r.id === leadId);
    if (local) {
      setSelectedLeadId(leadId);
      return;
    }
    const fetched = await fetchLeadRowById(leadId);
    if (fetched) {
      setFetchedLead(fetched);
      setSelectedLeadId(leadId);
    }
  }

  function renderLeadCard(lead: LeadRow, variant: "overdue" | "today") {
    const statusOpt = lead.status_id
      ? optionById.get(lead.status_id)
      : undefined;
    const assignee = lead.assigned_to
      ? profileById.get(lead.assigned_to)?.full_name
      : null;

    return (
      <div
        key={lead.id}
        onClick={() => setSelectedLeadId(lead.id ?? null)}
        className={cn(
          "cursor-pointer rounded-lg border p-3.5 transition-colors",
          variant === "overdue"
            ? "border-red-200 bg-red-50/70 hover:bg-red-50"
            : "border-amber-200 bg-amber-50/70 hover:bg-amber-50"
        )}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="truncate font-semibold text-slate-900">
                {lead.business_name}
              </p>
              {statusOpt && (
                <StatusBadge label={statusOpt.label} color={statusOpt.color} />
              )}
            </div>

            <p className="text-sm text-slate-700">
              {lead.contact_name}
              {lead.contact_role ? ` · ${lead.contact_role}` : ""}
              {assignee ? ` · Assigned: ${assignee}` : ""}
            </p>

            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span
                className={cn(
                  "inline-flex items-center gap-1 font-medium",
                  variant === "overdue" ? "text-red-700" : "text-amber-800"
                )}
              >
                <ChannelIcon channel={lead.next_followup_channel} />
                <span>{formatFollowupDate(lead.next_followup_date)}</span>
              </span>
              <span className="text-slate-500">
                Attempts: {lead.cold_attempts ?? 0}/{coldMaxAttempts}
              </span>
            </div>
          </div>

          <div className="shrink-0" onClick={(e) => e.stopPropagation()}>
            <LeadQuickActions
              lead={lead}
              onLogTouch={(target, channel) =>
                setLogTarget({ lead: target, channel })
              }
              onEdit={(target) => setSelectedLeadId(target.id ?? null)}
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">
            Today · {formatFollowupDate(todayStr)}
          </h1>
          <p className="text-sm text-slate-500">
            {overdueRows.length} overdue · {todayRows.length} due today
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg border border-border bg-white p-0.5">
            <button
              type="button"
              onClick={() => setOnlyMine(false)}
              className={cn(
                "min-h-[40px] rounded-md px-3 text-sm font-medium md:min-h-[32px]",
                !onlyMine
                  ? "bg-indigo-600 text-white"
                  : "text-slate-600 hover:text-slate-900"
              )}
            >
              All
            </button>
            <button
              type="button"
              onClick={() => setOnlyMine(true)}
              className={cn(
                "min-h-[40px] rounded-md px-3 text-sm font-medium md:min-h-[32px]",
                onlyMine
                  ? "bg-indigo-600 text-white"
                  : "text-slate-600 hover:text-slate-900"
              )}
            >
              Mine
            </button>
          </div>

          <Button
            type="button"
            className="hidden min-h-[36px] md:inline-flex"
            onClick={() => setAddOpen(true)}
          >
            <Plus className="h-4 w-4" />
            <span>Add lead</span>
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="rounded-lg border border-border bg-white p-6 text-sm text-slate-500">
          Loading today&apos;s follow-ups…
        </div>
      ) : overdueRows.length === 0 && todayRows.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-border bg-white p-10 text-center">
          <CalendarCheck className="h-8 w-8 text-emerald-600" />
          <p className="text-base font-medium text-slate-900">
            No follow-ups today. Nice.
          </p>
          <p className="text-sm text-slate-500">
            Add a new lead or check the Upcoming tab in Leads.
          </p>
          <Button
            type="button"
            className="min-h-[44px]"
            onClick={() => setAddOpen(true)}
          >
            <Plus className="h-4 w-4" />
            <span>Add lead</span>
          </Button>
        </div>
      ) : (
        <div className="space-y-6">
          {overdueRows.length > 0 && (
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold uppercase tracking-wide text-red-700">
                  Overdue ({overdueRows.length})
                </h2>
              </div>
              <div className="space-y-2.5">
                {overdueRows.map((lead) => renderLeadCard(lead, "overdue"))}
              </div>
            </section>
          )}

          {todayRows.length > 0 && (
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold uppercase tracking-wide text-amber-800">
                  Due Today ({todayRows.length})
                </h2>
              </div>
              <div className="space-y-2.5">
                {todayRows.map((lead) => renderLeadCard(lead, "today"))}
              </div>
            </section>
          )}
        </div>
      )}

      <AddLeadDialog
        open={addOpen}
        statuses={activeByCategory.lead_status}
        industries={activeByCategory.industry}
        profiles={profiles}
        onClose={() => setAddOpen(false)}
        onCreated={() => setAddOpen(false)}
        onOpenExisting={(leadId) => void handleOpenById(leadId)}
      />

      <LeadDrawer
        lead={selectedLead}
        statuses={activeByCategory.lead_status}
        callStages={activeByCategory.call_stage}
        whatsappStatuses={activeByCategory.whatsapp_status}
        industries={activeByCategory.industry}
        profiles={profiles}
        onClose={() => setSelectedLeadId(null)}
        onSave={handleDrawerSave}
        onLogTouch={(lead, channel) => setLogTarget({ lead, channel })}
      />

      <LogTouchpointDialog
        lead={logTarget?.lead ?? null}
        initialChannel={logTarget?.channel}
        statuses={activeByCategory.lead_status}
        onClose={() => setLogTarget(null)}
      />

      <button
        type="button"
        aria-label="Add lead"
        onClick={() => setAddOpen(true)}
        className="fixed bottom-20 right-4 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-indigo-600 text-white shadow-lg transition-transform hover:bg-indigo-700 active:scale-95 md:hidden"
      >
        <Plus className="h-6 w-6" />
      </button>
    </div>
  );
}
