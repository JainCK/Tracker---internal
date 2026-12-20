"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
} from "@tanstack/react-table";
import { useVirtualizer } from "@tanstack/react-virtual";
import { ArrowDown, ArrowUp, ArrowUpDown, PanelRightOpen } from "lucide-react";
import type {
  LeadChannel,
  LeadPatch,
  LeadRow,
  LeadSortColumn,
  UpdateLeadCellVariables,
} from "@/hooks/useLeads";
import type { OptionRow } from "@/hooks/useOptions";
import type { ProfileSummary } from "@/hooks/useProfiles";
import { formatRelativeTime, todayIst } from "@/lib/dates";
import { cn } from "@/lib/utils";
import {
  EditableFollowupCell,
  EditableIndustryCell,
  EditableSelectCell,
  EditableTextCell,
  type CellSaveState,
} from "@/components/grid/editable-cells";
import { LeadQuickActions } from "@/components/leads/lead-quick-actions";

interface LeadsGridProps {
  rows: LeadRow[];
  isLoading: boolean;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  fetchNextPage: () => void;
  sortBy: LeadSortColumn;
  sortDir: "asc" | "desc";
  onSortChange: (col: LeadSortColumn) => void;
  statuses: OptionRow[];
  callStages: OptionRow[];
  whatsappStatuses: OptionRow[];
  industries: OptionRow[];
  profiles: ProfileSummary[];
  coldMaxAttempts: number;
  totalTabCount?: number;
  cellStates: Record<string, CellSaveState>;
  onSaveCell: (vars: UpdateLeadCellVariables) => void;
  onOpenDrawer: (row: LeadRow, tab?: "details" | "timeline" | "notes") => void;
  onLogTouch: (row: LeadRow, initialChannel?: LeadChannel) => void;
  onAddLead?: () => void;
}

interface GridColMeta {
  width: number;
  stickyLeft?: number;
  stickyShadow?: boolean;
  editable?: boolean;
  sortKey?: LeadSortColumn;
}

const ROW_HEIGHT = 40;

export function LeadsGrid({
  rows,
  isLoading,
  hasNextPage,
  isFetchingNextPage,
  fetchNextPage,
  sortBy,
  sortDir,
  onSortChange,
  statuses,
  callStages,
  whatsappStatuses,
  industries,
  profiles,
  coldMaxAttempts,
  totalTabCount,
  cellStates,
  onSaveCell,
  onOpenDrawer,
  onLogTouch,
  onAddLead,
}: LeadsGridProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [focusedCell, setFocusedCell] = useState<{
    rowIndex: number;
    colIndex: number;
  } | null>(null);
  const [editingCell, setEditingCell] = useState<{
    rowId: string;
    colId: string;
  } | null>(null);
  const [hoveredNote, setHoveredNote] = useState<{
    business: string;
    text: string;
    top: number;
    left: number;
  } | null>(null);

  const today = todayIst();

  const profileOptions = useMemo(
    () => profiles.map((p) => ({ id: p.id, label: p.full_name })),
    [profiles]
  );

  const commitPatch = useCallback(
    (row: LeadRow, colId: string, patch: LeadPatch) => {
      if (!row.id) return;
      onSaveCell({
        row,
        patch,
        cellKey: `${row.id}:${colId}`,
      });
    },
    [onSaveCell]
  );

  const isCellEditing = useCallback(
    (rowId: string | null, colId: string) =>
      Boolean(
        rowId && editingCell?.rowId === rowId && editingCell?.colId === colId
      ),
    [editingCell]
  );

  const startCellEdit = useCallback(
    (rowId: string | null, colId: string, rowIdx: number, colIdx: number) => {
      setFocusedCell({ rowIndex: rowIdx, colIndex: colIdx });
      if (rowId) {
        setEditingCell({ rowId, colId });
      }
    },
    []
  );

  const columns = useMemo<Array<ColumnDef<LeadRow>>>(
    () => [
      {
        id: "serial",
        header: "#",
        meta: {
          width: 48,
          stickyLeft: 0,
          editable: false,
        } satisfies GridColMeta,
        cell: ({ row }) => (
          <span className="block px-1 text-center font-mono text-xs text-slate-400 select-none">
            {row.index + 1}
          </span>
        ),
      },
      {
        id: "business_name",
        header: "Business",
        meta: {
          width: 185,
          stickyLeft: 48,
          editable: true,
          sortKey: "business_name",
        } satisfies GridColMeta,
        cell: ({ row, column }) => {
          const r = row.original;
          const rIdx = row.index;
          const cIdx = column.getIndex();
          return (
            <EditableTextCell
              value={r.business_name}
              required
              isEditing={isCellEditing(r.id, "business_name")}
              saveState={cellStates[`${r.id}:business_name`] ?? "idle"}
              onStartEdit={() =>
                startCellEdit(r.id, "business_name", rIdx, cIdx)
              }
              onStopEdit={(delta) => handleStopEdit(rIdx, cIdx, delta)}
              onSave={(val) =>
                commitPatch(r, "business_name", { business_name: val })
              }
            />
          );
        },
      },
      {
        id: "contact_name",
        header: "Contact",
        meta: {
          width: 155,
          stickyLeft: 233,
          stickyShadow: true,
          editable: true,
          sortKey: "contact_name",
        } satisfies GridColMeta,
        cell: ({ row, column }) => {
          const r = row.original;
          const rIdx = row.index;
          const cIdx = column.getIndex();
          return (
            <EditableTextCell
              value={r.contact_name}
              required
              isEditing={isCellEditing(r.id, "contact_name")}
              saveState={cellStates[`${r.id}:contact_name`] ?? "idle"}
              onStartEdit={() =>
                startCellEdit(r.id, "contact_name", rIdx, cIdx)
              }
              onStopEdit={(delta) => handleStopEdit(rIdx, cIdx, delta)}
              onSave={(val) =>
                commitPatch(r, "contact_name", { contact_name: val })
              }
            />
          );
        },
      },
      {
        id: "contact_role",
        header: "Role",
        meta: {
          width: 110,
          editable: true,
          sortKey: "contact_role",
        } satisfies GridColMeta,
        cell: ({ row, column }) => {
          const r = row.original;
          const rIdx = row.index;
          const cIdx = column.getIndex();
          return (
            <EditableTextCell
              value={r.contact_role}
              isEditing={isCellEditing(r.id, "contact_role")}
              saveState={cellStates[`${r.id}:contact_role`] ?? "idle"}
              onStartEdit={() =>
                startCellEdit(r.id, "contact_role", rIdx, cIdx)
              }
              onStopEdit={(delta) => handleStopEdit(rIdx, cIdx, delta)}
              onSave={(val) =>
                commitPatch(r, "contact_role", { contact_role: val })
              }
            />
          );
        },
      },
      {
        id: "city",
        header: "City",
        meta: {
          width: 110,
          editable: true,
          sortKey: "city",
        } satisfies GridColMeta,
        cell: ({ row, column }) => {
          const r = row.original;
          const rIdx = row.index;
          const cIdx = column.getIndex();
          return (
            <EditableTextCell
              value={r.city}
              isEditing={isCellEditing(r.id, "city")}
              saveState={cellStates[`${r.id}:city`] ?? "idle"}
              onStartEdit={() => startCellEdit(r.id, "city", rIdx, cIdx)}
              onStopEdit={(delta) => handleStopEdit(rIdx, cIdx, delta)}
              onSave={(val) => commitPatch(r, "city", { city: val })}
            />
          );
        },
      },
      {
        id: "industry_id",
        header: "Industry",
        meta: { width: 165, editable: true } satisfies GridColMeta,
        cell: ({ row, column }) => {
          const r = row.original;
          const rIdx = row.index;
          const cIdx = column.getIndex();
          return (
            <EditableIndustryCell
              industryId={r.industry_id}
              industryOther={r.industry_other}
              options={industries}
              isEditing={isCellEditing(r.id, "industry_id")}
              saveState={cellStates[`${r.id}:industry_id`] ?? "idle"}
              onStartEdit={() => startCellEdit(r.id, "industry_id", rIdx, cIdx)}
              onStopEdit={(delta) => handleStopEdit(rIdx, cIdx, delta)}
              onSave={(patch) => commitPatch(r, "industry_id", patch)}
            />
          );
        },
      },
      {
        id: "status_id",
        header: "Status",
        meta: { width: 145, editable: true } satisfies GridColMeta,
        cell: ({ row, column }) => {
          const r = row.original;
          const rIdx = row.index;
          const cIdx = column.getIndex();
          return (
            <EditableSelectCell
              value={r.status_id}
              options={statuses}
              showBadge
              allowEmpty={false}
              isEditing={isCellEditing(r.id, "status_id")}
              saveState={cellStates[`${r.id}:status_id`] ?? "idle"}
              onStartEdit={() => startCellEdit(r.id, "status_id", rIdx, cIdx)}
              onStopEdit={(delta) => handleStopEdit(rIdx, cIdx, delta)}
              onSave={(val) => commitPatch(r, "status_id", { status_id: val })}
            />
          );
        },
      },
      {
        id: "call_stage_id",
        header: "Call",
        meta: { width: 135, editable: true } satisfies GridColMeta,
        cell: ({ row, column }) => {
          const r = row.original;
          const rIdx = row.index;
          const cIdx = column.getIndex();
          return (
            <EditableSelectCell
              value={r.call_stage_id}
              options={callStages}
              showBadge
              isEditing={isCellEditing(r.id, "call_stage_id")}
              saveState={cellStates[`${r.id}:call_stage_id`] ?? "idle"}
              onStartEdit={() =>
                startCellEdit(r.id, "call_stage_id", rIdx, cIdx)
              }
              onStopEdit={(delta) => handleStopEdit(rIdx, cIdx, delta)}
              onSave={(val) =>
                commitPatch(r, "call_stage_id", { call_stage_id: val })
              }
            />
          );
        },
      },
      {
        id: "whatsapp_status_id",
        header: "WA",
        meta: { width: 135, editable: true } satisfies GridColMeta,
        cell: ({ row, column }) => {
          const r = row.original;
          const rIdx = row.index;
          const cIdx = column.getIndex();
          return (
            <EditableSelectCell
              value={r.whatsapp_status_id}
              options={whatsappStatuses}
              showBadge
              isEditing={isCellEditing(r.id, "whatsapp_status_id")}
              saveState={cellStates[`${r.id}:whatsapp_status_id`] ?? "idle"}
              onStartEdit={() =>
                startCellEdit(r.id, "whatsapp_status_id", rIdx, cIdx)
              }
              onStopEdit={(delta) => handleStopEdit(rIdx, cIdx, delta)}
              onSave={(val) =>
                commitPatch(r, "whatsapp_status_id", {
                  whatsapp_status_id: val,
                })
              }
            />
          );
        },
      },
      {
        id: "next_followup_date",
        header: "Next FU",
        meta: {
          width: 175,
          editable: true,
          sortKey: "next_followup_date",
        } satisfies GridColMeta,
        cell: ({ row, column }) => {
          const r = row.original;
          const rIdx = row.index;
          const cIdx = column.getIndex();
          return (
            <EditableFollowupCell
              date={r.next_followup_date}
              channel={r.next_followup_channel}
              isClosed={Boolean(r.is_closed)}
              isEditing={isCellEditing(r.id, "next_followup_date")}
              saveState={cellStates[`${r.id}:next_followup_date`] ?? "idle"}
              onStartEdit={() =>
                startCellEdit(r.id, "next_followup_date", rIdx, cIdx)
              }
              onStopEdit={(delta) => handleStopEdit(rIdx, cIdx, delta)}
              onSave={(patch) => commitPatch(r, "next_followup_date", patch)}
            />
          );
        },
      },
      {
        id: "cold_attempts",
        header: "Att",
        meta: {
          width: 64,
          editable: false,
          sortKey: "cold_attempts",
        } satisfies GridColMeta,
        cell: ({ row }) => (
          <span className="px-1 text-xs font-medium text-slate-600">
            {row.original.cold_attempts ?? 0}/{coldMaxAttempts}
          </span>
        ),
      },
      {
        id: "assigned_to",
        header: "Assigned",
        meta: { width: 130, editable: true } satisfies GridColMeta,
        cell: ({ row, column }) => {
          const r = row.original;
          const rIdx = row.index;
          const cIdx = column.getIndex();
          return (
            <EditableSelectCell
              value={r.assigned_to}
              options={profileOptions}
              emptyLabel="Unassigned"
              isEditing={isCellEditing(r.id, "assigned_to")}
              saveState={cellStates[`${r.id}:assigned_to`] ?? "idle"}
              onStartEdit={() => startCellEdit(r.id, "assigned_to", rIdx, cIdx)}
              onStopEdit={(delta) => handleStopEdit(rIdx, cIdx, delta)}
              onSave={(val) =>
                commitPatch(r, "assigned_to", { assigned_to: val })
              }
            />
          );
        },
      },
      {
        id: "last_touch_at",
        header: "Last",
        meta: {
          width: 72,
          editable: false,
          sortKey: "last_touch_at",
        } satisfies GridColMeta,
        cell: ({ row }) => (
          <span className="px-1 text-xs text-slate-500">
            {formatRelativeTime(row.original.last_touch_at)}
          </span>
        ),
      },
      {
        id: "latest_note",
        header: "Notes",
        meta: {
          width: 200,
          editable: false,
        } satisfies GridColMeta,
        cell: ({ row }) => {
          const r = row.original;
          const noteText = r.latest_note?.trim() ?? "";

          const showTooltip = (el: HTMLElement) => {
            if (!noteText) return;
            const rect = el.getBoundingClientRect();
            const top =
              rect.bottom + 140 > window.innerHeight
                ? Math.max(12, rect.top - 120)
                : rect.bottom + 6;
            const left = Math.max(
              12,
              Math.min(rect.left, window.innerWidth - 340)
            );
            setHoveredNote({
              business: r.business_name ?? "Lead",
              text: noteText,
              top,
              left,
            });
          };

          return (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setHoveredNote(null);
                onOpenDrawer(r, "notes");
              }}
              onMouseEnter={(e) => showTooltip(e.currentTarget)}
              onMouseLeave={() => setHoveredNote(null)}
              onFocus={(e) => showTooltip(e.currentTarget)}
              onBlur={() => setHoveredNote(null)}
              className="flex h-full w-full items-center truncate rounded px-1 text-left text-xs hover:bg-slate-100"
            >
              {noteText ? (
                <span className="truncate text-slate-700">{noteText}</span>
              ) : (
                <span className="text-slate-400">—</span>
              )}
            </button>
          );
        },
      },
      {
        id: "actions",
        header: "",
        meta: { width: 120, editable: false } satisfies GridColMeta,
        cell: ({ row }) => {
          const r = row.original;
          return (
            <div
              className="flex items-center justify-end gap-0.5"
              onClick={(e) => e.stopPropagation()}
            >
              <LeadQuickActions lead={r} compact onLogTouch={onLogTouch} />
              <button
                type="button"
                aria-label={`Open details for ${r.business_name ?? "lead"}`}
                onClick={() => onOpenDrawer(r)}
                className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-indigo-600"
              >
                <PanelRightOpen className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        },
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      editingCell,
      cellStates,
      statuses,
      callStages,
      whatsappStatuses,
      industries,
      profileOptions,
      coldMaxAttempts,
      commitPatch,
      isCellEditing,
      startCellEdit,
      onOpenDrawer,
      onLogTouch,
    ]
  );

  function handleStopEdit(rowIdx: number, colIdx: number, moveDelta?: number) {
    setEditingCell(null);
    if (moveDelta !== undefined && rows.length > 0) {
      let nextCol = colIdx + moveDelta;
      let nextRow = rowIdx;
      if (nextCol >= columns.length) {
        nextCol = 0;
        nextRow = Math.min(rows.length - 1, rowIdx + 1);
      } else if (nextCol < 0) {
        nextCol = columns.length - 1;
        nextRow = Math.max(0, rowIdx - 1);
      }
      setFocusedCell({ rowIndex: nextRow, colIndex: nextCol });
    }
    requestAnimationFrame(() => {
      scrollRef.current?.focus({ preventScroll: true });
    });
  }

  const table = useReactTable({
    data: rows,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  const tableRows = table.getRowModel().rows;

  const virtualizer = useVirtualizer({
    count: tableRows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 15,
  });

  const virtualItems = virtualizer.getVirtualItems();
  const totalSize = virtualizer.getTotalSize();

  useEffect(() => {
    const last = virtualItems[virtualItems.length - 1];
    if (!last) return;
    if (
      last.index >= tableRows.length - 25 &&
      hasNextPage &&
      !isFetchingNextPage
    ) {
      fetchNextPage();
    }
  }, [
    virtualItems,
    tableRows.length,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  ]);

  function handleGridKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (editingCell !== null || tableRows.length === 0) return;

    const current = focusedCell ?? { rowIndex: 0, colIndex: 0 };
    const maxRow = tableRows.length - 1;
    const maxCol = columns.length - 1;

    if (e.key === "ArrowRight") {
      e.preventDefault();
      setFocusedCell({
        rowIndex: current.rowIndex,
        colIndex: Math.min(maxCol, current.colIndex + 1),
      });
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      setFocusedCell({
        rowIndex: current.rowIndex,
        colIndex: Math.max(0, current.colIndex - 1),
      });
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      const nextRow = Math.min(maxRow, current.rowIndex + 1);
      setFocusedCell({ rowIndex: nextRow, colIndex: current.colIndex });
      virtualizer.scrollToIndex(nextRow);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      const nextRow = Math.max(0, current.rowIndex - 1);
      setFocusedCell({ rowIndex: nextRow, colIndex: current.colIndex });
      virtualizer.scrollToIndex(nextRow);
    } else if (e.key === "Tab") {
      e.preventDefault();
      const delta = e.shiftKey ? -1 : 1;
      let nextCol = current.colIndex + delta;
      let nextRow = current.rowIndex;
      if (nextCol > maxCol) {
        nextCol = 0;
        nextRow = Math.min(maxRow, nextRow + 1);
      } else if (nextCol < 0) {
        nextCol = maxCol;
        nextRow = Math.max(0, nextRow - 1);
      }
      setFocusedCell({ rowIndex: nextRow, colIndex: nextCol });
      virtualizer.scrollToIndex(nextRow);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const col = columns[current.colIndex];
      const colMeta = col?.meta as GridColMeta | undefined;
      const targetRow = tableRows[current.rowIndex]?.original;
      if (colMeta?.editable && targetRow?.id && col?.id) {
        setEditingCell({ rowId: targetRow.id, colId: col.id });
      } else if (targetRow) {
        onOpenDrawer(targetRow);
      }
    }
  }

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center rounded-lg border border-border bg-white text-sm text-slate-500">
        Loading leads…
      </div>
    );
  }

  if (rows.length === 0) {
    return (
      <div className="flex h-64 flex-col items-center justify-center gap-3 rounded-lg border border-border bg-white p-6 text-center">
        <p className="text-sm text-slate-600">No leads match this view.</p>
        {onAddLead && (
          <button
            type="button"
            onClick={onAddLead}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            + Add lead
          </button>
        )}
      </div>
    );
  }

  const paddingTop = virtualItems.length > 0 ? virtualItems[0]!.start : 0;
  const paddingBottom =
    virtualItems.length > 0
      ? Math.max(0, totalSize - virtualItems[virtualItems.length - 1]!.end)
      : 0;

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-white">
      <div
        ref={scrollRef}
        tabIndex={0}
        role="grid"
        aria-label="Leads grid"
        aria-rowcount={tableRows.length}
        onKeyDown={handleGridKeyDown}
        onScroll={() => {
          if (hoveredNote) setHoveredNote(null);
        }}
        className="relative h-[calc(100vh-310px)] min-h-[380px] overflow-auto focus:outline-none"
      >
        <table className="w-max min-w-full border-collapse text-left text-sm">
          <thead className="sticky top-0 z-20 bg-slate-50 text-xs font-medium uppercase tracking-wide text-slate-500 shadow-[0_1px_0_0_#e2e8f0]">
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id} className="h-10">
                {hg.headers.map((header) => {
                  const meta = header.column.columnDef.meta as
                    GridColMeta | undefined;
                  const isSticky = meta?.stickyLeft !== undefined;
                  const sortKey = meta?.sortKey;
                  const isSorted = sortKey && sortBy === sortKey;

                  return (
                    <th
                      key={header.id}
                      style={{
                        width: meta?.width,
                        minWidth: meta?.width,
                        maxWidth: meta?.width,
                        left: meta?.stickyLeft,
                      }}
                      className={cn(
                        "border-b border-r border-border bg-slate-50 px-2.5 py-2 select-none",
                        isSticky && "sticky z-30",
                        meta?.stickyShadow &&
                          "shadow-[2px_0_4px_-2px_rgba(0,0,0,0.08)]"
                      )}
                    >
                      {sortKey ? (
                        <button
                          type="button"
                          onClick={() => onSortChange(sortKey)}
                          className="inline-flex items-center gap-1 hover:text-slate-900"
                        >
                          <span>
                            {flexRender(
                              header.column.columnDef.header,
                              header.getContext()
                            )}
                          </span>
                          {isSorted ? (
                            sortDir === "asc" ? (
                              <ArrowUp className="h-3.5 w-3.5 text-indigo-600" />
                            ) : (
                              <ArrowDown className="h-3.5 w-3.5 text-indigo-600" />
                            )
                          ) : (
                            <ArrowUpDown className="h-3 w-3 text-slate-400" />
                          )}
                        </button>
                      ) : (
                        flexRender(
                          header.column.columnDef.header,
                          header.getContext()
                        )
                      )}
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody>
            {paddingTop > 0 && (
              <tr>
                <td colSpan={columns.length} style={{ height: paddingTop }} />
              </tr>
            )}

            {virtualItems.map((vRow) => {
              const row = tableRows[vRow.index]!;
              const r = row.original;
              const isOverdue = Boolean(
                !r.is_closed &&
                r.next_followup_date &&
                r.next_followup_date < today
              );
              const isToday = Boolean(
                !r.is_closed &&
                r.next_followup_date &&
                r.next_followup_date === today
              );
              const rowBg = isOverdue
                ? "bg-red-50 hover:bg-red-100/70"
                : isToday
                  ? "bg-amber-50 hover:bg-amber-100/70"
                  : "bg-white hover:bg-slate-50";

              return (
                <tr
                  key={row.id}
                  role="row"
                  aria-rowindex={vRow.index + 1}
                  onClick={() => onOpenDrawer(r)}
                  className={cn(
                    "group h-[40px] cursor-pointer transition-colors",
                    rowBg
                  )}
                >
                  {row.getVisibleCells().map((cell, cIdx) => {
                    const meta = cell.column.columnDef.meta as
                      GridColMeta | undefined;
                    const isSticky = meta?.stickyLeft !== undefined;
                    const isFocused =
                      focusedCell?.rowIndex === vRow.index &&
                      focusedCell?.colIndex === cIdx;

                    return (
                      <td
                        key={cell.id}
                        role="gridcell"
                        style={{
                          width: meta?.width,
                          minWidth: meta?.width,
                          maxWidth: meta?.width,
                          left: meta?.stickyLeft,
                        }}
                        className={cn(
                          "h-[40px] border-b border-r border-border px-1.5 py-0.5 align-middle",
                          isSticky && "sticky z-10",
                          isSticky &&
                            (isOverdue
                              ? "bg-red-50 group-hover:bg-red-100/70"
                              : isToday
                                ? "bg-amber-50 group-hover:bg-amber-100/70"
                                : "bg-white group-hover:bg-slate-50"),
                          meta?.stickyShadow &&
                            "shadow-[2px_0_4px_-2px_rgba(0,0,0,0.08)]",
                          isFocused && "ring-2 ring-inset ring-indigo-600"
                        )}
                      >
                        {flexRender(
                          cell.column.columnDef.cell,
                          cell.getContext()
                        )}
                      </td>
                    );
                  })}
                </tr>
              );
            })}

            {paddingBottom > 0 && (
              <tr>
                <td
                  colSpan={columns.length}
                  style={{ height: paddingBottom }}
                />
              </tr>
            )}
          </tbody>
        </table>

        {isFetchingNextPage && (
          <div className="border-t border-border bg-slate-50 py-2 text-center text-xs text-slate-500">
            Loading more leads…
          </div>
        )}
      </div>

      {/* Excel-style row count status bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-slate-50 px-3 py-1.5 text-xs text-slate-600">
        <div className="flex items-center gap-3">
          <span className="font-medium text-slate-700">
            Showing {rows.length}
            {typeof totalTabCount === "number" && totalTabCount > rows.length
              ? ` of ${totalTabCount}`
              : ""}{" "}
            {rows.length === 1 ? "row" : "rows"}
          </span>
          {focusedCell && (
            <span className="text-slate-500">
              Row {focusedCell.rowIndex + 1} of {rows.length}
            </span>
          )}
        </div>
        {hasNextPage && (
          <button
            type="button"
            disabled={isFetchingNextPage}
            onClick={fetchNextPage}
            className="font-medium text-indigo-600 hover:text-indigo-800 disabled:opacity-50"
          >
            {isFetchingNextPage ? "Loading…" : "Load more rows"}
          </button>
        )}
      </div>

      {hoveredNote && (
        <div
          role="tooltip"
          style={{ top: hoveredNote.top, left: hoveredNote.left }}
          className="pointer-events-none fixed z-50 w-80 max-w-[calc(100vw-24px)] rounded-lg border border-slate-700 bg-slate-900 p-3 text-xs text-white shadow-xl"
        >
          <p className="mb-1 font-semibold text-indigo-300">
            {hoveredNote.business} · Latest Note
          </p>
          <p className="max-h-48 overflow-hidden whitespace-pre-wrap leading-relaxed text-slate-100">
            {hoveredNote.text}
          </p>
        </div>
      )}
    </div>
  );
}
