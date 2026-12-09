"use client";

import type { LeadTab, LeadTabCounts } from "@/hooks/useLeads";
import { cn } from "@/lib/utils";

interface LeadTabsProps {
  activeTab: LeadTab;
  counts?: LeadTabCounts;
  onChange: (tab: LeadTab) => void;
}

const TAB_ITEMS: Array<{ id: LeadTab; label: string }> = [
  { id: "today", label: "Today" },
  { id: "overdue", label: "Overdue" },
  { id: "upcoming", label: "Upcoming" },
  { id: "all", label: "All" },
  { id: "closed", label: "Closed" },
];

export function LeadTabs({ activeTab, counts, onChange }: LeadTabsProps) {
  return (
    <div
      role="tablist"
      aria-label="Lead views"
      className="flex gap-1.5 overflow-x-auto pb-1"
    >
      {TAB_ITEMS.map((tab) => {
        const active = activeTab === tab.id;
        const count = counts?.[tab.id];
        const isOverdueAlert = tab.id === "overdue" && (count ?? 0) > 0;

        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.id)}
            className={cn(
              "inline-flex min-h-[44px] items-center gap-2 rounded-lg border px-3.5 text-sm font-medium whitespace-nowrap transition-colors md:min-h-[36px]",
              active
                ? "border-indigo-600 bg-indigo-600 text-white"
                : "border-border bg-white text-slate-700 hover:bg-slate-50"
            )}
          >
            <span>{tab.label}</span>
            {count !== undefined && (
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-xs font-semibold",
                  active
                    ? "bg-indigo-500 text-white"
                    : isOverdueAlert
                      ? "bg-red-100 text-red-700"
                      : "bg-slate-100 text-slate-600"
                )}
              >
                {count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
