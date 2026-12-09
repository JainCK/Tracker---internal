"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { addDaysIst, todayIst } from "@/lib/dates";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface TeamOverviewRow {
  user_id: string;
  full_name: string;
  role: "admin" | "user";
  calls_count: number;
  emails_count: number;
  whatsapp_count: number;
  meetings_count: number;
  touchpoints_total: number;
  followups_done: number;
  overdue_count: number;
  leads_by_status: Record<string, number>;
}

type RangePreset = "today" | "week" | "month" | "custom";

export function TeamOverview() {
  const today = todayIst();
  const [preset, setPreset] = useState<RangePreset>("today");
  const [customFrom, setCustomFrom] = useState(today);
  const [customTo, setCustomTo] = useState(today);

  const range = useMemo(() => {
    if (preset === "today") return { from: today, to: today };
    if (preset === "week") return { from: addDaysIst(-6, today), to: today };
    if (preset === "month") return { from: addDaysIst(-29, today), to: today };
    return {
      from: customFrom || today,
      to: customTo || today,
    };
  }, [preset, today, customFrom, customTo]);

  const {
    data: rows = [],
    isLoading,
    error,
  } = useQuery<TeamOverviewRow[]>({
    queryKey: ["team-overview", range.from, range.to],
    queryFn: async () => {
      const supabase = createClient();
      const { data, error: err } = await supabase.rpc("team_overview", {
        p_from: range.from,
        p_to: range.to,
      });
      if (err) throw new Error(err.message);
      return (data ?? []) as unknown as TeamOverviewRow[];
    },
  });

  const totals = useMemo(() => {
    return rows.reduce(
      (acc, r) => ({
        touchpoints: acc.touchpoints + Number(r.touchpoints_total),
        calls: acc.calls + Number(r.calls_count),
        whatsapp: acc.whatsapp + Number(r.whatsapp_count),
        emails: acc.emails + Number(r.emails_count),
        meetings: acc.meetings + Number(r.meetings_count),
        done: acc.done + Number(r.followups_done),
        overdue: acc.overdue + Number(r.overdue_count),
      }),
      {
        touchpoints: 0,
        calls: 0,
        whatsapp: 0,
        emails: 0,
        meetings: 0,
        done: 0,
        overdue: 0,
      }
    );
  }, [rows]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Team Overview
          </h2>
          <p className="text-sm text-slate-500">
            Touchpoints, follow-ups completed, and current overdue counts per
            team member.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: "today", label: "Today" },
              { id: "week", label: "7 days" },
              { id: "month", label: "30 days" },
              { id: "custom", label: "Range" },
            ] as const
          ).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPreset(p.id)}
              className={cn(
                "min-h-[44px] rounded-lg border px-3 text-sm font-medium md:min-h-[36px]",
                preset === p.id
                  ? "border-indigo-600 bg-indigo-600 text-white"
                  : "border-border bg-white text-slate-700 hover:bg-slate-50"
              )}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {preset === "custom" && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-white p-3">
          <input
            type="date"
            aria-label="Overview from date"
            value={customFrom}
            onChange={(e) => setCustomFrom(e.target.value)}
            className="h-11 rounded-lg border border-input bg-white px-2.5 text-base md:h-9 md:text-sm"
          />
          <span className="text-xs text-slate-400">to</span>
          <input
            type="date"
            aria-label="Overview to date"
            value={customTo}
            onChange={(e) => setCustomTo(e.target.value)}
            className="h-11 rounded-lg border border-input bg-white px-2.5 text-base md:h-9 md:text-sm"
          />
        </div>
      )}

      {/* Summary KPI tiles */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium uppercase text-slate-500">
              Touchpoints
            </p>
            <p className="mt-1 text-2xl font-semibold text-slate-900">
              {totals.touchpoints}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              {totals.calls} call · {totals.whatsapp} WA · {totals.emails} email
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium uppercase text-slate-500">
              Follow-ups Done
            </p>
            <p className="mt-1 text-2xl font-semibold text-emerald-700">
              {totals.done}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium uppercase text-slate-500">
              Team Overdue
            </p>
            <p
              className={cn(
                "mt-1 text-2xl font-semibold",
                totals.overdue > 0 ? "text-red-700" : "text-slate-900"
              )}
            >
              {totals.overdue}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium uppercase text-slate-500">
              Meetings
            </p>
            <p className="mt-1 text-2xl font-semibold text-slate-900">
              {totals.meetings}
            </p>
          </CardContent>
        </Card>
      </div>

      {isLoading ? (
        <div className="rounded-lg border border-border bg-white p-6 text-sm text-slate-500">
          Loading team overview…
        </div>
      ) : error ? (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error instanceof Error ? error.message : "Failed to load overview"}
        </div>
      ) : (
        <>
          {/* Mobile cards */}
          <div className="space-y-3 md:hidden">
            {rows.map((r) => (
              <Card key={r.user_id}>
                <CardContent className="space-y-2.5 p-4">
                  <div className="flex items-center justify-between">
                    <p className="font-semibold text-slate-900">
                      {r.full_name}
                    </p>
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-xs capitalize text-slate-600">
                      {r.role}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center text-xs">
                    <div className="rounded bg-slate-50 p-2">
                      <p className="text-slate-500">Touches</p>
                      <p className="text-base font-semibold text-slate-900">
                        {r.touchpoints_total}
                      </p>
                    </div>
                    <div className="rounded bg-slate-50 p-2">
                      <p className="text-slate-500">FU Done</p>
                      <p className="text-base font-semibold text-emerald-700">
                        {r.followups_done}
                      </p>
                    </div>
                    <div className="rounded bg-slate-50 p-2">
                      <p className="text-slate-500">Overdue</p>
                      <p
                        className={cn(
                          "text-base font-semibold",
                          Number(r.overdue_count) > 0
                            ? "text-red-700"
                            : "text-slate-900"
                        )}
                      >
                        {r.overdue_count}
                      </p>
                    </div>
                  </div>
                  <p className="text-xs text-slate-500">
                    Call {r.calls_count} · WA {r.whatsapp_count} · Email{" "}
                    {r.emails_count} · Meet {r.meetings_count}
                  </p>
                  {Object.keys(r.leads_by_status ?? {}).length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {Object.entries(r.leads_by_status).map(
                        ([label, count]) => (
                          <span
                            key={label}
                            className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-slate-700"
                          >
                            {label}: {count}
                          </span>
                        )
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Desktop table */}
          <div className="hidden overflow-hidden rounded-lg border border-border bg-white md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-slate-50 text-xs font-medium uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Member</th>
                  <th className="px-4 py-3 text-right">Touches</th>
                  <th className="px-4 py-3 text-right">
                    Call / WA / Email / Meet
                  </th>
                  <th className="px-4 py-3 text-right">FU Done</th>
                  <th className="px-4 py-3 text-right">Overdue</th>
                  <th className="px-4 py-3">Leads by Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((r) => (
                  <tr key={r.user_id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {r.full_name}{" "}
                      <span className="text-xs font-normal capitalize text-slate-400">
                        ({r.role})
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-900">
                      {r.touchpoints_total}
                    </td>
                    <td className="px-4 py-3 text-right text-xs text-slate-600">
                      {r.calls_count} / {r.whatsapp_count} / {r.emails_count} /{" "}
                      {r.meetings_count}
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-emerald-700">
                      {r.followups_done}
                    </td>
                    <td
                      className={cn(
                        "px-4 py-3 text-right font-semibold",
                        Number(r.overdue_count) > 0
                          ? "text-red-700"
                          : "text-slate-700"
                      )}
                    >
                      {r.overdue_count}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {Object.entries(r.leads_by_status ?? {}).map(
                          ([label, count]) => (
                            <span
                              key={label}
                              className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-700"
                            >
                              {label}: {count}
                            </span>
                          )
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
