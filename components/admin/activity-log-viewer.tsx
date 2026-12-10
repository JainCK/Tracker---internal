"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { useProfiles } from "@/hooks/useProfiles";
import { formatDateTimeIst } from "@/lib/dates";
import type { Json, Tables } from "@/lib/database.types";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type AuditLogRow = Tables<"audit_log">;

const AUDIT_TABLES = [
  "leads",
  "businesses",
  "contacts",
  "followups",
  "tasks",
  "options",
  "profiles",
  "app_settings",
] as const;

function formatChangesSummary(action: string, changes: Json | null): string {
  if (!changes || typeof changes !== "object" || Array.isArray(changes)) {
    return "—";
  }

  const keys = Object.keys(changes);
  if (keys.length === 0) return "—";

  if (action === "UPDATE") {
    return keys
      .map((k) => {
        const entry = (changes as Record<string, unknown>)[k];
        if (
          entry &&
          typeof entry === "object" &&
          !Array.isArray(entry) &&
          "old" in entry &&
          "new" in entry
        ) {
          const oldVal = JSON.stringify((entry as { old: unknown }).old);
          const newVal = JSON.stringify((entry as { new: unknown }).new);
          return `${k}: ${oldVal} → ${newVal}`;
        }
        return k;
      })
      .join(", ");
  }

  return `Fields: ${keys.slice(0, 6).join(", ")}${keys.length > 6 ? "…" : ""}`;
}

interface ActivityQueryFilters {
  actorId: string;
  tableName: string;
  dateFrom: string;
  dateTo: string;
  limit: number;
}

export function ActivityLogViewer() {
  const [actorId, setActorId] = useState("");
  const [tableName, setTableName] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [appliedFilters, setAppliedFilters] =
    useState<ActivityQueryFilters | null>(null);

  const { profiles, profileById } = useProfiles();

  const {
    data: rows = [],
    isLoading,
    isFetching,
    error,
    refetch,
  } = useQuery<AuditLogRow[]>({
    queryKey: ["audit-log", appliedFilters],
    enabled: appliedFilters !== null,
    queryFn: async () => {
      if (!appliedFilters) return [];
      const supabase = createClient();
      let query = supabase
        .from("audit_log")
        .select("*")
        .order("at", { ascending: false })
        .limit(appliedFilters.limit);

      if (appliedFilters.actorId) {
        query = query.eq("actor", appliedFilters.actorId);
      }
      if (appliedFilters.tableName) {
        query = query.eq("table_name", appliedFilters.tableName);
      }
      if (appliedFilters.dateFrom) {
        query = query.gte("at", `${appliedFilters.dateFrom}T00:00:00+05:30`);
      }
      if (appliedFilters.dateTo) {
        query = query.lte("at", `${appliedFilters.dateTo}T23:59:59+05:30`);
      }

      const { data, error: err } = await query;
      if (err) throw new Error(err.message);
      return data ?? [];
    },
  });

  function handleRunReport() {
    const nextFilters: ActivityQueryFilters = {
      actorId,
      tableName,
      dateFrom,
      dateTo,
      limit: 100,
    };
    const isSame =
      appliedFilters &&
      appliedFilters.actorId === nextFilters.actorId &&
      appliedFilters.tableName === nextFilters.tableName &&
      appliedFilters.dateFrom === nextFilters.dateFrom &&
      appliedFilters.dateTo === nextFilters.dateTo &&
      appliedFilters.limit === nextFilters.limit;

    if (isSame) {
      void refetch();
    } else {
      setAppliedFilters(nextFilters);
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-slate-900">Activity Log</h2>
        <p className="text-sm text-slate-500">
          Audit trail of who changed what and when across all tables.
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-white p-3">
        <select
          aria-label="Filter by user"
          value={actorId}
          onChange={(e) => setActorId(e.target.value)}
          className="h-11 rounded-lg border border-input bg-white px-3 text-base text-slate-800 md:h-9 md:text-sm"
        >
          <option value="">All users</option>
          {profiles.map((p) => (
            <option key={p.id} value={p.id}>
              {p.full_name}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by table"
          value={tableName}
          onChange={(e) => setTableName(e.target.value)}
          className="h-11 rounded-lg border border-input bg-white px-3 text-base text-slate-800 md:h-9 md:text-sm"
        >
          <option value="">All tables</option>
          {AUDIT_TABLES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>

        <div className="flex items-center gap-1.5">
          <input
            type="date"
            aria-label="From date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="h-11 rounded-lg border border-input bg-white px-2.5 text-base text-slate-800 md:h-9 md:text-sm"
          />
          <span className="text-xs text-slate-400">to</span>
          <input
            type="date"
            aria-label="To date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="h-11 rounded-lg border border-input bg-white px-2.5 text-base text-slate-800 md:h-9 md:text-sm"
          />
        </div>

        <Button
          type="button"
          className="min-h-[44px] md:min-h-[36px]"
          disabled={isFetching}
          onClick={handleRunReport}
        >
          {isFetching
            ? "Loading…"
            : appliedFilters
              ? "Refresh report"
              : "Load activity report"}
        </Button>

        {(actorId || tableName || dateFrom || dateTo || appliedFilters) && (
          <button
            type="button"
            onClick={() => {
              setActorId("");
              setTableName("");
              setDateFrom("");
              setDateTo("");
              setAppliedFilters(null);
            }}
            className="min-h-[44px] px-2 text-xs font-medium text-indigo-600 hover:text-indigo-800 md:min-h-[36px]"
          >
            Reset
          </button>
        )}
      </div>

      {appliedFilters === null ? (
        <div className="rounded-lg border border-border bg-white p-8 text-center text-sm text-slate-600">
          Choose optional filters above and click{" "}
          <span className="font-medium text-slate-900">
            Load activity report
          </span>{" "}
          when you want to inspect recent changes.
        </div>
      ) : isLoading ? (
        <div className="rounded-lg border border-border bg-white p-6 text-sm text-slate-500">
          Loading activity log…
        </div>
      ) : error ? (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error instanceof Error ? error.message : "Failed to load activity"}
        </div>
      ) : rows.length === 0 ? (
        <div className="rounded-lg border border-border bg-white p-6 text-sm text-slate-500">
          No audit entries match these filters.
        </div>
      ) : (
        <>
          {/* Mobile cards */}
          <div className="space-y-2 md:hidden">
            {rows.map((r) => {
              const actorName = r.actor
                ? (profileById.get(r.actor)?.full_name ?? r.actor.slice(0, 8))
                : "System";
              return (
                <Card key={r.id}>
                  <CardContent className="space-y-1.5 p-3.5 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-slate-900">
                        {actorName}
                      </span>
                      <span
                        className={cn(
                          "rounded px-2 py-0.5 text-xs font-semibold",
                          r.action === "INSERT"
                            ? "bg-emerald-50 text-emerald-700"
                            : r.action === "DELETE"
                              ? "bg-red-50 text-red-700"
                              : "bg-amber-50 text-amber-800"
                        )}
                      >
                        {r.action} · {r.table_name}
                      </span>
                    </div>
                    <p className="break-words text-xs text-slate-600">
                      {formatChangesSummary(r.action, r.changes)}
                    </p>
                    <p className="text-xs text-slate-400">
                      {formatDateTimeIst(r.at)}
                    </p>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {/* Desktop table */}
          <div className="hidden overflow-hidden rounded-lg border border-border bg-white md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-slate-50 text-xs font-medium uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">When (IST)</th>
                  <th className="px-4 py-3">Actor</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Table</th>
                  <th className="px-4 py-3">Changes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((r) => {
                  const actorName = r.actor
                    ? (profileById.get(r.actor)?.full_name ??
                      r.actor.slice(0, 8))
                    : "System";
                  return (
                    <tr key={r.id} className="align-top hover:bg-slate-50">
                      <td className="px-4 py-2.5 text-xs whitespace-nowrap text-slate-500">
                        {formatDateTimeIst(r.at)}
                      </td>
                      <td className="px-4 py-2.5 font-medium whitespace-nowrap text-slate-800">
                        {actorName}
                      </td>
                      <td className="px-4 py-2.5">
                        <span
                          className={cn(
                            "rounded px-2 py-0.5 text-xs font-semibold",
                            r.action === "INSERT"
                              ? "bg-emerald-50 text-emerald-700"
                              : r.action === "DELETE"
                                ? "bg-red-50 text-red-700"
                                : "bg-amber-50 text-amber-800"
                          )}
                        >
                          {r.action}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 font-mono text-xs text-slate-700">
                        {r.table_name}
                      </td>
                      <td className="max-w-md break-words px-4 py-2.5 text-xs text-slate-600">
                        {formatChangesSummary(r.action, r.changes)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {appliedFilters && rows.length >= appliedFilters.limit && (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() =>
                  setAppliedFilters((prev) =>
                    prev ? { ...prev, limit: prev.limit + 100 } : prev
                  )
                }
                className="min-h-[44px] rounded-lg border border-border bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 md:min-h-[36px]"
              >
                Load more entries
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
