"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, Plus, RotateCcw, Trash2, X } from "lucide-react";
import {
  DEFAULT_LEADS_FILTER,
  fetchLeadRowById,
  useLeads,
  useLeadTabCounts,
  useSoftDeleteLead,
  useUpdateLeadCell,
  type LeadChannel,
  type LeadRow,
  type LeadSortColumn,
  type LeadTab,
  type LeadsFilterState,
  type UpdateLeadCellVariables,
} from "@/hooks/useLeads";
import { useAppSettings } from "@/hooks/useAppSettings";
import { useOptions } from "@/hooks/useOptions";
import { useProfiles } from "@/hooks/useProfiles";
import { LeadTabs } from "@/components/grid/lead-tabs";
import { FilterBar } from "@/components/grid/filter-bar";
import { LeadsGrid } from "@/components/grid/leads-grid";
import type { CellSaveState } from "@/components/grid/editable-cells";
import { LeadDrawer } from "@/components/leads/lead-drawer";
import { AddLeadDialog } from "@/components/leads/add-lead-dialog";
import { LogTouchpointDialog } from "@/components/leads/log-touchpoint-dialog";
import { MobileLeadCardList } from "@/components/mobile/lead-card-list";
import { Button } from "@/components/ui/button";

export function LeadsWorkspace({
  initialTab = "today",
}: {
  initialTab?: LeadTab;
}) {
  const [filters, setFilters] = useState<LeadsFilterState>({
    ...DEFAULT_LEADS_FILTER,
    tab: initialTab,
  });
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
  const [drawerInitialTab, setDrawerInitialTab] = useState<
    "details" | "timeline" | "notes"
  >("details");
  const [fetchedDrawerLead, setFetchedDrawerLead] = useState<LeadRow | null>(
    null
  );
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [logTouchTarget, setLogTouchTarget] = useState<{
    lead: LeadRow;
    channel?: LeadChannel;
  } | null>(null);
  const [cellStates, setCellStates] = useState<Record<string, CellSaveState>>(
    {}
  );
  const [errorToast, setErrorToast] = useState<{
    message: string;
    vars: UpdateLeadCellVariables;
  } | null>(null);
  const [pendingDelete, setPendingDelete] = useState<{
    lead: LeadRow;
    timerId: ReturnType<typeof setTimeout>;
  } | null>(null);
  const pendingDeleteRef = useRef(pendingDelete);
  pendingDeleteRef.current = pendingDelete;

  const { activeByCategory, optionById } = useOptions();
  const { profiles, profileById } = useProfiles();
  const { data: counts } = useLeadTabCounts();
  const leadsQuery = useLeads(filters);
  const updateCell = useUpdateLeadCell();
  const softDelete = useSoftDeleteLead();
  const { data: settings } = useAppSettings();
  const coldMaxAttempts = settings?.coldMaxAttempts ?? 3;

  useEffect(() => {
    return () => {
      if (pendingDeleteRef.current) {
        clearTimeout(pendingDeleteRef.current.timerId);
        if (pendingDeleteRef.current.lead.id) {
          softDelete.mutate(pendingDeleteRef.current.lead.id);
        }
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const rows = useMemo(() => {
    const flat = leadsQuery.data?.pages.flatMap((p) => p.rows) ?? [];
    const hiddenId = pendingDelete?.lead.id;
    return hiddenId ? flat.filter((r) => r.id !== hiddenId) : flat;
  }, [leadsQuery.data, pendingDelete]);

  const selectedLead = useMemo(() => {
    if (!selectedLeadId) return null;
    return (
      rows.find((r) => r.id === selectedLeadId) ??
      (fetchedDrawerLead?.id === selectedLeadId ? fetchedDrawerLead : null)
    );
  }, [rows, selectedLeadId, fetchedDrawerLead]);

  const handleFilterChange = useCallback((patch: Partial<LeadsFilterState>) => {
    setFilters((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleSortChange = useCallback((col: LeadSortColumn) => {
    setFilters((prev) => ({
      ...prev,
      sortBy: col,
      sortDir: prev.sortBy === col && prev.sortDir === "asc" ? "desc" : "asc",
    }));
  }, []);

  const handleSaveCell = useCallback(
    (vars: UpdateLeadCellVariables) => {
      const key = vars.cellKey;
      if (key) {
        setCellStates((prev) => ({ ...prev, [key]: "saving" }));
      }
      setErrorToast(null);

      updateCell.mutate(vars, {
        onSuccess: () => {
          if (!key) return;
          setCellStates((prev) => ({ ...prev, [key]: "saved" }));
          setTimeout(() => {
            setCellStates((prev) => {
              if (prev[key] !== "saved") return prev;
              const next = { ...prev };
              delete next[key];
              return next;
            });
          }, 1500);
        },
        onError: (err) => {
          if (key) {
            setCellStates((prev) => ({ ...prev, [key]: "error" }));
          }
          setErrorToast({
            message: err instanceof Error ? err.message : "Failed to save edit",
            vars,
          });
        },
      });
    },
    [updateCell]
  );

  const handleDrawerSave = useCallback(
    async (vars: UpdateLeadCellVariables) => {
      await updateCell.mutateAsync(vars);
      if (vars.row.id && fetchedDrawerLead?.id === vars.row.id) {
        const refreshed = await fetchLeadRowById(vars.row.id);
        setFetchedDrawerLead(refreshed);
      }
    },
    [updateCell, fetchedDrawerLead]
  );

  const handleOpenById = useCallback(
    async (leadId: string) => {
      setAddDialogOpen(false);
      const inList = rows.find((r) => r.id === leadId);
      setDrawerInitialTab("details");
      if (inList) {
        setSelectedLeadId(leadId);
        return;
      }
      const fetched = await fetchLeadRowById(leadId);
      if (fetched) {
        setFetchedDrawerLead(fetched);
        setSelectedLeadId(leadId);
      }
    },
    [rows]
  );

  const handleDeleteWithUndo = useCallback(
    (lead: LeadRow) => {
      if (!lead.id) return;
      setSelectedLeadId(null);

      if (pendingDeleteRef.current) {
        clearTimeout(pendingDeleteRef.current.timerId);
        if (pendingDeleteRef.current.lead.id) {
          softDelete.mutate(pendingDeleteRef.current.lead.id);
        }
      }

      const targetId = lead.id;
      const timerId = setTimeout(() => {
        softDelete.mutate(targetId);
        setPendingDelete(null);
      }, 5000);

      setPendingDelete({ lead, timerId });
    },
    [softDelete]
  );

  const handleUndoDelete = useCallback(() => {
    if (!pendingDelete) return;
    clearTimeout(pendingDelete.timerId);
    setPendingDelete(null);
  }, [pendingDelete]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Leads</h1>
        </div>
        <Button
          type="button"
          onClick={() => setAddDialogOpen(true)}
          className="hidden min-h-[36px] md:inline-flex"
        >
          <Plus className="h-4 w-4" />
          <span>Add lead</span>
        </Button>
      </div>

      <LeadTabs
        activeTab={filters.tab}
        counts={counts}
        onChange={(tab) => handleFilterChange({ tab })}
      />

      <FilterBar
        filters={filters}
        statuses={activeByCategory.lead_status}
        industries={activeByCategory.industry}
        profiles={profiles}
        onChange={handleFilterChange}
      />

      {leadsQuery.error ? (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {leadsQuery.error instanceof Error
            ? leadsQuery.error.message
            : "Failed to load leads"}
        </div>
      ) : (
        <>
          <div className="md:hidden">
            <MobileLeadCardList
              rows={rows}
              isLoading={leadsQuery.isLoading}
              hasNextPage={Boolean(leadsQuery.hasNextPage)}
              isFetchingNextPage={leadsQuery.isFetchingNextPage}
              fetchNextPage={() => void leadsQuery.fetchNextPage()}
              optionById={optionById}
              profileById={profileById}
              coldMaxAttempts={coldMaxAttempts}
              onOpenDrawer={(row) => {
                setDrawerInitialTab("details");
                setSelectedLeadId(row.id ?? null);
              }}
              onLogTouch={(lead, channel) =>
                setLogTouchTarget({ lead, channel })
              }
              onAddLead={() => setAddDialogOpen(true)}
            />
          </div>

          <div className="hidden md:block">
            <LeadsGrid
              rows={rows}
              isLoading={leadsQuery.isLoading}
              hasNextPage={Boolean(leadsQuery.hasNextPage)}
              isFetchingNextPage={leadsQuery.isFetchingNextPage}
              fetchNextPage={() => void leadsQuery.fetchNextPage()}
              sortBy={filters.sortBy}
              sortDir={filters.sortDir}
              onSortChange={handleSortChange}
              statuses={activeByCategory.lead_status}
              callStages={activeByCategory.call_stage}
              whatsappStatuses={activeByCategory.whatsapp_status}
              industries={activeByCategory.industry}
              profiles={profiles}
              coldMaxAttempts={coldMaxAttempts}
              totalTabCount={counts?.[filters.tab]}
              cellStates={cellStates}
              onSaveCell={handleSaveCell}
              onOpenDrawer={(row, tab) => {
                setDrawerInitialTab(tab ?? "details");
                setSelectedLeadId(row.id ?? null);
              }}
              onLogTouch={(lead, channel) =>
                setLogTouchTarget({ lead, channel })
              }
              onAddLead={() => setAddDialogOpen(true)}
            />
          </div>
        </>
      )}

      {/* Mobile Floating Add Button */}
      <button
        type="button"
        aria-label="Add lead"
        onClick={() => setAddDialogOpen(true)}
        className="fixed bottom-20 right-4 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-indigo-600 text-white shadow-lg transition-transform hover:bg-indigo-700 active:scale-95 md:hidden"
      >
        <Plus className="h-6 w-6" />
      </button>

      <AddLeadDialog
        open={addDialogOpen}
        statuses={activeByCategory.lead_status}
        industries={activeByCategory.industry}
        profiles={profiles}
        onClose={() => setAddDialogOpen(false)}
        onCreated={() => setAddDialogOpen(false)}
        onOpenExisting={(leadId) => void handleOpenById(leadId)}
      />

      <LeadDrawer
        lead={selectedLead}
        initialTab={drawerInitialTab}
        statuses={activeByCategory.lead_status}
        callStages={activeByCategory.call_stage}
        whatsappStatuses={activeByCategory.whatsapp_status}
        industries={activeByCategory.industry}
        profiles={profiles}
        onClose={() => setSelectedLeadId(null)}
        onSave={handleDrawerSave}
        onDelete={handleDeleteWithUndo}
        onLogTouch={(lead, channel) => setLogTouchTarget({ lead, channel })}
      />

      <LogTouchpointDialog
        lead={logTouchTarget?.lead ?? null}
        initialChannel={logTouchTarget?.channel}
        statuses={activeByCategory.lead_status}
        onClose={() => setLogTouchTarget(null)}
      />

      {pendingDelete && (
        <div
          role="status"
          className="fixed bottom-20 left-4 z-50 flex items-center gap-3 rounded-lg border border-slate-700 bg-slate-900 px-4 py-3 text-sm text-white shadow-lg md:bottom-5"
        >
          <Trash2 className="h-4 w-4 shrink-0 text-slate-300" />
          <span>
            Deleted{" "}
            <strong className="font-medium">
              {pendingDelete.lead.business_name}
            </strong>
          </span>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={handleUndoDelete}
          >
            Undo
          </Button>
        </div>
      )}

      {errorToast && (
        <div
          role="alert"
          className="fixed bottom-20 right-4 z-50 flex items-center gap-3 rounded-lg border border-red-200 bg-white px-4 py-3 text-sm shadow-lg md:bottom-5"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
          <span className="text-slate-800">{errorToast.message}</span>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => handleSaveCell(errorToast.vars)}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Retry</span>
          </Button>
          <button
            type="button"
            aria-label="Dismiss error"
            onClick={() => setErrorToast(null)}
            className="rounded p-1 text-slate-400 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
